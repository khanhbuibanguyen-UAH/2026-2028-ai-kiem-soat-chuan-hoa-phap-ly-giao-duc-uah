/* Báo cáo: Word kiểm soát liên ngành, CSV sổ vấn đề, danh mục hồ sơ, tải hồ sơ .zip, tổng hợp dự án */
import { S, $, esc, icon, api, toast, fail, opts, lastPid, projectsList, csv, download, discName, fmtDT, fmtDate, fmtSize, busy, lsGet, confirmBox, phaseOf } from "./core.js";
import { traceChecks } from "./trace.js";
import { metaLine } from "./analyze.js";
import { projectReport } from "./docx.js";
import { calcKey } from "./control.js";

const csvBlob = rows => new Blob([csv(rows)], { type: "text/csv;charset=utf-8" });
const stamp = () => new Date().toISOString().slice(0, 10);
const safe = s => String(s || "").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").replace(/\s+/g, " ").trim().slice(0, 120) || "_";

/* Đường dẫn thư mục: "02 Kiến trúc/Mặt bằng" */
function folderPaths(folders) {
  const by = new Map(folders.map(d => [d.id, d])), out = new Map();
  folders.forEach(d => {
    const parts = []; let x = d;
    for (let i = 0; i < 12 && x; i++) { parts.unshift(x.parent_id ? safe(x.name) : safe(`${x.code} ${x.name}`)); x = x.parent_id ? by.get(x.parent_id) : null; }
    out.set(d.id, parts.join("/"));
  });
  return out;
}

