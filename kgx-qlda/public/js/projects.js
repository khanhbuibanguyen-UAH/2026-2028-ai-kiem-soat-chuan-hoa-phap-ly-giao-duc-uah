/* Dự án: danh sách, tạo, sửa; trang chi tiết với các thẻ Thư mục hồ sơ, Liên ngành, Giai đoạn, QA/QC, Bàn giao, Thành viên, Nhật ký */
import { S, $, $$, esc, icon, api, toast, fail, modal, confirmBox, formData, busy, fmtSize, fmtDate, fmtDT, vnd, num, opts, phaseOf, phaseChip, cdeChip, resChip, discName, lastPid, projectsList, canCreateProject, isAdmin, KIND_ICON, actionLabel } from "./core.js";
import { issueModal, issueView, issuesTable, filterBar, readFilters, applyText, heatmap } from "./issues.js";
import { folderOptions, quickUpload } from "./import.js";
import { traceChecks, errById, tvSw, TV_UNITS, tvDisc } from "./trace.js";
import { metaLine } from "./analyze.js";

const STATUS = { active: "Đang triển khai", paused: "Tạm dừng", done: "Hoàn thành" };
const INLINE = ["pdf", "png", "jpg", "jpeg", "webp", "gif"];

export function projectCard(p) {
  const s = p.stats || {}, pct = s.gateTotal ? Math.round(s.gateDone / s.gateTotal * 100) : 0;
  return `<a class="pcard" href="#/du-an/${p.id}"><div class="top"><span class="code">${esc(p.code)}</span><span class="ph">${phaseChip(p.phase)}</span><h3>${esc(p.name)}</h3></div>
    <div class="bd"><div><b>Chủ đầu tư:</b> ${esc(p.client || "—")}</div><div><b>Địa chỉ:</b> ${esc(p.address || "—")}</div>
      <div class="muted small">${[p.type, p.scope].filter(Boolean).map(esc).join(" · ")}</div>
      <div class="small" style="margin-top:6px;display:flex;justify-content:space-between"><span>Cổng ${esc(phaseOf(p.phase).short)}</span><span>${s.gateDone || 0}/${s.gateTotal || 0}</span></div><div class="progress"><i style="width:${pct}%"></i></div></div>
    <div class="ft"><span>${icon("file")}${num(s.files)} tệp</span><span>${icon("flag")}${s.openIssues || 0} vấn đề mở</span>${s.openHigh ? `<span class="chip crit">${s.openHigh} mức cao</span>` : ""}<span>${icon("users")}${s.members || 0}</span>${p.status !== "active" ? `<span class="chip">${STATUS[p.status]}</span>` : ""}</div></a>`;
}

/* ---------- Danh sách dự án ---------- */
export async function projectsPage(el, q) {
  const list = await projectsList(true);
  const f = q.f || "", groups = [["", "Tất cả"], ...S.meta.phaseGroups];
  const cnt = g => list.filter(p => !g || phaseOf(p.phase).group === g).length;
  el.innerHTML = `<section class="page-hero"><div class="wrap"><div class="crumbs"><a href="#/">Trang chủ</a> / Dự án</div><span class="eyebrow">Danh mục</span><h1>Dự án</h1>
    <p>Theo dõi tiến độ giai đoạn, hồ sơ, vấn đề liên ngành của từng dự án. Bấm vào thẻ để mở dự án.</p></div></section>
  <div class="wrap view-body"><div class="tabs" role="tablist">${groups.map(([g, l]) => `<a href="#/du-an${g ? "?f=" + g : ""}" class="${g === f ? "on" : ""}" role="tab">${esc(l)} <span class="cnt">${cnt(g)}</span></a>`).join("")}</div>
    <div class="btns" style="margin-bottom:18px"><input type="search" id="ps" placeholder="Tìm mã, tên dự án, chủ đầu tư, địa chỉ" style="max-width:360px">
      <select id="pst" aria-label="Tình trạng">${opts(Object.entries(STATUS), "", "Mọi tình trạng")}</select><span style="flex:1"></span>
      ${canCreateProject() ? `<button class="btn primary" type="button" id="pNew">${icon("plus")}Tạo dự án</button>` : ""}</div>
    <div id="pg"></div></div>`;
  const draw = () => {
    const t = $("#ps").value.trim().toLowerCase(), st = $("#pst").value;
    const rows = list.filter(p => (!f || phaseOf(p.phase).group === f) && (!st || p.status === st) && (!t || [p.code, p.name, p.client, p.address].some(x => String(x || "").toLowerCase().includes(t))));
    $("#pg").innerHTML = rows.length ? `<div class="proj-grid">${rows.map(projectCard).join("")}</div>` : `<div class="empty">Không có dự án phù hợp.</div>`;
  };
  $("#ps").oninput = draw; $("#pst").onchange = draw; draw();
  if ($("#pNew")) $("#pNew").onclick = newProjectModal;
  if (q.new === "1" && canCreateProject()) newProjectModal();
}

function projectForm(p = {}) {
  const M = S.meta, sel = (list, v) => opts(list.map(x => [x, x]), v, "—");
  return `<div class="form-grid">
    <label class="f">Mã dự án${p.id ? "" : " (để trống để tự sinh KGX-YY-NNN)"}<input type="text" name="code" value="${esc(p.code || "")}" maxlength="40" ${p.id ? "disabled" : ""} placeholder="KGX-26-001"></label>
    <label class="f">Tên dự án<input type="text" name="name" value="${esc(p.name || "")}" maxlength="200" required></label>
    <label class="f">Chủ đầu tư<input type="text" name="client" value="${esc(p.client || "")}" maxlength="200"></label>
    <label class="f">Địa chỉ công trình<input type="text" name="address" value="${esc(p.address || "")}" maxlength="300"></label>
    <label class="f">Loại công trình<select name="type">${sel(M.projectTypes, p.type)}</select></label>
    <label class="f">Phạm vi<select name="scope">${sel(M.scopes, p.scope)}</select></label>
    <label class="f">Hình thức hợp đồng<select name="contract_form">${sel(M.contractForms, p.contract_form)}</select></label>
    <label class="f">Giá trị hợp đồng (đ)<input type="number" name="contract_value" min="0" step="1000000" value="${Number(p.contract_value) || ""}"></label>
    <label class="f">Ngày bắt đầu<input type="date" name="start_date" value="${esc(p.start_date || "")}"></label>
    <label class="f">Ngày hoàn thành dự kiến<input type="date" name="end_date" value="${esc(p.end_date || "")}"></label>
    ${p.id ? `<label class="f">Tình trạng<select name="status">${opts(Object.entries(STATUS), p.status)}</select></label>` : ""}
    <label class="f full">Mô tả, ghi chú<textarea name="description" maxlength="4000">${esc(p.description || "")}</textarea></label></div>`;
}
export function newProjectModal() {
  const m = modal({ title: "Tạo dự án mới", wide: true, body: projectForm() + `<p class="small muted" style="margin-top:12px">Khi tạo, hệ thống sinh sẵn 14 thư mục hồ sơ, checklist cổng 7 giai đoạn, ITP hoàn thiện nội thất và danh mục hồ sơ bàn giao. Người tạo là Quản lý dự án.</p>`,
    foot: `<button class="btn ghost" type="button" data-x>Hủy</button><button class="btn primary" type="button" data-ok>${icon("plus")}Tạo dự án</button>` });
  m.$("[data-x]").onclick = m.close;
  m.$("[data-ok]").onclick = async e => {
    busy(e.target, true);
    try { const r = await api.post("/projects", formData(m.el)); S.projects = null; m.close(); toast("Đã tạo dự án"); location.hash = `#/du-an/${r.id}`; }
    catch (err) { fail(err); busy(e.target, false); }
  };
}
function editProjectModal(P, reload) {
  const m = modal({ title: `Sửa thông tin ${P.code}`, wide: true, body: projectForm(P) + (isAdmin() ? `<details class="fold" style="margin-top:16px"><summary>Xóa dự án<span class="hint">chỉ Quản trị</span></summary>
    <p class="small">Xóa dự án sẽ xóa toàn bộ thư mục, tệp, vấn đề, checklist, biên bản của dự án. Không khôi phục được (trừ khi có bản sao lưu). Nhập mã <b>${esc(P.code)}</b> để xác nhận.</p>
    <div class="btns"><input type="text" data-cf placeholder="${esc(P.code)}" style="max-width:220px"><button class="btn danger sm" type="button" data-del>${icon("trash")}Xóa dự án</button></div></details>` : ""),
    foot: `<button class="btn ghost" type="button" data-x>Hủy</button><button class="btn primary" type="button" data-ok>Lưu</button>` });
  m.$("[data-x]").onclick = m.close;
  m.$("[data-ok]").onclick = async e => {
    const b = formData(m.el); delete b.code;
    busy(e.target, true);
    try { await api.patch(`/projects/${P.id}`, b); S.projects = null; m.close(); toast("Đã lưu"); reload(); } catch (err) { fail(err); busy(e.target, false); }
  };
  if (m.$("[data-del]")) m.$("[data-del]").onclick = async () => {
    try { await api.del(`/projects/${P.id}`, { confirm: m.$("[data-cf]").value }); S.projects = null; m.close(); toast("Đã xóa dự án " + P.code); location.hash = "#/du-an"; } catch (err) { fail(err); }
  };
}

