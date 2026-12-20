/* Kiểm soát liên ngành (mọi dự án): ma trận lỗi E1–E11, sổ vấn đề, kiểm tra tự động, tính ảnh hưởng BOQ/QA/QC, FIDIC */
import { S, $, $$, esc, icon, api, toast, fail, modal, vnd, opts, lastPid, projectsList, lsGet, lsSet, csv, download, discName } from "./core.js";
import { TV_ERR, TV_SW, TV_LV, TV_DISC, TV_FIDIC, TV_FIDIC_NOTE, TV_QA, TV_QC, TV_CALC_DEF, tvCalc, traceChecks, tvSw, tvDisc, TV_UNITS } from "./trace.js";
import { issueModal, issueView, issuesTable, filterBar, readFilters, applyText, issueQuery, heatmap } from "./issues.js";

const TABS = [["ma-tran", "grid", "Ma trận lỗi E1–E11"], ["so-van-de", "flag", "Sổ vấn đề"], ["kiem-tra", "search", "Kiểm tra tự động"], ["anh-huong", "boq", "Tính ảnh hưởng"], ["fidic", "book", "FIDIC, QA/QC"]];

export async function controlPage(el, tab, q) {
  if (!TABS.some(t => t[0] === tab)) tab = "ma-tran";
  el.innerHTML = `<section class="page-hero"><div class="wrap"><div class="crumbs"><a href="#/">Trang chủ</a> / Kiểm soát liên ngành</div><span class="eyebrow">Kiểm soát liên ngành</span><h1>Kiểm soát liên ngành, đa ngành</h1>
    <p>Lỗi đối kháng (va chạm, mâu thuẫn) giữa các bộ môn khi dùng Revit/BIM, AutoCAD, SketchUp; điểm mù của từng phần mềm; hệ quả khi thi công; ảnh hưởng BOQ, QA/QC; điều khoản FIDIC. Giá trị bằng tiền chỉ tính từ số liệu người dùng nhập.</p></div></section>
  <div class="wrap" style="padding-top:18px"><div class="tabs" style="margin-bottom:0">${TABS.map(([k, ic, l]) => `<a href="#/lien-nganh/${k}" class="${k === tab ? "on" : ""}">${icon(ic)}${esc(l)}</a>`).join("")}</div></div>
  <div class="wrap view-body" id="cb"></div>`;
  const box = $("#cb", el);
  await ({ "ma-tran": matrixTab, "so-van-de": logTab, "kiem-tra": checkTab, "anh-huong": calcTab, fidic: fidicTab })[tab](box, q);
}

/* ---------- Ma trận ---------- */
async function matrixTab(box, q) {
  let pairs = [];
  try { const d = await api.get("/dashboard"); pairs = d.pairs || []; } catch { /* bỏ qua */ }
  const f = q.d || "";
  const rows = TV_ERR.filter(e => !f || e.cap.some(p => p.includes(f)));
  box.innerHTML = `<div class="btns" style="margin-bottom:14px"><select id="mf" aria-label="Lọc theo bộ môn">${opts(TV_DISC, f, "Mọi bộ môn")}</select><span class="small muted">${rows.length}/${TV_ERR.length} loại lỗi</span>
      <span style="flex:1"></span><div class="legend">${Object.values(TV_LV).map(([c, l]) => `<span class="chip ${c}">${esc(l)}</span>`).join("")}</div></div>
    <h3>Ma trận lỗi đối kháng × phần mềm</h3>
    <div class="tbl-wrap"><table><thead><tr><th style="min-width:260px">Loại lỗi</th>${TV_SW.map(([, l]) => `<th>${esc(l)}</th>`).join("")}</tr></thead><tbody>
      ${rows.map(e => `<tr><td><b>${e.id}</b> ${esc(e.ten)}<div class="sub">${e.cap.map(p => p.join(" × ")).join("; ")}</div></td>${TV_SW.map(([k]) => { const [lv, t] = e.sw[k]; return `<td><span class="chip ${TV_LV[lv][0]}">${TV_LV[lv][1]}</span><div class="small muted" style="margin-top:4px">${esc(t)}</div></td>`; }).join("")}</tr>`).join("")}</tbody></table></div>
    <h3 style="margin-top:22px">Ma trận liên ngành: vấn đề đang mở theo cặp bộ môn (các dự án bạn tham gia)</h3>${heatmap(pairs)}
    <h3 style="margin-top:22px">Chi tiết từng loại lỗi</h3>
    ${rows.map(e => `<details class="fold"><summary><span>${e.id}. ${esc(e.ten)}</span><span class="hint">${e.cap.map(p => p.join(" × ")).join("; ")}</span></summary>
      <dl class="tv-dl"><dt>Điểm mù</dt><dd>${esc(e.diem)}</dd><dt>Hệ quả khi thi công</dt><dd>${esc(e.hq)}</dd><dt>Ảnh hưởng BOQ</dt><dd>${esc(e.boq)}</dd><dt>QA (phòng ngừa)</dt><dd>${esc(e.qa)}</dd><dt>QC (phát hiện)</dt><dd>${esc(e.qc)}</dd><dt>Điều khoản FIDIC</dt><dd>${esc(e.fidic)}</dd><dt>Biện pháp kiểm soát</dt><dd>${esc(e.ks)}</dd><dt>Hệ thống kiểm tra</dt><dd>${esc(e.app)}</dd></dl></details>`).join("")}`;
  $("#mf", box).onchange = e => { location.hash = `#/lien-nganh/ma-tran${e.target.value ? "?d=" + e.target.value : ""}`; };
}