export async function reportsPage(el, q) {
  el.innerHTML = `<section class="page-hero"><div class="wrap"><div class="crumbs"><a href="#/">Trang chủ</a> / Báo cáo</div><span class="eyebrow">Báo cáo</span><h1>Báo cáo, xuất dữ liệu</h1>
    <p>Báo cáo Word kiểm soát liên ngành theo bố cục báo cáo mẫu; sổ vấn đề và danh mục hồ sơ dạng CSV (mở bằng Excel); tải trọn bộ hồ sơ dự án dạng .zip theo cây thư mục.</p></div></section>
    <div class="wrap view-body" id="rb"><p class="muted">Đang tải…</p></div>`;
  const box = $("#rb", el);
  const list = await projectsList(true);
  if (!list.length) { box.innerHTML = '<div class="empty">Chưa có dự án để lập báo cáo.</div>'; return; }
  let pid = parseInt(q.p, 10) || lastPid();
  if (!list.some(p => p.id === pid)) pid = list[0].id;
  box.innerHTML = `<div class="sel-proj"><b class="small">Dự án</b><select id="rp">${opts(list.map(p => [p.id, `${p.code} · ${p.name}`]), pid)}</select></div>
    <div id="rs"></div>
    <div class="grid-2" style="margin-top:6px">
      <div class="card"><h3>${icon("report")}Báo cáo kiểm soát liên ngành (Word)</h3>
        <p class="small">Thông tin dự án; cổng giai đoạn; hồ sơ theo thư mục và trạng thái; ma trận liên ngành; vấn đề đang mở, ảnh hưởng BOQ và tiến độ; gợi ý kiểm tra tự động; kịch bản tính ảnh hưởng; QA/QC, nghiệm thu; bàn giao; ma trận lỗi × phần mềm; FIDIC và văn bản pháp lý; chữ ký.</p>
        <label class="check"><input type="checkbox" id="rcalc" checked><span>Kèm kịch bản tính ảnh hưởng đã lưu (trang Tính ảnh hưởng)</span></label>
        <div class="btns" style="margin-top:10px"><button class="btn primary" type="button" id="rdoc">${icon("download")}Xuất báo cáo .docx</button></div></div>
      <div class="card"><h3>${icon("flag")}Sổ vấn đề (CSV)</h3>
        <p class="small">Mọi vấn đề của dự án: xung đột liên ngành, RFI, NCR, thay đổi; mã lỗi, cặp bộ môn, mức độ, người xử lý, hạn, ảnh hưởng BOQ, số ngày chậm, điều khoản FIDIC.</p>
        <label class="check"><input type="checkbox" id="ropen"><span>Chỉ vấn đề chưa đóng</span></label>
        <div class="btns" style="margin-top:10px"><button class="btn" type="button" id="riss">${icon("download")}Xuất CSV</button></div></div>
      <div class="card"><h3>${icon("table")}Danh mục hồ sơ (CSV)</h3>
        <p class="small">Thư mục, tên tệp, loại, dung lượng, mã sửa đổi, trạng thái CDE, bộ môn, mã SHA-256, người tải, ngày tải, thông số đọc được (phần mềm, đơn vị, số trang).</p>
        <div class="btns" style="margin-top:10px"><button class="btn" type="button" id="rfil">${icon("download")}Xuất CSV</button></div></div>
      <div class="card"><h3>${icon("zip")}Tải hồ sơ dự án (.zip)</h3>
        <p class="small">Đóng gói trên trình duyệt theo cây 14 thư mục. Bộ hồ sơ lớn (trên vài trăm MB) nên tải theo thư mục hoặc chép trực tiếp thư mục dữ liệu trên máy chủ.</p>
        <label class="f">Phạm vi<select id="rzs"><option value="published">Chỉ tệp Phát hành</option><option value="live" selected>Mọi tệp trừ Lưu trữ</option><option value="all">Mọi tệp</option></select></label>
        <div class="btns" style="margin-top:10px"><button class="btn" type="button" id="rzip">${icon("download")}Tải .zip</button></div><div class="small muted" id="rzp" style="margin-top:6px"></div></div>
    </div>
    <div class="panel" style="margin-top:18px"><div class="panel-head"><h2>Tổng hợp các dự án</h2><button class="btn sm" type="button" id="rall">${icon("download")}Xuất CSV</button></div>
      <div class="tbl-wrap"><table><thead><tr><th>Mã</th><th>Dự án</th><th>Giai đoạn</th><th class="num">Hồ sơ</th><th class="num">Vấn đề mở</th><th class="num">Mức cao</th><th class="num">Cổng hiện tại</th><th>Kết thúc dự kiến</th></tr></thead><tbody>
      ${list.map(p => { const s = p.stats || {}; return `<tr><td><b class="mono">${esc(p.code)}</b></td><td><a href="#/du-an/${p.id}">${esc(p.name)}</a><div class="sub">${esc(p.client || "")}</div></td><td class="small">${esc(p.phase)} · ${esc(phaseOf(p.phase).short)}</td><td class="num">${s.files || 0}<div class="sub">${fmtSize(s.bytes || 0)}</div></td><td class="num">${s.openIssues || 0}</td><td class="num">${s.openHigh ? `<span class="chip crit">${s.openHigh}</span>` : 0}</td><td class="num">${s.gateTotal ? `${s.gateDone}/${s.gateTotal}` : "—"}</td><td class="small">${fmtDate(p.end_date) || "—"}</td></tr>`; }).join("")}</tbody></table></div></div>`;

  const cur = () => +$("#rp", box).value;
  const summary = async () => {
    const p = list.find(x => x.id === cur()), s = p.stats || {};
    lastPid(p.id);
    const st = (v, k, d) => `<div class="s"><div class="v" style="font-size:1.6rem">${v}</div><div class="k">${esc(k)}</div><div class="d">${esc(d)}</div></div>`;
    $("#rs", box).innerHTML = `<div class="stats" style="margin:0 0 18px;box-shadow:none">${st(esc(p.phase), "Giai đoạn", phaseOf(p.phase).name)}${st(s.files || 0, "Tệp hồ sơ", fmtSize(s.bytes || 0))}${st(s.openIssues || 0, "Vấn đề đang mở", `${s.openClash || 0} xung đột liên ngành, ${s.openHigh || 0} mức cao`)}${st(s.gateTotal ? Math.round(100 * s.gateDone / s.gateTotal) + "%" : "—", "Cổng giai đoạn hiện tại", s.gateTotal ? `${s.gateDone}/${s.gateTotal} mục bắt buộc` : "")}</div>`;
  };
  $("#rp", box).onchange = summary;
  await summary();

  $("#rdoc", box).onclick = async e => {
    const b = e.currentTarget; busy(b, true);
    try {
      const id = cur();
      const [project, files, issues, checklists, acceptances, phaseLog] = await Promise.all([api.get(`/projects/${id}`), api.get(`/projects/${id}/files`), api.get(`/projects/${id}/issues`),
        api.get(`/projects/${id}/checklists`), api.get(`/projects/${id}/acceptances`), api.get(`/projects/${id}/phase-log`)]);
      const checks = traceChecks(files, project.folders, project);
      const calc = $("#rcalc", box).checked ? lsGet(calcKey(id), null) : null;
      const blob = await projectReport({ project, files, issues, checks, checklists, acceptances, phaseLog, calc });
      download(`BaoCao_KiemSoatLienNganh_${safe(project.code)}_${stamp()}.docx`, blob);
      toast("Đã xuất báo cáo Word");
    } catch (err) { fail(err); } finally { busy(b, false); }
  };

  $("#riss", box).onclick = async () => {
    try {
      const id = cur(), p = list.find(x => x.id === id);
      const rows = await api.get(`/projects/${id}/issues${$("#ropen", box).checked ? "?status=openall" : ""}`);
      const M = S.meta;
      download(`SoVanDe_${safe(p.code)}_${stamp()}.csv`, csvBlob([["Mã", "Loại", "Tiêu đề", "Mô tả", "Mã lỗi", "Bộ môn A", "Bộ môn B", "Vị trí", "Mức độ", "Giai đoạn", "Trạng thái", "Người tạo", "Người xử lý", "Hạn", "Ảnh hưởng BOQ (đ)", "Số ngày chậm", "Điều khoản FIDIC", "Kết quả xử lý", "Ngày tạo", "Ngày đóng"],
        ...rows.map(i => [i.code, M.issueTypes[i.type][1], i.title, i.description, i.err, discName(i.disc_a), discName(i.disc_b), i.location, M.severity[i.severity], i.phase, M.issueStatus[i.status], i.creator_name, i.assignee_name, i.due_date, i.boq_vnd, i.delay_days, i.fidic, i.resolution, fmtDT(i.created_at), fmtDT(i.closed_at)])]));
    } catch (err) { fail(err); }
  };

  $("#rfil", box).onclick = async () => {
    try {
      const id = cur(), p = list.find(x => x.id === id);
      const [P, files] = await Promise.all([api.get(`/projects/${id}`), api.get(`/projects/${id}/files`)]);
      const fp = folderPaths(P.folders), M = S.meta;
      const info = m => metaLine(m);
      download(`DanhMucHoSo_${safe(p.code)}_${stamp()}.csv`, csvBlob([["Thư mục", "Tên tệp", "Đường dẫn gốc", "Đuôi", "Loại", "Dung lượng (byte)", "Mã sửa đổi", "Trạng thái CDE", "Bộ môn", "SHA-256", "Người tải", "Ngày tải", "Thông số", "Ghi chú"],
        ...files.map(f => [fp.get(f.folder_id) || "", f.name, f.rel_path, f.ext, M.kindLabel[f.kind] || f.kind, f.size, f.revision, M.cdeStatus[f.cde_status], discName(f.discipline), f.sha256, f.uploader, fmtDT(f.uploaded_at), info(f.meta || {}), f.note])]));
    } catch (err) { fail(err); }
  };

  $("#rzip", box).onclick = async e => {
    const b = e.currentTarget, prog = $("#rzp", box);
    try {
      if (!window.JSZip) throw new Error("Chưa tải được thư viện nén (JSZip)");
      const id = cur(), p = list.find(x => x.id === id), scope = $("#rzs", box).value;
      const [P, all] = await Promise.all([api.get(`/projects/${id}`), api.get(`/projects/${id}/files`)]);
      const files = all.filter(f => scope === "all" || (scope === "published" ? f.cde_status === "published" : f.cde_status !== "archived"));
      if (!files.length) { toast("Không có tệp theo phạm vi đã chọn", true); return; }
      const total = files.reduce((s, f) => s + (f.size || 0), 0);
      if (total > 1.5 * 1024 ** 3) { toast(`Bộ hồ sơ ${fmtSize(total)} quá lớn để đóng gói trên trình duyệt; hãy tải theo thư mục hoặc chép thư mục dữ liệu trên máy chủ`, true); return; }
      if (total > 300 * 1024 ** 2 && !await confirmBox(`Bộ hồ sơ gồm ${files.length} tệp, ${fmtSize(total)}. Đóng gói trên trình duyệt có thể mất vài phút và cần nhiều bộ nhớ. Tiếp tục?`)) return;
      busy(b, true);
      const fp = folderPaths(P.folders), z = new window.JSZip(), used = new Set();
      let done = 0, bytes = 0;
      for (const f of files) {
        let name = `${fp.get(f.folder_id) || "_"}/${safe(f.name)}`;
        if (used.has(name)) { const dot = name.lastIndexOf("."), base = dot > name.lastIndexOf("/") ? name.slice(0, dot) : name, ext = dot > name.lastIndexOf("/") ? name.slice(dot) : ""; let k = 2; while (used.has(`${base} (${k})${ext}`)) k++; name = `${base} (${k})${ext}`; }
        used.add(name);
        const r = await fetch(`/api/files/${f.id}/download`, { credentials: "same-origin" });
        if (!r.ok) throw new Error(`Không tải được ${f.name} (${r.status})`);
        z.file(name, await r.blob(), { date: new Date((f.uploaded_at || "").replace(" ", "T") + "Z") });
        done++; bytes += f.size || 0;
        prog.textContent = `Đã lấy ${done}/${files.length} tệp · ${fmtSize(bytes)}/${fmtSize(total)}`;
      }
      z.file("_DANH_MUC.csv", csv([["Thư mục", "Tên tệp", "Mã sửa đổi", "Trạng thái CDE", "SHA-256", "Ngày tải"], ...files.map(f => [fp.get(f.folder_id) || "", f.name, f.revision, S.meta.cdeStatus[f.cde_status], f.sha256, fmtDT(f.uploaded_at)])]));
      const blob = await z.generateAsync({ type: "blob", compression: "STORE", streamFiles: true }, m => { prog.textContent = `Đang đóng gói ${Math.round(m.percent)}%`; });
      download(`HoSo_${safe(p.code)}_${stamp()}.zip`, blob);
      prog.textContent = `Đã đóng gói ${files.length} tệp, ${fmtSize(blob.size)}`;
    } catch (err) { fail(err); prog.textContent = ""; } finally { busy(b, false); }
  };

  $("#rall", box).onclick = () => download(`TongHopDuAn_${stamp()}.csv`, csvBlob([["Mã", "Tên dự án", "Chủ đầu tư", "Địa chỉ", "Loại công trình", "Phạm vi", "Hình thức hợp đồng", "Giá trị hợp đồng (đ)", "Giai đoạn", "Trạng thái", "Bắt đầu", "Kết thúc dự kiến", "Số hồ sơ", "Dung lượng (byte)", "Vấn đề mở", "Xung đột mở", "Mức cao, nghiêm trọng", "Cổng hiện tại đạt", "Cổng hiện tại tổng", "Thành viên"],
    ...list.map(p => { const s = p.stats || {}; return [p.code, p.name, p.client, p.address, p.type, p.scope, p.contract_form, p.contract_value, `${p.phase} ${phaseOf(p.phase).name}`, { active: "Đang thực hiện", paused: "Tạm dừng", done: "Hoàn thành" }[p.status] || p.status, p.start_date, p.end_date, s.files, s.bytes, s.openIssues, s.openClash, s.openHigh, s.gateDone, s.gateTotal, s.members]; })]));
}
