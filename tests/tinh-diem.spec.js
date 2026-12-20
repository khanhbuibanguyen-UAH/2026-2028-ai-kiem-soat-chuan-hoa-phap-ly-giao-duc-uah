// Kiểm thử logic tính điểm đồ án NT7 / TTN 2026 và đối chiếu với README.
const { test, expect } = require("@playwright/test");
const { openApp, addTtnSub } = require("./helpers");

const verdictOf = (page, id) => page.evaluate(id => { const v = ttnVerdict(S.subs.find(s => s.id === id)); return { kind: v.kind, text: v.text, reasons: v.reasons }; }, id);

test.describe("Cấu hình khớp README", () => {
  test("điểm tối đa ba giai đoạn, ngưỡng tối thiểu, bậc chữ, 13 trang", async ({ page }) => {
    const errors = await openApp(page);
    const cfg = await page.evaluate(() => ({
      max: NT7_STAGES.map(g => g.max),
      folders: NT7_STAGES.map(g => g.folder.split("_")[0]),
      min: DEFAULT_SETTINGS.ttn.min,
      gate: DEFAULT_SETTINGS.nt7.gate,
      band: BAND_DEF,
      views: VIEWS.length,
      items: NT7_STAGES.map(g => NT7_ITEMS[g.k].length),
      tabs: document.querySelectorAll("#tabs a").length
    }));
    expect(cfg.max).toEqual([2.5, 3, 4.5]);
    expect(cfg.max.reduce((a, b) => a + b, 0)).toBe(10);
    expect(cfg.folders).toEqual(["GD1", "GD2", "GD3"]);
    expect(cfg.min).toBe(5);
    expect(cfg.gate).toBe(0.5);
    expect(cfg.band).toEqual({ A: 8.5, B: 7, C: 5.5, D: 4 });
    expect(cfg.views).toBe(13);
    expect(cfg.tabs).toBe(13);
    expect(cfg.items).toEqual([12, 9, 11]);
    expect(errors).toEqual([]);
  });

  test("thư mục KhaiBao_AI được nhận là thư mục khai báo", async ({ page }) => {
    await openApp(page);
    const r = await page.evaluate(() => ["GD1_PhanTichDuLieu/a.pdf", "GD2_NghienCuuYTuong/b.pdf", "GD3_PhatTrienGiaiPhap/c.pdf", "KhaiBao_AI/khaibao_ai.json", "Khac/d.pdf"].map(stageOf));
    expect(r).toEqual(["g1", "g2", "g3", "kb", ""]);
  });

  test("tiêu đề màu đỏ cam", async ({ page }) => {
    await openApp(page, "ttn-2026");
    const c = await page.evaluate(() => ({ h1: getComputedStyle(document.querySelector("#v-ttn-2026 h1, #v-ttn-2026 h2")).color, title: getComputedStyle(document.documentElement).getPropertyValue("--title").trim() }));
    expect(c.title.toUpperCase()).toBe("#F23F00");
    expect(c.h1).toMatch(/rgb\((242, 63, 0|204, 51, 0)\)/);
  });
});