/* ---------- Sổ vấn đề mọi dự án ---------- */
async function logTab(box, q) {
  const f0 = { status: "openall", ...q };
  box.innerHTML = `<div class="panel"><div class="panel-head"><h2>Sổ vấn đề liên ngành</h2><div class="btns"><label class="check"><input type="checkbox" id="mine" ${q.mine === "1" ? "checked" : ""}><span>Chỉ việc giao cho tôi</span></label>
    <button class="btn sm" type="button" id="lcsv">${icon("download")}Xuất CSV</button><button class="btn primary sm" type="button" id="lnew">${icon("plus")}Tạo vấn đề</button></div></div>${filterBar(f0)}<div id="ltb"><p class="muted">Đang tải…</p></div></div>`;
  let rows = [];
  const load = async () => {
    const f = readFilters(box), qs = issueQuery(f) + ($("#mine", box).checked ? "&mine=1" : "");
    rows = applyText(await api.get(`/issues?${qs}`), f.text);
    $("#ltb", box).innerHTML = issuesTable(rows, { project: true });
    $$("[data-issue]", box).forEach(tr => tr.onclick = async () => {
      try { const P = await api.get(`/projects/${tr.dataset.pid}`); issueView(+tr.dataset.issue, P, load); } catch (err) { fail(err); }
    });
  };
  $$("[data-filters] [data-k]", box).forEach(x => { x.onchange = load; if (x.type === "search") x.oninput = () => { clearTimeout(x._t); x._t = setTimeout(load, 250); }; });
  $("#mine", box).onchange = load;
  $("#lcsv", box).onclick = () => download("so-van-de-lien-nganh.csv", new Blob([csv([["Mã", "Dự án", "Loại", "Tiêu đề", "Mã lỗi", "Bộ môn A", "Bộ môn B", "Mức độ", "Trạng thái", "Người xử lý", "Hạn", "Vị trí", "BOQ (đ)", "Ngày chậm", "FIDIC"],
    ...rows.map(i => [i.code, i.project_code, S.meta.issueTypes[i.type][1], i.title, i.err, discName(i.disc_a), discName(i.disc_b), S.meta.severity[i.severity], S.meta.issueStatus[i.status], i.assignee_name, i.due_date, i.location, i.boq_vnd, i.delay_days, i.fidic])])], { type: "text/csv;charset=utf-8" }));
  $("#lnew", box).onclick = () => pickProject("Tạo vấn đề trong dự án", async P => issueModal(P, null, {}, load));
  await load();
}
async function pickProject(title, then) {
  const list = (await projectsList()).filter(p => p.status !== "done");
  if (!list.length) { toast("Chưa có dự án", true); return; }
  const m = modal({ title, body: `<label class="f">Dự án<select name="p">${opts(list.map(p => [p.id, `${p.code} · ${p.name}`]), lastPid())}</select></label>`, foot: `<button class="btn primary" type="button" data-ok>Tiếp tục</button>` });
  m.$("[data-ok]").onclick = async () => { try { const P = await api.get(`/projects/${m.$("[name=p]").value}`); m.close(); then(P); } catch (err) { fail(err); } };
}

