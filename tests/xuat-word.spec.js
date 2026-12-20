// Kiểm thử xuất Word: phiếu nhận xét (.docx), .zip từng sinh viên, báo cáo truy vết liên ngành.
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const JSZip = require("jszip");
const { openApp, addTtnSub } = require("./helpers");

const PARTS = ["[Content_Types].xml", "_rels/.rels", "word/document.xml", "word/_rels/document.xml.rels", "word/styles.xml", "word/footer1.xml"];

// Đọc .docx trong Node, kiểm tra từng phần XML hợp lệ bằng DOMParser của trình duyệt, trả về văn bản thuần.
async function readDocx(page, buf) {
  const z = await JSZip.loadAsync(buf);
  for (const p of PARTS) expect(z.file(p), `thiếu ${p}`).toBeTruthy();
  const xml = {};
  for (const n of Object.keys(z.files)) if (/\.(xml|rels)$/.test(n)) xml[n] = await z.file(n).async("string");
  const r = await page.evaluate(xml => {
    const bad = [], out = {};
    for (const [n, t] of Object.entries(xml)) { const d = new DOMParser().parseFromString(t, "application/xml"); if (d.getElementsByTagName("parsererror").length) bad.push(n); }
    const doc = new DOMParser().parseFromString(xml["word/document.xml"], "application/xml");
    const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    out.text = [...doc.getElementsByTagNameNS(W, "p")].map(p => [...p.getElementsByTagNameNS(W, "t")].map(t => t.textContent).join("")).join("\n");
    out.pages = doc.getElementsByTagNameNS(W, "br").length ? [...doc.getElementsByTagNameNS(W, "br")].filter(b => b.getAttribute("w:type") === "page").length : 0;
    return { bad, ...out };
  }, xml);
  expect(r.bad, "phần XML không hợp lệ").toEqual([]);
  return { zip: z, ...r };
}

async function downloadOf(page, action) {
  const [dl] = await Promise.all([page.waitForEvent("download"), action()]);
  const file = await dl.path();
  return { name: dl.suggestedFilename(), buf: fs.readFileSync(file) };
}