test.describe("Cổng giai đoạn, tổng điểm, bậc chữ", () => {
  test("cổng giai đoạn đúng một nửa điểm (GĐ1 1,25; GĐ2 1,5)", async ({ page }) => {
    await openApp(page);
    await addTtnSub(page, { id: "t-gate-ok", stages: { g1: 1.25, g2: 1.5, g3: 2.25 } });
    await addTtnSub(page, { id: "t-gate-g1", stages: { g1: 1.24, g2: 2, g3: 3 } });
    await addTtnSub(page, { id: "t-gate-g2", stages: { g1: 2, g2: 1.49, g3: 3 } });
    const r = await page.evaluate(() => ["t-gate-ok", "t-gate-g1", "t-gate-g2"].map(id => { const n = nt7Eval(S.subs.find(s => s.id === id)); return { gates: n.gates, failed: n.failed, over: n.over, gateMin: n.stages.map(x => x.gateMin) }; }));
    expect(r[0].gates).toEqual([true, true]);
    expect(r[0].gateMin).toEqual([1.25, 1.5, 2.25]);
    expect(r[1].failed).toEqual([0]);
    expect(r[1].over).toEqual([0]); // đã có điểm GĐ2, GĐ3 dù chưa đạt cổng GĐ1
    expect(r[2].failed).toEqual([1]);
    expect((await verdictOf(page, "t-gate-g1")).text).toBe("Đề nghị dừng hoặc hội đồng xem xét (chưa đạt cổng GĐ1)");
    expect((await verdictOf(page, "t-gate-g2")).text).toBe("Đề nghị dừng hoặc hội đồng xem xét (chưa đạt cổng GĐ2)");
  });

  test("tổng điểm làm tròn hai chữ số, không lệch số thực", async ({ page }) => {
    await openApp(page);
    await addTtnSub(page, { id: "t-sum", stages: { g1: 2.1, g2: 2.2, g3: 3.3 } });
    const r = await page.evaluate(() => { const s = S.subs.find(x => x.id === "t-sum"); return { total: nt7Eval(s).total, fmt: fmtS(nt7Eval(s).total), pct: ttnMetrics(s).totalPct }; });
    expect(r.total).toBe(7.6);
    expect(r.fmt).toBe("7,6");
    expect(r.pct).toBe(76);
  });

  test("bậc A/B/C/D/F theo mốc tham khảo Thông tư 08/2021", async ({ page }) => {
    await openApp(page);
    const r = await page.evaluate(() => [10, 8.5, 8.49, 7, 6.99, 5.5, 5.49, 4, 3.99, 0, null].map(bandOf));
    expect(r).toEqual(["A", "A", "B", "B", "C", "C", "D", "D", "F", "F", ""]);
    const note = await page.evaluate(() => bandNote());
    expect(note).toContain("Thông tư 08/2021/TT-BGDĐT");
  });

  test("mốc bậc do Khoa sửa tại Quản trị được dùng ngay", async ({ page }) => {
    await openApp(page);
    const r = await page.evaluate(() => { S.settings.band = { A: 9, B: 8, C: 6.5, D: 5, ok: true }; return [8.5, 8, 6.4, 5, 4.9].map(bandOf).concat(bandNote()); });
    expect(r.slice(0, 5)).toEqual(["B", "B", "D", "D", "F"]);
    expect(r[5]).toBe("Mốc bậc do người dùng đã lưu tại Quản trị");
  });
});

test.describe("Đề nghị tiếp tục (ngưỡng tối thiểu 5,0)", () => {
  test("đúng 5,0 được đề nghị tiếp tục; 4,99 thì dừng hoặc hội đồng xem xét", async ({ page }) => {
    await openApp(page);
    await addTtnSub(page, { id: "t-min-ok", stages: { g1: 1.25, g2: 1.5, g3: 2.25 } });
    await addTtnSub(page, { id: "t-min-low", stages: { g1: 1.25, g2: 1.5, g3: 2.24 } });
    const ok = await verdictOf(page, "t-min-ok"), low = await verdictOf(page, "t-min-low");
    expect(ok.kind).toBe("ok");
    expect(ok.text).toBe("Đề nghị tiếp tục");
    expect(low.kind).toBe("no");
    expect(low.reasons[0]).toBe("Điểm hội đồng 4,99 thấp hơn mức tối thiểu 5");
  });

  test("thiếu điểm một giai đoạn thì chờ điểm, không tự xếp bậc", async ({ page }) => {
    await openApp(page);
    await addTtnSub(page, { id: "t-wait", stages: { g1: 2, g2: 2.5, g3: null } });
    const v = await verdictOf(page, "t-wait");
    expect(v.kind).toBe("wait");
    expect(v.text).toBe("Chờ điểm GĐ3");
    expect(await page.evaluate(() => ttnMetrics(S.subs.find(s => s.id === "t-wait")).band)).toBe("");
  });

  test("khai báo AI thiếu một phần: tiếp tục có điều kiện; chưa khai báo: dừng chờ bổ sung", async ({ page }) => {
    await openApp(page);
    const full = { theory: "Lý thuyết", software: "Midjourney", prompt: "prompt đầy đủ", personal: "ghi chú" };
    await addTtnSub(page, { id: "t-decl-part", stages: { g1: 2, g2: 2.5, g3: 3.5 }, spaces: [{ name: "Sảnh", ...full }, { name: "Phòng khách", ...full, prompt: "" }] });
    await addTtnSub(page, { id: "t-decl-none", stages: { g1: 2, g2: 2.5, g3: 3.5 }, spaces: [] });
    const part = await verdictOf(page, "t-decl-part"), none = await verdictOf(page, "t-decl-none");
    expect(part.kind).toBe("explain");
    expect(part.text).toBe("Đề nghị tiếp tục có điều kiện (bổ sung khai báo)");
    expect(none.kind).toBe("no");
    expect(none.text).toContain("chờ bổ sung khai báo");
  });

  test("dùng AI có khai báo không bị trừ điểm", async ({ page }) => {
    await openApp(page);
    await addTtnSub(page, { id: "t-ai", stages: { g1: 2, g2: 2.5, g3: 3.5 } });
    const v = await page.evaluate(() => { const s = S.subs.find(x => x.id === "t-ai"); s.res.ai = { ...s.res.ai, estimated: 0.9, declared: 0.9, undeclared: 0 }; return ttnVerdict(s).kind; });
    expect(v).toBe("ok");
  });
});