/* ---------- Trang chi tiết ---------- */
const TABS = [["ho-so", "folder", "Thư mục hồ sơ"], ["lien-nganh", "coord", "Kiểm soát liên ngành"], ["giai-doan", "steps", "Giai đoạn & cổng"], ["qaqc", "qc", "QA/QC & Nghiệm thu"], ["ban-giao", "handover", "Bàn giao"], ["thanh-vien", "users", "Thành viên"], ["nhat-ky", "clock", "Nhật ký"]];
export function stepper(P) {
  const idx = S.meta.phases.findIndex(x => x.k === P.phase);
  return `<div class="stepper">${S.meta.phases.map((x, i) => `<div class="st ${i < idx ? "done" : i === idx ? "cur" : ""}" title="${esc(x.name)}"><span class="k">${x.k}${i < idx ? " ✓" : ""}</span>${esc(x.short)}</div>`).join("")}</div>`;
}
export async function projectPage(el, parts, q) {
  const id = parseInt(parts[0], 10), tab = TABS.some(t => t[0] === parts[1]) ? parts[1] : "ho-so";
  const P = await api.get(`/projects/${id}`);
  lastPid(id);
  const reload = () => projectPage(el, parts, q).catch(fail);
  const s = P.stats;
  el.innerHTML = `<section class="page-hero"><div class="wrap"><div class="crumbs"><a href="#/">Trang chủ</a> / <a href="#/du-an">Dự án</a> / ${esc(P.code)}</div>
    <div style="display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:flex-start"><div><span class="eyebrow">${esc(P.code)}</span><h1>${esc(P.name)}</h1>
      <p>${[P.client && "Chủ đầu tư: " + P.client, P.address].filter(Boolean).map(esc).join(" · ")}</p>
      <div class="btns" style="margin-top:8px">${phaseChip(P.phase)}<span class="chip">${STATUS[P.status]}</span><span class="chip info">Vai trò: ${esc(S.meta.roles[P.myRole] || P.myRole)}${P.myDisc ? " · " + esc(P.myDisc) : ""}</span></div></div>
      <div class="btns">${P.myRole !== "owner" ? `<a class="btn primary sm" href="#/nhap?p=${P.id}">${icon("upload")}Nhập hồ sơ</a>` : ""}<a class="btn sm" href="#/bao-cao?p=${P.id}">${icon("report")}Báo cáo</a>${P.can.edit ? `<button class="btn sm" type="button" id="pEdit">${icon("edit")}Sửa thông tin</button>` : ""}</div></div>
    <div class="stats" style="margin-top:18px;box-shadow:none"><div class="s"><div class="v" style="font-size:1.6rem">${num(s.files)}</div><div class="k">Tệp hồ sơ</div><div class="d">${fmtSize(s.bytes)}</div></div>
      <div class="s"><div class="v" style="font-size:1.6rem">${s.openIssues}</div><div class="k">Vấn đề đang mở</div><div class="d">${s.openClash} xung đột · ${s.openHigh} mức cao</div></div>
      <div class="s"><div class="v" style="font-size:1.6rem">${s.gateDone}/${s.gateTotal}</div><div class="k">Cổng ${esc(phaseOf(P.phase).name)}</div><div class="d">${P.gateMissing.length ? P.gateMissing.length + " điều kiện chưa đạt" : "đủ điều kiện chuyển giai đoạn"}</div></div>
      <div class="s"><div class="v" style="font-size:1.6rem">${s.members}</div><div class="k">Thành viên</div><div class="d">${P.contract_value ? vnd(P.contract_value) : esc(P.contract_form || "")}</div></div></div>
    <div style="margin-top:16px">${stepper(P)}</div></div></section>
  <div class="wrap" style="padding-top:18px"><div class="tabs" style="margin-bottom:0">${TABS.map(([k, ic, l]) => `<a href="#/du-an/${P.id}/${k}" class="${k === tab ? "on" : ""}">${icon(ic)}${esc(l)}</a>`).join("")}</div></div>
  <div class="wrap view-body" id="tabBody"></div>`;
  if ($("#pEdit", el)) $("#pEdit", el).onclick = () => editProjectModal(P, reload);
  const box = $("#tabBody", el);
  const fn = { "ho-so": filesTab, "lien-nganh": issuesTab, "giai-doan": phaseTab, qaqc: qaqcTab, "ban-giao": handoverTab, "thanh-vien": membersTab, "nhat-ky": logTab }[tab];
  await fn(box, P, parts.slice(2), q, reload);
}

/* ---------- Thư mục hồ sơ ---------- */
const subtree = (P, id) => { const ids = [id]; for (let i = 0; i < ids.length; i++) P.folders.filter(f => f.parent_id === ids[i]).forEach(f => ids.push(f.id)); return ids; };
const countIn = (P, id) => subtree(P, id).reduce((a, x) => a + ((P.folders.find(f => f.id === x) || {}).files || 0), 0);
const rootCode = (P, fid) => { let f = P.folders.find(x => x.id === fid); for (let i = 0; i < 10 && f && f.parent_id; i++) f = P.folders.find(x => x.id === f.parent_id); return f ? f.code : ""; };
const upWho = up => up === "*" ? "mọi chủ trì bộ môn, giám sát" : up === "PM" ? "Quản lý dự án" : up === "QAQC" ? "Giám sát QA/QC" : "bộ môn " + up.replace(/,/g, ", ");
export const canEditFile = (P, f) => P.can.edit || (P.myRole !== "owner" && f.cde_status !== "published" && (f.uploaded_by === S.me.id || (P.myRole === "lead" && (P.folders.find(x => x.id === f.folder_id) || {}).canUpload)));

function fileRows(files, P, { folderCol = false } = {}) {
  if (!files.length) return `<tr><td colspan="7"><div class="muted small" style="padding:10px 0">Chưa có tệp.</div></td></tr>`;
  return files.map(f => `<tr data-file="${f.id}"><td><div style="display:flex;gap:10px;align-items:flex-start">${icon(KIND_ICON[f.kind] || "file")}<div><a href="#" data-open><b>${esc(f.name)}</b></a>
      <div class="sub">${folderCol ? esc(rootCode(P, f.folder_id) + " · ") : ""}${esc(f.rel_path && f.rel_path !== f.name ? f.rel_path : S.meta.kindLabel[f.kind] || f.kind)}</div></div></div></td>
    <td class="small">${esc(f.revision || "—")}</td><td>${cdeChip(f.cde_status)}</td><td class="small">${esc(metaLine(f.meta)) || "—"}</td>
    <td class="num small">${fmtSize(f.size)}</td><td class="small">${esc(f.uploader || "")}<div class="sub">${fmtDT(f.uploaded_at)}</div></td>
    <td><div class="btns" style="flex-wrap:nowrap;gap:4px">${INLINE.includes(f.ext) ? `<a class="btn xs ghost" href="/api/files/${f.id}/download?inline=1" target="_blank" rel="noopener" title="Xem">${icon("eye")}</a>` : ""}<a class="btn xs ghost" href="/api/files/${f.id}/download" title="Tải về">${icon("download")}</a>${canEditFile(P, f) ? `<button class="btn xs ghost" type="button" data-edit title="Sửa">${icon("edit")}</button>` : ""}</div></td></tr>`).join("");
}
function bindFileRows(root, files, P, refresh) {
  $$("[data-file]", root).forEach(tr => {
    const f = files.find(x => x.id === +tr.dataset.file);
    const o = $("[data-open]", tr); if (o) o.onclick = e => { e.preventDefault(); fileModal(f, P, files, refresh); };
    const ed = $("[data-edit]", tr); if (ed) ed.onclick = () => editFileModal(f, P, files, refresh);
  });
}
const FILE_HEAD = `<thead><tr><th>Tệp</th><th>Mã sửa đổi</th><th>Trạng thái</th><th>Thông tin</th><th class="num">Dung lượng</th><th>Người tải</th><th></th></tr></thead>`;