test("phiếu nhận xét NT7 có điểm ba giai đoạn, cổng, tổng, bậc và đề nghị", async ({ page }) => {
  const errors = await openApp(page);
  await addTtnSub(page, { id: "w-1", name: "Trần Thị Bích", mssv: "2251020002", stages: { g1: 2, g2: 2.5, g3: 4 } });
  const b64 = await page.evaluate(async () => { const blob = await dxDoc([S.subs.find(s => s.id === "w-1")]); const u = new Uint8Array(await blob.arrayBuffer()); let s = ""; u.forEach(c => s += String.fromCharCode(c)); return { data: btoa(s), type: blob.type }; });
  expect(b64.type).toBe("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  const d = await readDocx(page, Buffer.from(b64.data, "base64"));
  expect(d.text).toContain("PHIẾU NHẬN XÉT, ĐÁNH GIÁ ĐỒ ÁN CÁ NHÂN");
  expect(d.text).toContain("Trần Thị Bích");
  expect(d.text).toContain("2251020002");
  expect(d.text).toMatch(/GĐ1 \(tối đa 2,5\)\n?2\nĐạt \(từ 1,25\)/);
  expect(d.text).toMatch(/GĐ2 \(tối đa 3\)\n?2,5\nĐạt \(từ 1,5\)/);
  expect(d.text).toContain("8,5 / 10");
  expect(d.text).toContain("Bậc A (85% điểm tối đa)");
  expect(d.text).toContain("Thông tư 08/2021/TT-BGDĐT");
  expect(d.text).toContain("mức tối thiểu 5/10");
  expect(d.text).toContain("Đề nghị tiếp tục.");
  expect(d.text).not.toContain("DỮ LIỆU MẪU");
  expect(errors).toEqual([]);
});

test("phiếu ghi rõ chưa đạt cổng và vượt cổng", async ({ page }) => {
  await openApp(page);
  await addTtnSub(page, { id: "w-2", stages: { g1: 1, g2: 2, g3: 3 } });
  const b64 = await page.evaluate(async () => { const blob = await dxDoc([S.subs.find(s => s.id === "w-2")]); const u = new Uint8Array(await blob.arrayBuffer()); let s = ""; u.forEach(c => s += String.fromCharCode(c)); return s; }).then(s => Buffer.from(s, "latin1"));
  const d = await readDocx(page, b64);
  expect(d.text).toContain("Chưa đạt (dưới 1,25)");
  expect(d.text).toContain("Vượt cổng");
  expect(d.text).toContain("Đề nghị dừng hoặc hội đồng xem xét (chưa đạt cổng GĐ1).");
});

test("ký tự đặc biệt trong tên, nhận xét không làm hỏng tệp Word", async ({ page }) => {
  await openApp(page);
  await addTtnSub(page, { id: "w-3", name: "Lê <Văn> & \"Thử\"", stages: { g1: 2, g2: 2, g3: 3 } });
  const buf = await page.evaluate(async () => { const s = S.subs.find(x => x.id === "w-3"); s.lect = { gv: "TS. A & B", uu: "Ưu điểm <1>\nDòng 2", han: "", dn: "\u0007ký tự điều khiển" }; const blob = await dxDoc([s]); const u = new Uint8Array(await blob.arrayBuffer()); let r = ""; u.forEach(c => r += String.fromCharCode(c)); return r; }).then(s => Buffer.from(s, "latin1"));
  const d = await readDocx(page, buf);
  expect(d.text).toContain("Lê <Văn> & \"Thử\"");
  expect(d.text).toContain("Ưu điểm <1>");
});

test("nút Xuất Word tải về PhieuNhanXet_MSSV_HoTen.docx hợp lệ", async ({ page }) => {
  await openApp(page);
  await addTtnSub(page, { id: "w-4", name: "Phạm Minh Đức", mssv: "2251020004", stages: { g1: 2, g2: 2, g3: 3 } });
  const { name, buf } = await downloadOf(page, () => page.evaluate(() => wordOne(S.subs.find(s => s.id === "w-4"))));
  expect(name).toBe("PhieuNhanXet_2251020004_PhamMinhDuc.docx");
  const d = await readDocx(page, buf);
  expect(d.text).toContain("Phạm Minh Đức");
  expect(d.text).toContain("7 / 10");
  await expect(page.locator("#toast")).toContainText("Đã tạo tệp Word");
});

test("xuất cả lớp: một tệp, mỗi sinh viên một trang; xuất .zip: mỗi sinh viên một tệp", async ({ page }) => {
  await openApp(page);
  await addTtnSub(page, { id: "w-5a", name: "Sinh Viên Một", mssv: "2251020011", stages: { g1: 2, g2: 2, g3: 3 } });
  await addTtnSub(page, { id: "w-5b", name: "Sinh Viên Hai", mssv: "2251020012", stages: { g1: 2.5, g2: 3, g3: 4.5 } });
  const one = await downloadOf(page, () => page.evaluate(() => wordClass(S.subs.filter(s => s.id.startsWith("w-5")), "NT7 NT22")));
  expect(one.name).toBe("PhieuNhanXet_nt7-nt22.docx");
  const d = await readDocx(page, one.buf);
  expect(d.text).toContain("Sinh Viên Một");
  expect(d.text).toContain("Sinh Viên Hai");
  expect(d.text).toContain("10 / 10");
  expect(d.pages).toBe(1);
  const z = await downloadOf(page, () => page.evaluate(() => wordZip(S.subs.filter(s => s.id.startsWith("w-5")), "NT7 NT22")));
  expect(z.name).toBe("PhieuNhanXet_nt7-nt22.zip");
  const zip = await JSZip.loadAsync(z.buf);
  expect(Object.keys(zip.files).sort()).toEqual(["2251020011_SinhVienMot.docx", "2251020012_SinhVienHai.docx"]);
  await readDocx(page, await zip.file("2251020012_SinhVienHai.docx").async("nodebuffer"));
});

test("báo cáo truy vết liên ngành xuất được Word hợp lệ", async ({ page }) => {
  await openApp(page, "truy-vet");
  const { name, buf } = await downloadOf(page, () => page.click("#tvWord"));
  expect(name).toBe("BaoCao_TruyVetLienNganh.docx");
  const d = await readDocx(page, buf);
  expect(d.text.length).toBeGreaterThan(500);
});