/* ---------- Kiểm tra tự động trên hồ sơ một dự án ---------- */
async function checkTab(box, q) {
  const list = await projectsList();
  let pid = parseInt(q.p, 10) || lastPid();
  if (!list.some(p => p.id === pid)) pid = list[0] && list[0].id;
  if (!pid) { box.innerHTML = '<div class="empty">Chưa có dự án.</div>'; return; }
  box.innerHTML = `<div class="sel-proj"><b class="small">Dự án</b><select id="cp">${opts(list.map(p => [p.id, `${p.code} · ${p.name}`]), pid)}</select></div><div id="cr"></div>`;
  const run = async () => {
    const P = await api.get(`/projects/${$("#cp", box).value}`);
    lastPid(P.id);
    const files = await api.get(`/projects/${P.id}/files`);
    const checks = traceChecks(files, P.folders, P);
    const draw = files.filter(f => ["cad", "bim", "model"].includes(f.kind));
    const code = f => { let d = P.folders.find(x => x.id === f.folder_id); while (d && d.parent_id) d = P.folders.find(x => x.id === d.parent_id); return d ? d.code : ""; };
    $("#cr", box).innerHTML = `<div class="note">Hệ thống đọc tên tệp, trạng thái CDE, đơn vị, lớp, chữ ghi chú, cao độ và tỷ lệ trên bản vẽ DXF, phiên bản tệp DWG, SketchUp, Revit, IFC. Không kiểm tra va chạm hình học 3D; các mục dưới đây là gợi ý để chủ trì bộ môn kiểm tra lại.</div>
      <div class="panel"><div class="panel-head"><h3>Gợi ý kiểm tra (${checks.length})</h3><a class="btn sm" href="#/du-an/${P.id}/lien-nganh">${icon("flag")}Sổ vấn đề của dự án</a></div>
        ${checks.length ? `<ul class="notes">${checks.map((c, k) => `<li class="${c.lv}">${icon(c.lv === "warn" ? "warn" : "info")}<span style="flex:1">${c.e ? `<b>${esc(c.e)}</b> ` : ""}${esc(c.msg)}${c.files.length ? `<br><span class="small muted">${esc(c.files.map(f => f.path).join("; "))}</span>` : ""}</span>${P.can.issue && c.e ? `<button class="btn xs" type="button" data-mk="${k}">Tạo vấn đề</button>` : ""}</li>`).join("")}</ul>` : '<p class="muted small" style="margin:0">Không có gợi ý.</p>'}</div>
      <div class="panel"><div class="panel-head"><h3>Bản vẽ, mô hình (${draw.length})</h3></div>${draw.length ? `<div class="tbl-wrap"><table><thead><tr><th>Tệp</th><th>Trạng thái</th><th>Phần mềm, phiên bản</th><th>Đơn vị</th><th>Bộ môn theo lớp</th><th>Cao độ ghi</th><th>Tỷ lệ ghi</th></tr></thead><tbody>
        ${draw.map(f => { const m = f.meta || {}; return `<tr><td><b>${esc(f.name)}</b><div class="sub">${esc(code(f))} · ${esc(f.revision || "")}</div></td><td class="small">${esc(S.meta.cdeStatus[f.cde_status])}</td><td class="small">${esc(tvSw(f) || "—")}</td><td class="small">${f.ext === "dxf" ? esc(m.units == null ? "—" : TV_UNITS[m.units] || "mã " + m.units) : "—"}</td><td class="small">${esc([...new Set((m.layers || []).map(tvDisc).filter(Boolean))].join(", ") || "—")}</td><td class="small">${esc((m.levels || []).slice(0, 6).join("; ") || "—")}</td><td class="small">${esc((m.scales || []).join("; ") || "—")}</td></tr>`; }).join("")}</tbody></table></div>` : '<p class="muted small" style="margin:0">Dự án chưa có tệp bản vẽ, mô hình.</p>'}</div>`;
    $$("[data-mk]", box).forEach(b => b.onclick = () => {
      const c = checks[+b.dataset.mk], e = TV_ERR.find(x => x.id === c.e);
      issueModal(P, null, { type: "clash", err: c.e, title: `${c.e}: ${c.msg}`.slice(0, 300), description: c.msg, file_ids: c.files.map(f => f.id), disc_a: e ? e.cap[0][0] : "", disc_b: e ? e.cap[0][1] : "", fidic: e ? e.fidic.slice(0, 300) : "", severity: c.lv === "warn" ? "high" : "medium" }, () => toast("Đã tạo vấn đề"));
    });
  };
  $("#cp", box).onchange = () => run().catch(fail);
  await run();
}