async function filesTab(box, P, sub, q, reload) {
  const fid = parseInt(sub[0], 10);
  const roots = P.folders.filter(f => !f.parent_id);
  if (!fid) {
    const files = await api.get(`/projects/${P.id}/files`);
    box.innerHTML = `<div class="sec-head" style="margin-bottom:16px"><div><h2 style="font-size:1.3rem">14 thư mục hồ sơ</h2><p class="small">Bấm vào thư mục để xem, tải lên tệp. ${P.myRole === "owner" ? "Chủ đầu tư chỉ thấy tệp ở trạng thái Phát hành." : "Biểu tượng khóa: tài khoản không được tải lên thư mục đó."}</p></div></div>
      <div class="folders-grid">${roots.map(f => `<a class="ftile" href="#/du-an/${P.id}/ho-so/${f.id}"><span class="code">${esc(f.code)}</span><span class="n">${countIn(P, f.id)} tệp</span><span class="ic">${icon(f.icon || "folder")}</span><span class="t">${esc(f.name)}</span><span class="x">${f.canUpload ? "Được tải lên" : icon("lock") + " Chỉ xem"}</span></a>`).join("")}</div>
      <div class="panel" style="margin-top:22px"><div class="panel-head"><h3>Tệp mới cập nhật</h3><span class="small muted">${files.length} tệp</span></div>
      <div class="tbl-wrap"><table>${FILE_HEAD}<tbody>${fileRows(files.slice(0, 20), P, { folderCol: true })}</tbody></table></div></div>`;
    bindFileRows(box, files, P, reload);
    return;
  }
  const folder = P.folders.find(f => f.id === fid);
  if (!folder) { box.innerHTML = '<div class="empty">Không tìm thấy thư mục.</div>'; return; }
  const files = await api.get(`/projects/${P.id}/files?folder_id=${fid}`);
  const subs = P.folders.filter(f => f.parent_id === fid);
  box.innerHTML = `<div class="fx"><nav class="ftree" aria-label="Thư mục">${roots.map(r => `<a href="#/du-an/${P.id}/ho-so/${r.id}" class="${r.id === fid ? "on" : ""}"><span class="c">${esc(r.code)}</span>${esc(r.name)}<span class="n">${countIn(P, r.id)}</span></a>
      ${P.folders.filter(c => c.parent_id === r.id).map(c => `<a href="#/du-an/${P.id}/ho-so/${c.id}" class="sub ${c.id === fid ? "on" : ""}">${icon("folder")}${esc(c.name)}<span class="n">${countIn(P, c.id)}</span></a>`).join("")}`).join("")}</nav>
    <div><div class="panel"><div class="panel-head"><div><h2>${folder.code ? `<span style="color:var(--accent)">${esc(folder.code)}</span> ` : ""}${esc(folder.name)}</h2>
      <p class="small muted" style="margin:4px 0 0">Được tải lên: ${esc(upWho(folder.up))} và Quản lý dự án.${(S.meta.folders.find(x => x.code === rootCode(P, fid)) || { ext: [] }).ext.length ? " Định dạng gợi ý: " + S.meta.folders.find(x => x.code === rootCode(P, fid)).ext.map(e => "." + e).join(" ") : ""}</p></div>
      <div class="btns">${folder.canUpload ? `<button class="btn primary sm" type="button" id="fUp">${icon("upload")}Tải tệp lên</button><button class="btn sm" type="button" id="fSub">${icon("plus")}Thư mục con</button>` : `<span class="chip">${icon("lock")} Chỉ xem</span>`}
      ${folder.parent_id && P.can.edit ? `<button class="btn sm danger" type="button" id="fDel">${icon("trash")}Xóa thư mục</button>` : ""}</div></div>
      ${subs.length ? `<div class="btns" style="margin-bottom:12px">${subs.map(c => `<a class="btn sm ghost" href="#/du-an/${P.id}/ho-so/${c.id}">${icon("folder")}${esc(c.name)} (${countIn(P, c.id)})</a>`).join("")}</div>` : ""}
      <div class="btns" style="margin-bottom:12px"><input type="search" id="fs" placeholder="Tìm tên tệp" style="max-width:260px"><select id="fc" aria-label="Trạng thái">${opts(Object.entries(S.meta.cdeStatus), "", "Mọi trạng thái")}</select>
        <select id="fk" aria-label="Loại tệp">${opts([...new Set(files.map(f => f.kind))].map(k => [k, S.meta.kindLabel[k] || k]), "", "Mọi loại tệp")}</select><span class="small muted" id="fn"></span></div>
      <div class="tbl-wrap"><table>${FILE_HEAD}<tbody id="ftb"></tbody></table></div></div></div></div>`;
  const draw = () => {
    const t = $("#fs").value.trim().toLowerCase(), c = $("#fc").value, k = $("#fk").value;
    const rows = files.filter(f => (!t || (f.name + " " + (f.rel_path || "")).toLowerCase().includes(t)) && (!c || f.cde_status === c) && (!k || f.kind === k));
    $("#ftb").innerHTML = fileRows(rows, P);
    $("#fn").textContent = `${rows.length}/${files.length} tệp`;
    bindFileRows(box, files, P, reload);
  };
  $("#fs").oninput = draw; $("#fc").onchange = draw; $("#fk").onchange = draw; draw();
  if ($("#fUp")) $("#fUp").onclick = () => quickUpload(P, folder, reload);
  if ($("#fSub")) $("#fSub").onclick = () => {
    const m = modal({ title: `Thư mục con trong ${folder.name}`, body: `<label class="f">Tên thư mục<input type="text" name="name" maxlength="120" placeholder="VD: Mặt bằng, Chi tiết, Shop drawing"></label>`, foot: `<button class="btn primary" type="button" data-ok>Tạo</button>` });
    m.$("[data-ok]").onclick = async () => { try { const r = await api.post(`/projects/${P.id}/folders`, { parent_id: fid, name: m.$("[name=name]").value }); m.close(); location.hash = `#/du-an/${P.id}/ho-so/${r.id}`; } catch (err) { fail(err); } };
  };
  if ($("#fDel")) $("#fDel").onclick = async () => {
    if (!await confirmBox(`Xóa thư mục "${folder.name}"? Thư mục phải trống.`, { danger: true, ok: "Xóa" })) return;
    try { await api.del(`/projects/${P.id}/folders/${fid}`); toast("Đã xóa thư mục"); location.hash = `#/du-an/${P.id}/ho-so/${folder.parent_id}`; } catch (err) { fail(err); }
  };
}