test.describe("Nhập điểm hội đồng trên giao diện", () => {
  test("nhập điểm có dấu phẩy thập phân (2,5) được lưu đúng", async ({ page }) => {
    await openApp(page, "ttn-2026");
    await page.evaluate(() => openCouncil("mau-ttn-4"));
    await page.locator("#cmG-g1").pressSequentially("2,5");
    await page.locator("#cmG-g2").pressSequentially("1,75");
    await page.locator("#cmG-g3").pressSequentially("3");
    await expect(page.locator("#cmTotal")).toHaveText("7,25");
    await page.click("#cmSave");
    const c = await page.evaluate(() => S.subs.find(s => s.id === "mau-ttn-4").council);
    expect(c.stages).toEqual({ g1: 2.5, g2: 1.75, g3: 3 });
    expect(c.score).toBe(7.25);
  });

  test("điểm vượt tối đa giai đoạn hoặc không phải số bị từ chối", async ({ page }) => {
    await openApp(page, "ttn-2026");
    await page.evaluate(() => openCouncil("mau-ttn-4"));
    await page.locator("#cmG-g1").fill("2,6");
    await page.click("#cmSave");
    await expect(page.locator("#toast").first()).toContainText("Điểm GĐ1 phải từ 0 đến 2,5");
    await page.locator("#cmG-g1").fill("abc");
    await page.click("#cmSave");
    await expect(page.locator("#toast").first()).toContainText("Điểm GĐ1 phải từ 0 đến 2,5");
    expect(await page.evaluate(() => S.subs.find(s => s.id === "mau-ttn-4").council)).toBeNull();
  });

  test("điểm thành phần nhập dở không bị cộng thành điểm giai đoạn", async ({ page }) => {
    await openApp(page, "ttn-2026");
    await page.evaluate(() => { S.settings.nt7.subOn = true; openCouncil("mau-ttn-4"); });
    await page.locator("#cmS-g1-0").fill("0,5");
    await expect(page.locator("#cmG-g1")).toHaveValue("");
    for (const [i, v] of ["0,5", "0,5", "0,5", "0,3"].entries()) await page.locator(`#cmS-g1-${i + 1}`).fill(v);
    await expect(page.locator("#cmG-g1")).toHaveValue("2.3");
    await page.click("#cmSave");
    const c = await page.evaluate(() => S.subs.find(s => s.id === "mau-ttn-4").council);
    expect(c.stages).toEqual({ g1: 2.3, g2: null, g3: null });
    expect(c.sub.g1).toEqual([0.5, 0.5, 0.5, 0.5, 0.3]);
    expect(c.score).toBeNull();
  });

  test("điểm thành phần nhập dở vẫn được giữ lại khi lưu", async ({ page }) => {
    await openApp(page, "ttn-2026");
    await page.evaluate(() => { S.settings.nt7.subOn = true; openCouncil("mau-ttn-4"); });
    await page.locator("#cmS-g2-0").fill("0,8");
    await page.click("#cmSave");
    const c = await page.evaluate(() => S.subs.find(s => s.id === "mau-ttn-4").council);
    expect(c.stages).toBeNull();
    expect(c.sub.g2[0]).toBe(0.8);
    expect(await verdictOf(page, "mau-ttn-4")).toMatchObject({ kind: "wait" });
  });
});

test.describe("Quản trị: ngưỡng không bị đặt về 0 khi ô trống", () => {
  test("ô điểm tối thiểu để trống hoặc sai thì không lưu", async ({ page }) => {
    await openApp(page, "quan-tri");
    await page.locator("#ttMin").fill("");
    await page.click("#saveTtn");
    await expect(page.locator("#toast").first()).toContainText("Điểm tối thiểu phải là số từ 0 đến 10");
    expect(await page.evaluate(() => S.settings.ttn.min)).toBe(5);
    await page.locator("#ttMin").fill("5,5");
    await page.click("#saveTtn");
    expect(await page.evaluate(() => S.settings.ttn.min)).toBe(5.5);
  });

  test("ô tỷ lệ cổng để trống thì không lưu", async ({ page }) => {
    await openApp(page, "quan-tri");
    await page.locator("#nt7Gate").fill("");
    await page.click("#saveNt7");
    await expect(page.locator("#toast").first()).toContainText("Tỷ lệ cổng phải từ 0 đến 1");
    expect(await page.evaluate(() => S.settings.nt7.gate)).toBe(0.5);
  });
});