/* ---------- Máy tính ảnh hưởng ---------- */
export const calcKey = pid => `kgx-calc-${pid || "chung"}`;
export const calcState = pid => { const v = lsGet(calcKey(pid), null); return v && v.items ? v : structuredClone(TV_CALC_DEF); };
async function calcTab(box, q) {
  const list = await projectsList();
  let pid = parseInt(q.p, 10) || lastPid();
  if (!list.some(p => p.id === pid)) pid = list[0] ? list[0].id : 0;
  const draw = () => {
    const proj = list.find(p => p.id === pid);
    const c = calcState(pid);
    if (proj && proj.contract_value && c.gthd === TV_CALC_DEF.gthd && !lsGet(calcKey(pid), null)) c.gthd = proj.contract_value;
    const r = tvCalc(c), n = (id, v, step) => `<input type="number" id="${id}" value="${v}" step="${step || "any"}" min="0">`;
    box.innerHTML = `${list.length ? `<div class="sel-proj"><b class="small">Dự án</b><select id="kp">${opts(list.map(p => [p.id, `${p.code} · ${p.name}`]), pid)}</select><span class="small muted">Kịch bản lưu trên trình duyệt này, theo từng dự án; dùng trong báo cáo Word.</span></div>` : ""}
      <div class="note">Số liệu mặc định là <b>ví dụ giả định</b> (ống gió va chạm trần thạch cao sảnh, phát hiện khi thi công), không phải đơn giá thị trường. Nhập số liệu của dự án để tính. Mức bồi thường chậm và mức trần lấy theo Dữ liệu hợp đồng cụ thể.</div>
      <div class="panel"><div class="form-grid" style="grid-template-columns:repeat(3,minmax(0,1fr))">
        <label class="f">Giá trị hợp đồng (đ)${n("tcG", c.gthd, 1000000)}</label>
        <label class="f">Ai thiết kế<select id="tcAi"><option value="red" ${c.ai === "red" ? "selected" : ""}>Chủ đầu tư thiết kế (Red Book)</option><option value="yellow" ${c.ai === "yellow" ? "selected" : ""}>Nhà thầu thiết kế (Yellow Book)</option></select></label>
        <label class="f">Hao hụt vật liệu không tái dùng (%)${n("tcHh", c.hh, 1)}</label></div>
      <div class="tbl-wrap" style="margin-top:12px"><table><thead><tr><th>Hạng mục phải làm lại</th><th class="num">Khối lượng</th><th>Đơn vị</th><th class="num">Đơn giá làm lại (đ)</th><th class="num">Đơn giá tháo dỡ (đ)</th></tr></thead><tbody>
        ${c.items.map((it, i) => `<tr><td><input type="text" id="tcN${i}" value="${esc(it[0])}"></td><td>${n("tcQ" + i, it[1])}</td><td><input type="text" id="tcU${i}" value="${esc(it[2])}" style="max-width:80px"></td><td>${n("tcP" + i, it[3], 1000)}</td><td>${n("tcD" + i, it[4], 1000)}</td></tr>`).join("")}</tbody></table></div>
      <div class="form-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-top:12px">
        <label class="f">Số ngày chậm trên đường găng${n("tcNg", c.ngay, 1)}</label><label class="f">Số nhân công bị ảnh hưởng${n("tcNg2", c.nguoi, 1)}</label><label class="f">Đơn giá ngày công (đ)${n("tcDg", c.dgnc, 10000)}</label>
        <label class="f">Chi phí gián tiếp mỗi ngày (đ)${n("tcGt", c.gt, 100000)}</label><label class="f">Bồi thường chậm (% giá trị hợp đồng mỗi ngày)${n("tcPh", c.phat, 0.01)}</label><label class="f">Mức trần bồi thường chậm (% giá trị hợp đồng)${n("tcTr", c.tran, 1)}</label>
        <label class="f">Doanh thu mất mỗi ngày do khai trương chậm (đ)${n("tcDt", c.dt, 1000000)}</label><label class="f">Số lần kiểm tra, nghiệm thu lại${n("tcQn", c.qaN, 1)}</label><label class="f">Chi phí mỗi lần kiểm tra lại (đ)${n("tcQc", c.qaC, 100000)}</label>
        <label class="f">Giờ phối hợp nếu phát hiện ở giai đoạn thiết kế${n("tcH", c.gio, 1)}</label><label class="f">Đơn giá giờ phối hợp thiết kế (đ)${n("tcHg", c.dgGio, 10000)}</label></div>
      <div class="btns" style="margin-top:12px"><button class="btn primary" type="button" id="tcRun">Tính và lưu kịch bản</button><button class="btn" type="button" id="tcReset">Về ví dụ giả định</button><button class="btn" type="button" id="tcIss">${icon("flag")}Ghi kết quả vào một vấn đề</button></div></div>
      <div class="tbl-wrap"><table><thead><tr><th>Chỉ tiêu</th><th class="num">Giá trị</th><th>Cách tính</th></tr></thead><tbody>
        <tr><td><b>Phát sinh khối lượng (BOQ)</b></td><td class="num"><b>${vnd(r.boq)}</b></td><td class="small">(Σ khối lượng × đơn giá làm lại + Σ khối lượng × đơn giá tháo dỡ) × (1 + hao hụt); bằng ${r.ty.toFixed(2).replace(".", ",")}% giá trị hợp đồng</td></tr>
        <tr><td>Chi phí thời gian, nhân công</td><td class="num">${vnd(r.thoigian)}</td><td class="small">Số ngày chậm × (số nhân công × đơn giá ngày công + chi phí gián tiếp mỗi ngày)</td></tr>
        <tr><td>Bồi thường chậm trễ (FIDIC 8.8, nếu lỗi thuộc nhà thầu)</td><td class="num">${vnd(r.phat)}</td><td class="small">Số ngày × mức %/ngày × giá trị hợp đồng${r.phatCapped ? ", đã chạm mức trần" : ""}; mức và trần theo hợp đồng</td></tr>
        <tr><td>Chi phí QA, QC phát sinh</td><td class="num">${vnd(r.qaqc)}</td><td class="small">Số lần kiểm tra lại × chi phí mỗi lần</td></tr>
        <tr><td>Cơ hội kinh doanh bị mất (chủ đầu tư)</td><td class="num">${vnd(r.coHoi)}</td><td class="small">Số ngày chậm × doanh thu mất mỗi ngày</td></tr>
        <tr><td><b>Bên chịu chủ yếu</b></td><td class="num">${c.ai === "yellow" ? "Nhà thầu: " + vnd(r.nhaThau) : "Chủ đầu tư: " + vnd(r.cdt)}</td><td class="small">${c.ai === "yellow" ? "Nhà thầu thiết kế: lỗi thiết kế do nhà thầu chịu (Yellow Book 5.8), có thể kèm bồi thường chậm; chủ đầu tư vẫn mất cơ hội kinh doanh " + vnd(r.coHoi) + "." : "Chủ đầu tư thiết kế: nhà thầu có thể khiếu nại gia hạn và chi phí (1.9, 8.5, 13, 20.2); chủ đầu tư chịu phát sinh và cơ hội mất. Phân bổ thực tế tùy hợp đồng và bằng chứng."}</td></tr>
        <tr><td>Nếu phát hiện ở giai đoạn thiết kế</td><td class="num">${vnd(r.som)}</td><td class="small">Giờ phối hợp × đơn giá; chi phí phát hiện muộn (BOQ + thời gian + QA, QC) gấp khoảng ${r.laN.toLocaleString("vi-VN")} lần theo số liệu đã nhập</td></tr></tbody></table></div>`;
    const read = () => {
      const v = id => Math.max(0, Number(String(($("#" + id, box) || {}).value || 0).replace(",", ".")) || 0);
      return { gthd: v("tcG"), ai: $("#tcAi", box).value, hh: v("tcHh"), items: [0, 1, 2].map(i => [($("#tcN" + i, box).value || "").trim(), v("tcQ" + i), ($("#tcU" + i, box).value || "").trim(), v("tcP" + i), v("tcD" + i)]), ngay: v("tcNg"), nguoi: v("tcNg2"), dgnc: v("tcDg"), gt: v("tcGt"), phat: v("tcPh"), tran: v("tcTr"), dt: v("tcDt"), qaN: v("tcQn"), qaC: v("tcQc"), gio: v("tcH"), dgGio: v("tcHg") };
    };
    if ($("#kp", box)) $("#kp", box).onchange = e => { pid = +e.target.value; lastPid(pid); draw(); };
    $("#tcRun", box).onclick = () => { lsSet(calcKey(pid), read()); draw(); toast("Đã tính và lưu kịch bản"); };
    $("#tcReset", box).onclick = () => { lsSet(calcKey(pid), structuredClone(TV_CALC_DEF)); draw(); };
    $("#tcIss", box).onclick = async () => {
      const cc = read(); lsSet(calcKey(pid), cc); const rr = tvCalc(cc);
      if (!pid) return;
      const issues = (await api.get(`/projects/${pid}/issues?status=openall`)).filter(i => i.type !== "rfi");
      if (!issues.length) { toast("Dự án chưa có vấn đề đang mở", true); return; }
      const m = modal({ title: "Ghi kết quả vào vấn đề", body: `<p class="small">Ghi <b>${vnd(rr.boq)}</b> ảnh hưởng BOQ và <b>${cc.ngay} ngày</b> chậm, kèm số liệu kịch bản, vào vấn đề:</p><label class="f">Vấn đề<select name="i">${opts(issues.map(i => [i.id, `${i.code} · ${i.title.slice(0, 80)}`]), "")}</select></label>`, foot: `<button class="btn primary" type="button" data-ok>Ghi</button>` });
      m.$("[data-ok]").onclick = async () => { try { await api.patch(`/issues/${m.$("[name=i]").value}`, { boq_vnd: Math.round(rr.boq), delay_days: cc.ngay, calc: cc }); m.close(); toast("Đã ghi vào vấn đề"); } catch (err) { fail(err); } };
    };
  };
  draw();
}