function fileModal(f, P, files, refresh) {
  const m0 = f.meta || {}, folder = P.folders.find(x => x.id === f.folder_id) || {};
  const sup = f.supersedes_id ? files.find(x => x.id === f.supersedes_id) : null;
  const preview = ["png", "jpg", "jpeg", "webp", "gif"].includes(f.ext) ? `<img src="/api/files/${f.id}/download?inline=1" alt="${esc(f.name)}" style="max-width:100%;max-height:56vh;display:block;margin:0 auto 14px;border:1px solid var(--border)">`
    : f.ext === "pdf" ? `<iframe src="/api/files/${f.id}/download?inline=1" title="${esc(f.name)}" style="width:100%;height:56vh;border:1px solid var(--border);margin-bottom:14px"></iframe>` : "";
  const row = (k, v) => v === undefined || v === null || v === "" ? "" : `<dt>${k}</dt><dd>${v}</dd>`;
  const canE = canEditFile(P, f);
  const next = [];
  if (canE && f.cde_status === "wip") next.push(["shared", "Chuyển Chia sẻ"]);
  if (P.can.publish && ["wip", "shared"].includes(f.cde_status)) next.push(["published", "Phát hành"]);
  if (P.can.publish && f.cde_status === "published") next.push(["archived", "Chuyển Lưu trữ"]);
  if (canE && f.cde_status === "shared") next.push(["wip", "Trả về Đang làm"]);
  const m = modal({ title: f.name, wide: true, body: `${preview}<div class="btns" style="margin-bottom:12px">${cdeChip(f.cde_status)}${f.revision ? `<span class="chip">${esc(f.revision)}</span>` : ""}<span class="chip">${esc(S.meta.kindLabel[f.kind] || f.kind)}</span>${m0.sha_mismatch ? '<span class="chip crit">SHA-256 phía trình duyệt khác máy chủ</span>' : ""}</div>
    <dl class="kv">${row("Thư mục", esc(`${folder.code || ""} ${folder.name || ""}`))}${row("Đường dẫn gốc", f.rel_path && f.rel_path !== f.name ? `<span class="mono">${esc(f.rel_path)}</span>` : "")}
      ${row("Bộ môn", esc(f.discipline ? `${f.discipline} · ${discName(f.discipline)}` : ""))}${row("Dung lượng", fmtSize(f.size))}${row("Người tải lên", esc(`${f.uploader || ""} · ${fmtDT(f.uploaded_at)}`))}
      ${row("Thay thế cho", sup ? esc(`${sup.name} ${sup.revision || ""}`) : "")}${row("Ghi chú", esc(f.note))}
      ${row("Phần mềm, phiên bản", esc(tvSw(f)))}${row("Đơn vị bản vẽ", m0.units != null ? esc(TV_UNITS[m0.units] || "mã " + m0.units) : "")}
      ${row("Lớp (layer)", m0.layers && m0.layers.length ? `${m0.layers.length} lớp; bộ môn theo lớp: ${esc([...new Set(m0.layers.map(tvDisc).filter(Boolean))].join(", ") || "—")}<div class="small muted">${esc(m0.layers.slice(0, 40).join(", "))}</div>` : "")}
      ${row("Cao độ ghi", esc((m0.levels || []).join("; ")))}${row("Tỷ lệ ghi", esc((m0.scales || []).join("; ")))}${row("Số trang", m0.pages || m0.slides || m0.sheets || "")}
      ${row("Tác giả", esc(m0.author))}${row("Tiêu đề", esc(m0.title))}${row("Ứng dụng tạo", esc(m0.application || m0.producer))}${row("Kích thước ảnh", m0.w ? `${m0.w}×${m0.h} px` : "")}
      ${row("Nội dung trích", m0.text ? `<span class="small">${esc(m0.text)}</span>` : "")}${row("SHA-256", `<span class="mono small" style="word-break:break-all">${esc(f.sha256)}</span>`)}</dl>`,
    foot: `${canE ? `<button class="btn danger sm" type="button" data-del>${icon("trash")}Xóa</button>` : ""}<span style="flex:1"></span>${next.map(([k, l]) => `<button class="btn sm" type="button" data-cde="${k}">${esc(l)}</button>`).join("")}
      ${canE ? `<button class="btn sm" type="button" data-ed>${icon("edit")}Sửa</button>` : ""}<a class="btn primary sm" href="/api/files/${f.id}/download">${icon("download")}Tải về</a>` });
  m.$$("[data-cde]").forEach(b => b.onclick = async () => { try { await api.patch(`/files/${f.id}`, { cde_status: b.dataset.cde }); m.close(); toast("Đã đổi trạng thái"); refresh(); } catch (err) { fail(err); } });
  if (m.$("[data-ed]")) m.$("[data-ed]").onclick = () => { m.close(); editFileModal(f, P, files, refresh); };
  if (m.$("[data-del]")) m.$("[data-del]").onclick = async () => {
    if (!await confirmBox(`Xóa tệp "${f.name}"? Không khôi phục được.`, { danger: true, ok: "Xóa" })) return;
    try { await api.del(`/files/${f.id}`); m.close(); toast("Đã xóa tệp"); refresh(); } catch (err) { fail(err); }
  };
}
function editFileModal(f, P, files, refresh) {
  const st = Object.entries(S.meta.cdeStatus).filter(([k]) => P.can.publish || k !== "published" || f.cde_status === "published");
  const same = files.filter(x => x.id !== f.id && x.ext === f.ext);
  const m = modal({ title: `Sửa: ${f.name}`, body: `<div class="form-grid">
    <label class="f">Mã sửa đổi<input type="text" name="revision" value="${esc(f.revision || "")}" maxlength="20" placeholder="Rev A"></label>
    <label class="f">Trạng thái CDE<select name="cde_status">${opts(st, f.cde_status)}</select></label>
    <label class="f">Bộ môn<select name="discipline">${opts(S.meta.disciplines, f.discipline, "—")}</select></label>
    <label class="f">Chuyển sang thư mục<select name="folder_id">${folderOptions(P, f.folder_id)}</select></label>
    <label class="f full">Thay thế cho bản (khi Phát hành, bản cũ tự chuyển Lưu trữ)<select name="supersedes_id">${opts(same.map(x => [x.id, `${x.name} ${x.revision || ""} · ${S.meta.cdeStatus[x.cde_status]}`]), f.supersedes_id, "— Không —")}</select></label>
    <label class="f full">Ghi chú<textarea name="note" maxlength="1000">${esc(f.note || "")}</textarea></label></div>`,
    foot: `<button class="btn ghost" type="button" data-x>Hủy</button><button class="btn primary" type="button" data-ok>Lưu</button>` });
  m.$("[data-x]").onclick = m.close;
  m.$("[data-ok]").onclick = async e => {
    const b = formData(m.el);
    b.folder_id = +b.folder_id; b.supersedes_id = b.supersedes_id ? +b.supersedes_id : 0;
    busy(e.target, true);
    try { await api.patch(`/files/${f.id}`, b); m.close(); toast("Đã lưu"); refresh(); } catch (err) { fail(err); busy(e.target, false); }
  };
}

/* ---------- Kiểm soát liên ngành của dự án ---------- */
async function issuesTab(box, P, sub, q, reload) {
  const [list, files] = await Promise.all([api.get(`/projects/${P.id}/issues`), api.get(`/projects/${P.id}/files`)]);
  const open = list.filter(i => i.status !== "closed");
  const checks = P.myRole === "owner" ? [] : traceChecks(files, P.folders, P);
  box.innerHTML = `<div class="grid-2"><div class="panel" style="margin:0"><div class="panel-head"><h3>Bản đồ liên ngành</h3><span class="small muted">${open.length} vấn đề đang mở</span></div>${heatmap(open.filter(i => i.disc_a && i.disc_b))}</div>
    <div class="panel" style="margin:0"><div class="panel-head"><h3>Kiểm tra tự động hồ sơ</h3><span class="small muted">${checks.length} gợi ý</span></div>
      ${checks.length ? `<ul class="notes">${checks.map((c, k) => `<li class="${c.lv}">${icon(c.lv === "warn" ? "warn" : "info")}<span style="flex:1">${c.e ? `<b>${esc(c.e)}</b> ` : ""}${esc(c.msg)}${c.files.length ? `<br><span class="small muted">${esc(c.files.slice(0, 3).map(f => f.path).join("; "))}${c.files.length > 3 ? "…" : ""}</span>` : ""}</span>${P.can.issue && c.e ? `<button class="btn xs" type="button" data-mk="${k}">Tạo vấn đề</button>` : ""}</li>`).join("")}</ul>` : '<p class="muted small" style="margin:0">Không có gợi ý theo dữ liệu đọc được.</p>'}
      <p class="small muted" style="margin:10px 0 0">Hệ thống không kiểm tra va chạm hình học 3D; các mục trên là gợi ý để chủ trì bộ môn kiểm tra lại.</p></div></div>
    <div class="panel" style="margin-top:18px"><div class="panel-head"><h3>Sổ vấn đề</h3>${P.can.issue ? `<button class="btn primary sm" type="button" id="iNew">${icon("plus")}Tạo vấn đề</button>` : ""}</div>
      ${filterBar(q)}<div id="itb"></div></div>`;
  const draw = () => {
    const f = readFilters(box);
    let rows = list.filter(i => (!f.type || i.type === f.type) && (!f.status || (f.status === "openall" ? i.status !== "closed" : i.status === f.status)) && (!f.severity || i.severity === f.severity) && (!f.disc || i.disc_a === f.disc || i.disc_b === f.disc) && (!f.err || i.err === f.err));
    rows = applyText(rows, f.text);
    $("#itb", box).innerHTML = issuesTable(rows);
    $$("[data-issue]", box).forEach(tr => tr.onclick = () => issueView(+tr.dataset.issue, P, reload).catch(fail));
  };
  $$("[data-filters] [data-k]", box).forEach(x => { x.oninput = draw; x.onchange = draw; });
  draw();
  if ($("#iNew", box)) $("#iNew", box).onclick = () => issueModal(P, null, {}, reload);
  $$("[data-mk]", box).forEach(b => b.onclick = () => {
    const c = checks[+b.dataset.mk], e = errById(c.e);
    issueModal(P, null, { type: "clash", err: c.e, title: `${c.e}: ${c.msg}`.slice(0, 300), description: c.msg + (c.files.length ? "\nTệp: " + c.files.map(f => f.path).join("; ") : ""), file_ids: c.files.map(f => f.id), disc_a: e ? e.cap[0][0] : "", disc_b: e ? e.cap[0][1] : "", fidic: e ? e.fidic.slice(0, 300) : "", severity: c.lv === "warn" ? "high" : "medium" }, reload);
  });
  if (q.issue) issueView(+q.issue, P, reload).catch(fail);
}

/* ---------- Checklist dùng chung (cổng giai đoạn, ITP, bàn giao) ---------- */
function checklistHtml(items, P) {
  if (!items.length) return '<p class="muted small">Chưa có mục nào.</p>';
  return `<ul class="cl">${items.map(c => `<li class="${c.done ? "done" : ""}" data-cl="${c.id}"><input type="checkbox" ${c.done ? "checked" : ""} ${P.can.tick ? "" : "disabled"} aria-label="Xác nhận: ${esc(c.text)}">
    <div><div class="t">${esc(c.text)}${c.required ? "" : ' <span class="chip">không bắt buộc</span>'}</div><div class="m">
      ${c.errs ? c.errs.split(/,\s*/).map(e => `<span class="chip gold" title="${esc((errById(e) || {}).ten || "")}">${esc(e)}</span>`).join("") : ""}
      ${c.folder_code ? `<a href="#/du-an/${P.id}/ho-so/${(P.folders.find(f => !f.parent_id && f.code === c.folder_code) || {}).id || ""}">${icon("folder")}Minh chứng: thư mục ${esc(c.folder_code)}</a>` : ""}
      ${c.evidence_file_id ? `<a href="/api/files/${c.evidence_file_id}/download">${icon("file")}${esc(c.evidence_name || "tệp minh chứng")}</a>` : ""}
      ${c.done ? `<span>${icon("check")}${esc(c.done_by_name || "")} · ${fmtDT(c.done_at)}</span>` : ""}${c.note ? `<span>${icon("chat")}${esc(c.note)}</span>` : ""}</div></div>
    <div class="btns" style="gap:4px;flex-wrap:nowrap">${P.can.tick ? `<button class="btn xs" type="button" data-ev>Minh chứng</button>` : ""}${P.can.checklist ? `<button class="btn xs ghost" type="button" data-cdel title="Xóa mục">${icon("trash")}</button>` : ""}</div></li>`).join("")}</ul>`;
}
function bindChecklist(root, items, P, refresh) {
  $$("[data-cl]", root).forEach(li => {
    const c = items.find(x => x.id === +li.dataset.cl);
    const cb = $("input[type=checkbox]", li);
    cb.onchange = async () => { try { await api.patch(`/checklists/${c.id}`, { done: cb.checked }); refresh(); } catch (err) { cb.checked = !cb.checked; fail(err); } };
    const ev = $("[data-ev]", li); if (ev) ev.onclick = () => evidenceModal(c, P, refresh);
    const del = $("[data-cdel]", li); if (del) del.onclick = async () => { if (!await confirmBox(`Xóa mục "${c.text}"?`, { danger: true, ok: "Xóa" })) return; try { await api.del(`/checklists/${c.id}`); refresh(); } catch (err) { fail(err); } };
  });
}
async function evidenceModal(c, P, refresh) {
  const files = await api.get(`/projects/${P.id}/files`);
  const root = P.folders.find(f => !f.parent_id && f.code === c.folder_code);
  const inRoot = root ? new Set(P.folders.filter(f => f.id === root.id || f.parent_id === root.id).map(f => f.id)) : null;
  const sorted = inRoot ? [...files.filter(f => inRoot.has(f.folder_id)), ...files.filter(f => !inRoot.has(f.folder_id))] : files;
  const m = modal({ title: "Minh chứng, ghi chú", body: `<p class="small">${esc(c.text)}</p><div class="form-grid"><label class="f full">Tệp minh chứng${root ? ` (ưu tiên thư mục ${esc(root.code)} ${esc(root.name)})` : ""}
    <select name="evidence_file_id">${opts(sorted.map(f => [f.id, `${rootCode(P, f.folder_id)} · ${f.name} ${f.revision || ""}`]), c.evidence_file_id, "— Không gắn tệp —")}</select></label>
    <label class="f full">Ghi chú<textarea name="note" maxlength="1000">${esc(c.note || "")}</textarea></label>
    ${c.done ? "" : `<label class="check full"><input type="checkbox" name="done"><span>Đồng thời xác nhận đạt</span></label>`}</div>`,
    foot: `<button class="btn ghost" type="button" data-x>Hủy</button><button class="btn primary" type="button" data-ok>Lưu</button>` });
  m.$("[data-x]").onclick = m.close;
  m.$("[data-ok]").onclick = async () => {
    const b = formData(m.el); b.evidence_file_id = b.evidence_file_id ? +b.evidence_file_id : 0; if (!b.done) delete b.done;
    try { await api.patch(`/checklists/${c.id}`, b); m.close(); refresh(); } catch (err) { fail(err); }
  };
}
function addItemModal(P, kind, phase, refresh, grp) {
  const m = modal({ title: "Thêm mục kiểm tra", body: `<div class="form-grid">${kind !== "gate" ? `<label class="f">Nhóm<input type="text" name="grp" value="${esc(grp || "")}" maxlength="80"></label>` : ""}
    <label class="f">Giai đoạn<select name="phase">${opts(S.meta.phases.map(p => [p.k, `${p.k} · ${p.name}`]), phase)}</select></label>
    <label class="f full">Nội dung<textarea name="text" maxlength="500"></textarea></label><label class="check full"><input type="checkbox" name="required" checked><span>Bắt buộc (chặn chuyển giai đoạn nếu chưa đạt)</span></label></div>`,
    foot: `<button class="btn primary" type="button" data-ok>Thêm</button>` });
  m.$("[data-ok]").onclick = async () => { try { await api.post(`/projects/${P.id}/checklists`, { ...formData(m.el), kind }); m.close(); refresh(); } catch (err) { fail(err); } };
}