/* ---------- FIDIC, QA/QC ---------- */
function fidicTab(box) {
  box.innerHTML = `<div class="tbl-wrap"><table><thead><tr><th>Điều</th><th>Nội dung</th><th>Liên quan đến lỗi hồ sơ</th><th>Ảnh hưởng</th></tr></thead><tbody>${TV_FIDIC.map(r => `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td><td class="small">${esc(r[2])}</td><td class="small">${esc(r[3])}</td></tr>`).join("")}</tbody></table></div>
    <p class="small muted" style="margin:8px 0 22px">${esc(TV_FIDIC_NOTE)}</p>
    <div class="grid-2"><div class="panel"><h2>QA: phòng ngừa trước khi phát hành</h2><ol class="small" style="margin:8px 0 0;padding-left:18px;display:grid;gap:6px">${TV_QA.map(x => `<li>${esc(x)}</li>`).join("")}</ol></div>
      <div class="panel"><h2>QC: phát hiện trước khi trình, thi công</h2><ol class="small" style="margin:8px 0 0;padding-left:18px;display:grid;gap:6px">${TV_QC.map(x => `<li>${esc(x)}</li>`).join("")}</ol></div></div>
    <p class="small">Văn bản pháp lý Việt Nam liên quan (xây dựng, quản lý chất lượng, hợp đồng, PCCC), kèm tình trạng hiệu lực và nguồn tra cứu: xem trang <a href="#/phap-ly">Pháp lý</a>.</p>`;
}