/* ---------- Giai đoạn & cổng ---------- */
async function phaseTab(box, P, sub, q, reload) {
  const [items, log] = await Promise.all([api.get(`/projects/${P.id}/checklists?kind=gate`), api.get(`/projects/${P.id}/phase-log`)]);
  const cur = P.phase, M = S.meta;
  const curItems = items.filter(c => c.phase === cur);
  box.innerHTML = `<div class="panel"><div class="panel-head"><div><h2>Cổng giai đoạn ${esc(cur)} · ${esc(phaseOf(cur).name)}</h2><p class="small muted" style="margin:4px 0 0">Điều kiện để chuyển sang giai đoạn sau. Quản lý dự án và Giám sát QA/QC xác nhận; mỗi mục nên gắn tệp minh chứng.</p></div>
      <div class="btns">${P.can.checklist ? `<button class="btn sm" type="button" id="gAdd">${icon("plus")}Thêm điều kiện</button>` : ""}${P.can.phase ? `<button class="btn primary sm" type="button" id="gGo">${icon("steps")}Chuyển giai đoạn</button>` : ""}</div></div>
    ${P.gateMissing.length ? `<div class="note warn"><b>Chưa đủ điều kiện chuyển giai đoạn (${P.gateMissing.length}):</b><ul style="margin:6px 0 0;padding-left:18px">${P.gateMissing.map(x => `<li>${esc(x.text)}</li>`).join("")}</ul></div>` : '<div class="note"><b>Đủ điều kiện chuyển giai đoạn.</b></div>'}
    <div id="gCur">${checklistHtml(curItems, P)}</div></div>
    <h3 style="margin:22px 0 10px">Các giai đoạn khác</h3>
    ${M.phases.filter(x => x.k !== cur).map(x => { const it = items.filter(c => c.phase === x.k); return `<details class="fold" data-ph="${x.k}"><summary><span>${x.k} · ${esc(x.name)}</span><span class="hint">${it.filter(c => c.done).length}/${it.length} đạt</span></summary><div style="margin-top:10px">${checklistHtml(it, P)}</div></details>`; }).join("")}
    <div class="panel" style="margin-top:22px"><div class="panel-head"><h3>Nhật ký chuyển giai đoạn</h3></div>
      ${log.length ? `<div class="tbl-wrap"><table><thead><tr><th>Thời điểm</th><th>Chuyển</th><th>Người thực hiện</th><th>Lý do</th></tr></thead><tbody>${log.map(l => `<tr><td class="small">${fmtDT(l.at)}</td><td><b>${esc(l.from_phase)} → ${esc(l.to_phase)}</b>${l.forced ? ' <span class="chip crit">bỏ qua cổng chưa đạt</span>' : ""}</td><td class="small">${esc(l.user_name || "")}</td><td class="small">${esc(l.reason || "")}${l.forced ? `<div class="sub">Điều kiện bỏ qua: ${esc(JSON.parse(l.missing || "[]").join("; "))}</div>` : ""}</td></tr>`).join("")}</tbody></table></div>` : '<p class="muted small" style="margin:0">Chưa chuyển giai đoạn lần nào.</p>'}</div>`;
  bindChecklist(box, items, P, reload);
  if ($("#gAdd", box)) $("#gAdd", box).onclick = () => addItemModal(P, "gate", cur, reload);
  if ($("#gGo", box)) $("#gGo", box).onclick = () => advanceModal(P, reload);
}
function advanceModal(P, reload) {
  const M = S.meta, idx = M.phases.findIndex(x => x.k === P.phase), nxt = M.phases[Math.min(idx + 1, M.phases.length - 1)].k;
  const m = modal({ title: "Chuyển giai đoạn", body: `<div class="form-grid"><label class="f full">Chuyển từ ${esc(P.phase)} · ${esc(phaseOf(P.phase).name)} sang
      <select name="to">${opts(M.phases.filter(x => x.k !== P.phase).map(x => [x.k, `${x.k} · ${x.name}`]), nxt)}</select></label>
    <div class="full" data-miss></div>
    <label class="f full">Lý do, ghi chú (bắt buộc khi quay lại hoặc khi bỏ qua điều kiện chưa đạt; ít nhất 10 ký tự)<textarea name="reason" maxlength="2000"></textarea></label>
    <label class="check full" data-fw hidden><input type="checkbox" name="force"><span>Tôi chịu trách nhiệm chuyển giai đoạn khi cổng chưa đạt; lý do được ghi vào nhật ký</span></label></div>`,
    foot: `<button class="btn ghost" type="button" data-x>Hủy</button><button class="btn primary" type="button" data-ok>Chuyển giai đoạn</button>` });
  const upd = () => {
    const to = m.$("[name=to]").value, fwd = M.phases.findIndex(x => x.k === to) > idx;
    m.$("[data-miss]").innerHTML = fwd && P.gateMissing.length ? `<div class="note warn" style="margin:0"><b>Cổng ${esc(P.phase)} chưa đạt:</b><ul style="margin:6px 0 0;padding-left:18px">${P.gateMissing.map(x => `<li>${esc(x.text)}</li>`).join("")}</ul></div>` : fwd ? '<div class="note" style="margin:0">Cổng giai đoạn đã đạt.</div>' : '<div class="note warn" style="margin:0">Quay lại giai đoạn trước: ghi rõ lý do.</div>';
    m.$("[data-fw]").hidden = !(fwd && P.gateMissing.length);
  };
  m.$("[name=to]").onchange = upd; upd();
  m.$("[data-x]").onclick = m.close;
  m.$("[data-ok]").onclick = async e => {
    busy(e.target, true);
    try { const r = await api.post(`/projects/${P.id}/phase`, formData(m.el)); m.close(); S.projects = null; toast(r.forced ? "Đã chuyển giai đoạn (đã ghi lý do bỏ qua cổng)" : "Đã chuyển giai đoạn"); reload(); }
    catch (err) { fail(err); busy(e.target, false); }
  };
}

/* ---------- QA/QC & nghiệm thu ---------- */
async function qaqcTab(box, P, sub, q, reload) {
  const [ncr, itp, acc] = await Promise.all([api.get(`/projects/${P.id}/issues?type=ncr`), api.get(`/projects/${P.id}/checklists?kind=itp`), api.get(`/projects/${P.id}/acceptances`)]);
  const grps = [...new Set(itp.map(c => c.grp || "Khác"))];
  box.innerHTML = `<div class="panel"><div class="panel-head"><div><h2>Phiếu không phù hợp (NCR)</h2><p class="small muted" style="margin:4px 0 0">NCR đang mở chặn chuyển giai đoạn từ Hoàn thiện nội thất đến Bàn giao.</p></div>${P.can.issue ? `<button class="btn primary sm" type="button" id="nNew">${icon("plus")}Lập NCR</button>` : ""}</div><div id="ntb">${issuesTable(ncr)}</div></div>
    <div class="panel"><div class="panel-head"><div><h2>Kế hoạch kiểm tra, thử nghiệm (ITP) hoàn thiện nội thất</h2><p class="small muted" style="margin:4px 0 0">${itp.filter(c => c.done).length}/${itp.length} mục đã kiểm tra đạt.</p></div>${P.can.checklist ? `<button class="btn sm" type="button" id="tAdd">${icon("plus")}Thêm mục</button>` : ""}</div>
      ${grps.map(g => `<h4 style="margin:14px 0 6px">${esc(g)}</h4>${checklistHtml(itp.filter(c => (c.grp || "Khác") === g), P)}`).join("") || '<p class="muted small">Chưa có mục ITP.</p>'}</div>
    <div class="panel"><div class="panel-head"><div><h2>Biên bản nghiệm thu</h2><p class="small muted" style="margin:4px 0 0">Tệp biên bản đã ký lưu ở thư mục 12 QA/QC & Nghiệm thu rồi gắn vào biên bản.</p></div>${P.can.acceptance ? `<button class="btn primary sm" type="button" id="aNew">${icon("plus")}Lập biên bản</button>` : ""}</div>
      ${acc.length ? `<div class="tbl-wrap"><table><thead><tr><th>Ngày</th><th>Hạng mục</th><th>Vị trí</th><th>Giai đoạn</th><th>Kết quả</th><th>Thành phần</th><th>Tệp</th><th></th></tr></thead><tbody>
        ${acc.map(a => `<tr><td class="small">${fmtDate(a.date)}</td><td><b>${esc(a.item)}</b>${a.note ? `<div class="sub">${esc(a.note)}</div>` : ""}</td><td class="small">${esc(a.location || "")}</td><td class="small">${esc(a.phase || "")}</td><td>${resChip(a.result)}</td><td class="small">${esc(a.participants || "")}</td>
          <td class="small">${a.file_id ? `<a href="/api/files/${a.file_id}/download">${icon("file")}${esc(a.file_name || "tệp")}</a>` : "—"}</td><td>${P.can.acceptance ? `<button class="btn xs ghost" type="button" data-acc="${a.id}">${icon("edit")}</button>` : ""}</td></tr>`).join("")}</tbody></table></div>` : '<p class="muted small" style="margin:0">Chưa có biên bản nghiệm thu.</p>'}</div>`;
  $$("[data-issue]", box).forEach(tr => tr.onclick = () => issueView(+tr.dataset.issue, P, reload).catch(fail));
  bindChecklist(box, itp, P, reload);
  if ($("#nNew", box)) $("#nNew", box).onclick = () => issueModal(P, null, { type: "ncr", severity: "high" }, reload);
  if ($("#tAdd", box)) $("#tAdd", box).onclick = () => addItemModal(P, "itp", "P3", reload, grps[0]);
  if ($("#aNew", box)) $("#aNew", box).onclick = () => acceptanceModal(P, null, reload);
  $$("[data-acc]", box).forEach(b => b.onclick = () => acceptanceModal(P, acc.find(a => a.id === +b.dataset.acc), reload));
}
async function acceptanceModal(P, a, reload) {
  const files = await api.get(`/projects/${P.id}/files`);
  const r12 = P.folders.find(f => !f.parent_id && f.code === "12"), in12 = new Set(r12 ? subtree(P, r12.id) : []);
  const sorted = [...files.filter(f => in12.has(f.folder_id)), ...files.filter(f => !in12.has(f.folder_id))];
  const v = a || { phase: P.phase, date: new Date().toISOString().slice(0, 10), result: "pass" };
  const m = modal({ title: a ? "Sửa biên bản nghiệm thu" : "Lập biên bản nghiệm thu", wide: true, body: `<div class="form-grid">
    <label class="f full">Hạng mục nghiệm thu<input type="text" name="item" value="${esc(v.item || "")}" maxlength="300" placeholder="VD: Nghiệm thu trần thạch cao tầng 1"></label>
    <label class="f">Vị trí<input type="text" name="location" value="${esc(v.location || "")}" maxlength="200"></label>
    <label class="f">Ngày<input type="date" name="date" value="${esc(v.date || "")}"></label>
    <label class="f">Giai đoạn<select name="phase">${opts(S.meta.phases.map(p => [p.k, `${p.k} · ${p.name}`]), v.phase, "—")}</select></label>
    <label class="f">Kết quả<select name="result">${opts(Object.entries(S.meta.acceptResult), v.result)}</select></label>
    <label class="f full">Thành phần tham gia<textarea name="participants" maxlength="1000" placeholder="Chủ đầu tư, tư vấn giám sát, nhà thầu…">${esc(v.participants || "")}</textarea></label>
    <label class="f full">Ghi chú, tồn tại cần khắc phục<textarea name="note" maxlength="2000">${esc(v.note || "")}</textarea></label>
    <label class="f full">Tệp biên bản (ưu tiên thư mục 12)<select name="file_id">${opts(sorted.map(f => [f.id, `${rootCode(P, f.folder_id)} · ${f.name}`]), v.file_id, "— Chưa gắn tệp —")}</select></label></div>`,
    foot: `${a ? `<button class="btn danger sm" type="button" data-del>${icon("trash")}Xóa</button><span style="flex:1"></span>` : ""}<button class="btn ghost" type="button" data-x>Hủy</button><button class="btn primary" type="button" data-ok>Lưu</button>` });
  m.$("[data-x]").onclick = m.close;
  m.$("[data-ok]").onclick = async e => {
    const b = formData(m.el); b.file_id = b.file_id ? +b.file_id : 0;
    busy(e.target, true);
    try { if (a) await api.patch(`/acceptances/${a.id}`, b); else await api.post(`/projects/${P.id}/acceptances`, b); m.close(); toast("Đã lưu biên bản"); reload(); } catch (err) { fail(err); busy(e.target, false); }
  };
  if (m.$("[data-del]")) m.$("[data-del]").onclick = async () => { if (!await confirmBox("Xóa biên bản này?", { danger: true, ok: "Xóa" })) return; try { await api.del(`/acceptances/${a.id}`); m.close(); reload(); } catch (err) { fail(err); } };
}

/* ---------- Bàn giao ---------- */
async function handoverTab(box, P, sub, q, reload) {
  const r13 = P.folders.find(f => !f.parent_id && f.code === "13");
  const [items, gate, files] = await Promise.all([api.get(`/projects/${P.id}/checklists?kind=handover`), api.get(`/projects/${P.id}/checklists?kind=gate&phase=P5`), r13 ? api.get(`/projects/${P.id}/files?folder_id=${r13.id}`) : []]);
  const grps = [...new Set(items.map(c => c.grp || "Khác"))], done = items.filter(c => c.done).length;
  box.innerHTML = `<div class="grid-2" style="margin-bottom:18px"><div class="card"><span class="eyebrow">Hồ sơ bàn giao</span><div class="stats" style="box-shadow:none;border:0;grid-template-columns:1fr 1fr"><div class="s" style="padding:6px 0"><div class="v">${done}/${items.length}</div><div class="k">mục đã đủ</div></div>
      <div class="s" style="padding:6px 0;border:0"><div class="v">${gate.filter(c => c.done).length}/${gate.length}</div><div class="k">điều kiện cổng P5</div></div></div><div class="progress"><i style="width:${items.length ? Math.round(done / items.length * 100) : 0}%"></i></div></div>
    <div class="card"><span class="eyebrow">Đưa công trình vào sử dụng</span><p class="small" style="margin:6px 0 0">Hồ sơ hoàn công, O&M, chứng chỉ vật tư lưu ở thư mục <b>13 Bàn giao & Vận hành</b>; văn bản nghiệm thu PCCC và biên bản nghiệm thu hoàn thành lưu ở thư mục <b>12</b>. Giai đoạn Bảo hành (P6) theo dõi yêu cầu bảo hành tại sổ vấn đề.</p></div></div>
    <div class="panel"><div class="panel-head"><h2>Danh mục hồ sơ, công việc bàn giao</h2>${P.can.checklist ? `<button class="btn sm" type="button" id="hAdd">${icon("plus")}Thêm mục</button>` : ""}</div>
      ${grps.map(g => `<h4 style="margin:14px 0 6px">${esc(g)}</h4>${checklistHtml(items.filter(c => (c.grp || "Khác") === g), P)}`).join("") || '<p class="muted small">Chưa có mục bàn giao.</p>'}</div>
    <div class="panel"><div class="panel-head"><h2>Cổng P5 · Bàn giao, đưa vào sử dụng</h2></div>${checklistHtml(gate, P)}</div>
    ${r13 ? `<div class="panel"><div class="panel-head"><h2>Tệp trong thư mục 13</h2>${r13.canUpload ? `<button class="btn primary sm" type="button" id="hUp">${icon("upload")}Tải tệp lên</button>` : ""}</div>
      <div class="tbl-wrap"><table>${FILE_HEAD}<tbody>${fileRows(files, P)}</tbody></table></div></div>` : ""}`;
  bindChecklist(box, [...items, ...gate], P, reload);
  bindFileRows(box, files, P, reload);
  if ($("#hAdd", box)) $("#hAdd", box).onclick = () => addItemModal(P, "handover", "P5", reload, grps[0]);
  if ($("#hUp", box)) $("#hUp", box).onclick = () => quickUpload(P, r13, reload);
}

/* ---------- Thành viên ---------- */
async function membersTab(box, P, sub, q, reload) {
  const M = S.meta;
  box.innerHTML = `<div class="panel"><div class="panel-head"><div><h2>Thành viên dự án</h2><p class="small muted" style="margin:4px 0 0">Vai trò trong dự án quyết định quyền: Chủ trì bộ môn chỉ tải lên thư mục của bộ môn mình và thư mục 09, 13; Chủ đầu tư chỉ xem tệp Phát hành.</p></div>
    ${P.can.members ? `<button class="btn primary sm" type="button" id="mAdd">${icon("plus")}Thêm thành viên</button>` : ""}</div>
    <div class="tbl-wrap"><table><thead><tr><th>Họ tên</th><th>Vai trò trong dự án</th><th>Bộ môn</th><th>Đơn vị</th><th>Liên hệ</th><th></th></tr></thead><tbody>
    ${P.members.map(m => `<tr><td><b>${esc(m.name)}</b>${m.global_role === "admin" ? ' <span class="chip">Quản trị</span>' : ""}</td><td>${esc(M.roles[m.project_role] || m.project_role)}</td><td class="small">${esc(m.discipline ? `${m.discipline} · ${discName(m.discipline)}` : "—")}</td>
      <td class="small">${esc(m.org || "")}</td><td class="small">${m.email ? `<a href="mailto:${esc(m.email)}">${esc(m.email)}</a>` : ""}${m.phone ? `<div>${esc(m.phone)}</div>` : ""}</td>
      <td>${P.can.members ? `<div class="btns" style="gap:4px;flex-wrap:nowrap"><button class="btn xs ghost" type="button" data-me="${m.user_id}" title="Sửa">${icon("edit")}</button><button class="btn xs ghost" type="button" data-mr="${m.user_id}" title="Rút khỏi dự án">${icon("trash")}</button></div>` : ""}</td></tr>`).join("")}</tbody></table></div></div>
    <div class="panel"><h3>Quyền theo vai trò</h3><div class="tbl-wrap"><table><thead><tr><th>Vai trò</th><th>Quyền chính</th></tr></thead><tbody>
      <tr><td>Quản trị, Giám đốc</td><td class="small">Toàn quyền mọi dự án, quản lý người dùng, cài đặt, sao lưu.</td></tr>
      <tr><td>Quản lý dự án</td><td class="small">Sửa dự án, thêm thành viên, chuyển giai đoạn, phát hành tệp, toàn quyền hồ sơ, vấn đề, checklist.</td></tr>
      <tr><td>Chủ trì bộ môn</td><td class="small">Tải lên thư mục bộ môn mình, 09 Phối hợp, 13 Bàn giao; tạo vấn đề; cập nhật vấn đề được giao.</td></tr>
      <tr><td>Giám sát, QA/QC</td><td class="small">Xem mọi hồ sơ; tải lên thư mục 09, 12, 13; lập NCR, biên bản nghiệm thu; xác nhận checklist.</td></tr>
      <tr><td>Chủ đầu tư</td><td class="small">Chỉ xem tệp Phát hành, tiến độ, nghiệm thu, bàn giao; xem và trao đổi RFI, thay đổi.</td></tr></tbody></table></div></div>`;
  const edit = async (cur) => {
    let dir = [];
    if (!cur) { try { dir = await api.get("/users/directory"); } catch (err) { fail(err); return; } dir = dir.filter(u => !P.members.some(m => m.user_id === u.id)); }
    const m = modal({ title: cur ? `Phân công: ${cur.name}` : "Thêm thành viên", body: `<div class="form-grid">
      ${cur ? "" : `<label class="f full">Người dùng<select name="user_id">${opts(dir.map(u => [u.id, `${u.name} · ${u.email}${u.org ? " · " + u.org : ""}`]), "", "— Chọn —")}</select><span class="small muted">Chưa có tài khoản? Quản trị tạo tại trang Quản trị.</span></label>`}
      <label class="f">Vai trò trong dự án<select name="project_role">${opts(M.projectRoles.map(r => [r, M.roles[r]]), cur ? cur.project_role : "lead")}</select></label>
      <label class="f">Bộ môn<select name="discipline">${opts(M.disciplines, cur ? cur.discipline : "", "—")}</select></label></div>`,
      foot: `<button class="btn primary" type="button" data-ok>Lưu</button>` });
    if (!cur) m.$("[name=user_id]").onchange = e => { const u = dir.find(x => x.id === +e.target.value); if (u) { if (u.discipline) m.$("[name=discipline]").value = u.discipline; if (M.projectRoles.includes(u.role)) m.$("[name=project_role]").value = u.role; } };
    m.$("[data-ok]").onclick = async () => {
      const b = formData(m.el); b.user_id = cur ? cur.user_id : +b.user_id;
      if (!b.user_id) { toast("Chọn người dùng", true); return; }
      try { await api.post(`/projects/${P.id}/members`, b); m.close(); toast("Đã lưu phân công"); reload(); } catch (err) { fail(err); }
    };
  };
  if ($("#mAdd", box)) $("#mAdd", box).onclick = () => edit(null);
  $$("[data-me]", box).forEach(b => b.onclick = () => edit(P.members.find(x => x.user_id === +b.dataset.me)));
  $$("[data-mr]", box).forEach(b => b.onclick = async () => {
    const mm = P.members.find(x => x.user_id === +b.dataset.mr);
    if (!await confirmBox(`Rút ${mm.name} khỏi dự án?`, { danger: true, ok: "Rút khỏi dự án" })) return;
    try { await api.del(`/projects/${P.id}/members/${mm.user_id}`); reload(); } catch (err) { fail(err); }
  });
}

/* ---------- Nhật ký ---------- */
async function logTab(box, P) {
  if (!P.can.audit) { box.innerHTML = '<div class="empty">Nhật ký hoạt động chỉ Quản lý dự án và Quản trị xem được. Xem nhật ký chuyển giai đoạn tại thẻ Giai đoạn & cổng.</div>'; return; }
  const rows = await api.get(`/projects/${P.id}/audit`);
  box.innerHTML = `<div class="panel"><div class="panel-head"><h2>Nhật ký hoạt động</h2><span class="small muted">${rows.length} mục gần nhất</span></div>
    <div class="tbl-wrap"><table><thead><tr><th>Thời điểm</th><th>Người thực hiện</th><th>Thao tác</th><th>Đối tượng</th><th>Chi tiết</th></tr></thead><tbody>
    ${rows.map(a => `<tr><td class="small">${fmtDT(a.at)}</td><td class="small">${esc(a.user_name || "")}</td><td class="small">${esc(actionLabel(a.action))}</td><td><b>${esc(a.target || "")}</b></td><td class="small">${esc(a.detail || "")}</td></tr>`).join("")}</tbody></table></div></div>`;
}

/* ---------- Trang công cụ theo giai đoạn (chọn dự án) ---------- */
const TOOLS = {
  "giai-doan": ["Giai đoạn & cổng kiểm soát", "Chuẩn bị → Thiết kế → Thi công → Hoàn thiện nội thất → Nghiệm thu → Bàn giao, đưa vào sử dụng → Bảo hành. Mỗi cổng có checklist bắt buộc; chỉ Quản lý dự án được chuyển giai đoạn, bỏ qua cổng phải ghi lý do.", phaseTab],
  qaqc: ["QA/QC & Nghiệm thu", "Phiếu không phù hợp (NCR), kế hoạch kiểm tra, thử nghiệm (ITP), biên bản nghiệm thu kèm tệp.", qaqcTab],
  "ban-giao": ["Bàn giao & Vận hành", "Hồ sơ hoàn công, tài liệu vận hành, bảo trì (O&M), nghiệm thu PCCC, đào tạo vận hành, bảo hành.", handoverTab]
};
export async function phaseToolPage(el, k, q) {
  const [title, desc, fn] = TOOLS[k];
  const list = await projectsList(true);
  let pid = parseInt(q.p, 10) || lastPid();
  if (!list.some(p => p.id === pid)) pid = list[0] && list[0].id;
  el.innerHTML = `<section class="page-hero"><div class="wrap"><div class="crumbs"><a href="#/">Trang chủ</a> / ${esc(title)}</div><span class="eyebrow">Giai đoạn</span><h1>${esc(title)}</h1><p>${esc(desc)}</p></div></section>
    <div class="wrap view-body">${k === "giai-doan" && list.length ? `<div class="panel"><div class="panel-head"><h3>Tổng quan các dự án</h3></div><div class="tbl-wrap"><table><thead><tr><th>Dự án</th>${S.meta.phases.map(x => `<th title="${esc(x.name)}">${x.k}</th>`).join("")}<th>Cổng hiện tại</th></tr></thead><tbody>
      ${list.map(p => { const i = S.meta.phases.findIndex(x => x.k === p.phase); return `<tr><td><a href="#/giai-doan?p=${p.id}"><b>${esc(p.code)}</b></a><div class="sub">${esc(p.name)}</div></td>${S.meta.phases.map((x, j) => `<td style="text-align:center">${j < i ? `<span style="color:var(--accent)">${icon("check")}</span>` : j === i ? '<span class="chip green">●</span>' : '<span class="muted">·</span>'}</td>`).join("")}<td class="small">${p.stats.gateDone}/${p.stats.gateTotal}</td></tr>`; }).join("")}</tbody></table></div></div>` : ""}
    ${list.length ? `<div class="sel-proj"><label class="small"><b>Dự án</b></label><select id="tp">${opts(list.map(p => [p.id, `${p.code} · ${p.name}`]), pid)}</select><a class="btn sm ghost" id="tpo" href="#/du-an/${pid}">${icon("external")}Mở dự án</a></div><div id="tb"></div>` : '<div class="empty">Chưa có dự án.</div>'}</div>`;
  if (!list.length) return;
  const sel = $("#tp", el);
  const load = async () => {
    const P = await api.get(`/projects/${sel.value}`);
    lastPid(P.id);
    $("#tpo", el).href = `#/du-an/${P.id}`;
    const tb = $("#tb", el);
    tb.innerHTML = `<div style="margin-bottom:16px">${stepper(P)}</div><div id="tbb"></div>`;
    await fn($("#tbb", tb), P, [], {}, () => load().catch(fail));
  };
  sel.onchange = () => { history.replaceState(null, "", `#/${k}?p=${sel.value}`); load().catch(fail); };
  await load();
}
