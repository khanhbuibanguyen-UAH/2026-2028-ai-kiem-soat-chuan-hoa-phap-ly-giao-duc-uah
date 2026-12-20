/* Vấn đề liên ngành: xung đột, RFI, NCR, thay đổi. Hộp thoại tạo, sửa, xem; bảng; bản đồ nhiệt cặp bộ môn */
import { S, $, $$, esc, icon, api, toast, fail, modal, confirmBox, formData, busy, fmtDate, fmtDT, daysTo, vnd, opts, sevChip, statusChip, typeChip, discName } from "./core.js";
import { TV_ERR, errById } from "./trace.js";

const fileLabel = (f, folders) => { const d = folders.find(x => x.id === f.folder_id); return `${d ? (d.code || d.name) + " · " : ""}${f.name}${f.revision ? " (" + f.revision + ")" : ""}`; };

/* P: chi tiết dự án (GET /projects/:id); issue: vấn đề cần sửa (đầy đủ) hoặc null; preset: giá trị mặc định khi tạo */
export async function issueModal(P, issue, preset = {}, onSaved) {
  const M = S.meta, edit = !!issue, v = { type: "clash", severity: "medium", phase: P.phase, ...preset, ...(issue || {}) };
  let files = [];
  try { files = await api.get(`/projects/${P.id}/files`); } catch { /* chủ đầu tư có thể không thấy */ }
  const chosen = new Set((v.file_ids || []).map(Number));
  const members = P.members.map(m => [m.user_id, `${m.name} (${M.roles[m.project_role] || m.project_role}${m.discipline ? ", " + m.discipline : ""})`]);
  const m = modal({ title: edit ? `Sửa ${issue.code}` : "Tạo vấn đề mới", wide: true, body: `<div class="form-grid">
    <label class="f">Loại<select name="type" ${edit ? "disabled" : ""}>${opts(Object.entries(M.issueTypes).map(([k, x]) => [k, x[1]]), v.type)}</select></label>
    <label class="f">Mức độ<select name="severity">${opts(Object.entries(M.severity), v.severity)}</select></label>
    <label class="f full">Tiêu đề<input type="text" name="title" value="${esc(v.title || "")}" maxlength="300" required placeholder="VD: Ống gió tầng 2 va chạm trần thạch cao sảnh"></label>
    <label class="f">Loại lỗi liên ngành (E1–E11)<select name="err">${opts(TV_ERR.map(e => [e.id, `${e.id}. ${e.ten.slice(0, 70)}${e.ten.length > 70 ? "…" : ""}`]), v.err, "— Không gắn mã lỗi —")}</select></label>
    <label class="f">Giai đoạn<select name="phase">${opts(M.phases.map(p => [p.k, `${p.k} · ${p.name}`]), v.phase, "—")}</select></label>
    <label class="f">Bộ môn A<select name="disc_a">${opts(M.disciplines, v.disc_a, "—")}</select></label>
    <label class="f">Bộ môn B<select name="disc_b">${opts(M.disciplines, v.disc_b, "—")}</select></label>
    <label class="f">Vị trí<input type="text" name="location" value="${esc(v.location || "")}" maxlength="300" placeholder="VD: Sảnh tầng 1, trục B-C/2-3"></label>
    <label class="f">Người xử lý<select name="assignee_id">${opts(members, v.assignee_id, "— Chưa giao —")}</select></label>
    <label class="f">Hạn xử lý<input type="date" name="due_date" value="${esc(v.due_date || "")}"></label>
    <label class="f">Điều khoản FIDIC liên quan<input type="text" name="fidic" value="${esc(v.fidic || "")}" maxlength="300"></label>
    <label class="f full">Mô tả<textarea name="description" maxlength="8000">${esc(v.description || "")}</textarea></label>
    <label class="f">Ảnh hưởng BOQ ước tính (đ)<input type="number" name="boq_vnd" min="0" step="1000" value="${Number(v.boq_vnd) || 0}"></label>
    <label class="f">Số ngày chậm ước tính<input type="number" name="delay_days" min="0" step="1" value="${Number(v.delay_days) || 0}"></label>
    ${edit ? `<label class="f">Trạng thái<select name="status">${opts(Object.entries(M.issueStatus), v.status)}</select></label><label class="f full">Kết quả xử lý<textarea name="resolution" maxlength="8000">${esc(v.resolution || "")}</textarea></label>` : ""}
    <div class="f full"><span>Tệp liên quan (${chosen.size} đã chọn)</span><input type="search" placeholder="Lọc theo tên tệp" data-ff>
      <select multiple size="6" data-files>${files.map(f => `<option value="${f.id}"${chosen.has(f.id) ? " selected" : ""}>${esc(fileLabel(f, P.folders))}</option>`).join("")}</select>
      <span class="small muted">Giữ Ctrl (Cmd trên Mac) để chọn nhiều tệp.</span></div>
    <div class="full small muted" data-errhint></div></div>`,
    foot: `<button class="btn ghost" type="button" data-x>Hủy</button><button class="btn primary" type="button" data-ok>${edit ? "Lưu" : "Tạo vấn đề"}</button>` });
  const hint = () => {
    const e = errById(m.$("[name=err]").value);
    m.$("[data-errhint]").innerHTML = e ? `<b>${e.id}</b> · cặp bộ môn thường gặp: ${e.cap.map(c => c.join(" × ")).join("; ")}. <b>Kiểm soát:</b> ${esc(e.ks)}` : "";
  };
  m.$("[name=err]").onchange = () => {
    const e = errById(m.$("[name=err]").value);
    if (e) {
      if (!m.$("[name=fidic]").value) m.$("[name=fidic]").value = e.fidic.slice(0, 300);
      if (!m.$("[name=disc_a]").value && !m.$("[name=disc_b]").value) { m.$("[name=disc_a]").value = e.cap[0][0]; m.$("[name=disc_b]").value = e.cap[0][1]; }
    }
    hint();
  };
  hint();
  m.$("[data-ff]").oninput = e => { const t = e.target.value.toLowerCase(); $$("option", m.$("[data-files]")).forEach(o => { o.hidden = t && !o.textContent.toLowerCase().includes(t) && !o.selected; }); };
  m.$("[data-x]").onclick = m.close;
  m.$("[data-ok]").onclick = async e => {
    const b = formData(m.el);
    b.file_ids = [...m.$("[data-files]").selectedOptions].map(o => +o.value);
    b.assignee_id = b.assignee_id ? +b.assignee_id : null;
    if (!b.title.trim()) { toast("Nhập tiêu đề", true); return; }
    busy(e.target, true);
    try {
      let id = issue && issue.id;
      if (edit) { delete b.type; await api.patch(`/issues/${issue.id}`, b); toast("Đã lưu " + issue.code); }
      else { const r = await api.post(`/projects/${P.id}/issues`, b); id = r.id; toast("Đã tạo " + r.code); }
      m.close();
      if (onSaved) onSaved(id);
    } catch (err) { fail(err); busy(e.target, false); }
  };
}

/* Xem chi tiết, bình luận, đổi trạng thái */
export async function issueView(id, P, onChange) {
  const i = await api.get(`/issues/${id}`);
  const M = S.meta, e = errById(i.err);
  const n = daysTo(i.due_date);
  const m = modal({ title: `${i.code} · ${M.issueTypes[i.type][1]}`, wide: true, body: `
    <div class="btns" style="margin-bottom:12px">${typeChip(i.type)}${sevChip(i.severity)}${statusChip(i.status)}${i.err ? `<span class="chip gold" title="${esc(e ? e.ten : "")}">${esc(i.err)}</span>` : ""}${i.disc_a ? `<span class="chip info">${esc(i.disc_a)} × ${esc(i.disc_b)}</span>` : ""}</div>
    <h3 style="font-size:1.2rem">${esc(i.title)}</h3>
    <dl class="kv" style="margin:12px 0 16px">
      <dt>Dự án</dt><dd>${esc(i.project_code)} · ${esc(i.project_name)}</dd>
      ${i.location ? `<dt>Vị trí</dt><dd>${esc(i.location)}</dd>` : ""}
      <dt>Giai đoạn</dt><dd>${esc(i.phase || "—")}</dd>
      <dt>Người xử lý</dt><dd>${esc(i.assignee_name || "Chưa giao")}</dd>
      <dt>Hạn xử lý</dt><dd>${i.due_date ? `${fmtDate(i.due_date)} ${i.status !== "closed" && n != null ? `<span class="chip ${n < 0 ? "crit" : n <= 3 ? "warn" : ""}">${n < 0 ? `quá ${-n} ngày` : n === 0 ? "hôm nay" : `còn ${n} ngày`}</span>` : ""}` : "—"}</dd>
      ${Number(i.boq_vnd) ? `<dt>Ảnh hưởng BOQ</dt><dd>${vnd(i.boq_vnd)}</dd>` : ""}${Number(i.delay_days) ? `<dt>Số ngày chậm</dt><dd>${i.delay_days} ngày</dd>` : ""}
      ${i.fidic ? `<dt>FIDIC</dt><dd>${esc(i.fidic)}</dd>` : ""}
      <dt>Người tạo</dt><dd>${esc(i.creator_name || "")} · ${fmtDT(i.created_at)}</dd>
      ${i.closed_at ? `<dt>Đóng lúc</dt><dd>${fmtDT(i.closed_at)}</dd>` : ""}
    </dl>
    ${i.description ? `<h4>Mô tả</h4><p style="white-space:pre-wrap">${esc(i.description)}</p>` : ""}
    ${i.resolution ? `<h4>Kết quả xử lý</h4><p style="white-space:pre-wrap">${esc(i.resolution)}</p>` : ""}
    ${i.files.length ? `<h4>Tệp liên quan</h4><ul class="notes">${i.files.map(f => `<li>${icon("file")}<a href="/api/files/${f.id}/download">${esc(f.name)}</a><span class="muted small">${esc(f.revision || "")} · ${esc(M.cdeStatus[f.cde_status])}</span></li>`).join("")}</ul>` : ""}
    ${e ? `<details class="fold" style="margin-top:14px"><summary>${esc(e.id)}. ${esc(e.ten)}<span class="hint">Hệ quả, BOQ, QA/QC</span></summary><dl class="tv-dl"><dt>Hệ quả khi thi công</dt><dd>${esc(e.hq)}</dd><dt>Ảnh hưởng BOQ</dt><dd>${esc(e.boq)}</dd><dt>QA</dt><dd>${esc(e.qa)}</dd><dt>QC</dt><dd>${esc(e.qc)}</dd><dt>Biện pháp kiểm soát</dt><dd>${esc(e.ks)}</dd></dl></details>` : ""}
    <h4 style="margin-top:18px">Trao đổi (${i.comments.length})</h4>
    ${i.comments.map(c => `<div class="comment"><div class="who">${esc(c.user_name || "")} · ${fmtDT(c.created_at)}</div><div style="white-space:pre-wrap">${esc(c.body)}</div></div>`).join("") || '<p class="muted small">Chưa có trao đổi.</p>'}
    <div style="display:grid;gap:8px;margin-top:8px"><textarea data-c placeholder="Nhập ý kiến, kết quả kiểm tra…" maxlength="4000"></textarea><div><button class="btn sm" type="button" data-cm>${icon("chat")}Gửi ý kiến</button></div></div>`,
    foot: `${i.can.delete ? `<button class="btn danger sm" type="button" data-del>${icon("trash")}Xóa</button>` : ""}<span style="flex:1"></span>
      ${i.can.update && i.status !== "closed" ? ["progress", "review"].filter(s => s !== i.status).map(s => `<button class="btn sm" type="button" data-st="${s}">${esc(M.issueStatus[s])}</button>`).join("") : ""}
      ${i.can.close ? (i.status === "closed" ? `<button class="btn sm" type="button" data-st="open">Mở lại</button>` : `<button class="btn sm primary" type="button" data-st="closed">${icon("check")}Đóng vấn đề</button>`) : ""}
      ${i.can.update && P ? `<button class="btn sm" type="button" data-ed>${icon("edit")}Sửa</button>` : ""}` });
  const done = () => { m.close(); if (onChange) onChange(); };
  m.$("[data-cm]").onclick = async ev => {
    const body = m.$("[data-c]").value.trim(); if (!body) return;
    busy(ev.target, true);
    try { await api.post(`/issues/${i.id}/comments`, { body }); m.close(); issueView(id, P, onChange); }
    catch (err) { fail(err); busy(ev.target, false); }
  };
  m.$$("[data-st]").forEach(b => b.onclick = async () => {
    try { await api.patch(`/issues/${i.id}`, { status: b.dataset.st }); toast(`${i.code}: ${M.issueStatus[b.dataset.st]}`); done(); } catch (err) { fail(err); }
  });
  if (m.$("[data-ed]")) m.$("[data-ed]").onclick = () => { m.close(); issueModal(P, i, {}, () => { if (onChange) onChange(); }); };
  if (m.$("[data-del]")) m.$("[data-del]").onclick = async () => {
    if (!await confirmBox(`Xóa vấn đề ${i.code}? Không khôi phục được.`, { danger: true, ok: "Xóa" })) return;
    try { await api.del(`/issues/${i.id}`); toast("Đã xóa " + i.code); done(); } catch (err) { fail(err); }
  };
}

export function issuesTable(list, { project = false } = {}) {
  if (!list.length) return '<div class="empty">Không có vấn đề theo bộ lọc.</div>';
  return `<div class="tbl-wrap"><table><thead><tr><th>Mã</th>${project ? "<th>Dự án</th>" : ""}<th>Nội dung</th><th>Lỗi</th><th>Mức độ</th><th>Người xử lý</th><th>Hạn</th><th>Trạng thái</th></tr></thead><tbody>
    ${list.map(i => { const n = daysTo(i.due_date); return `<tr class="${i.status === "closed" ? "closed" : ""}" data-issue="${i.id}" data-pid="${i.project_id}" style="cursor:pointer">
      <td><b class="mono">${esc(i.code)}</b><div class="sub">${esc(S.meta.issueTypes[i.type][1])}</div></td>${project ? `<td class="small">${esc(i.project_code)}</td>` : ""}
      <td>${esc(i.title)}<div class="sub">${[i.disc_a && `${discName(i.disc_a)} × ${discName(i.disc_b)}`, i.location].filter(Boolean).map(esc).join(" · ")}</div></td>
      <td>${i.err ? `<span class="chip gold">${esc(i.err)}</span>` : ""}</td><td>${sevChip(i.severity)}</td><td class="small">${esc(i.assignee_name || "—")}</td>
      <td class="small">${i.due_date ? `${fmtDate(i.due_date)}${i.status !== "closed" && n != null && n < 0 ? `<div><span class="chip crit">quá ${-n} ngày</span></div>` : ""}` : "—"}</td><td>${statusChip(i.status)}</td></tr>`; }).join("")}</tbody></table></div>`;
}
export function filterBar(q = {}) {
  const M = S.meta;
  return `<div class="btns" style="margin-bottom:12px" data-filters>
    <select data-k="type" aria-label="Loại">${opts(Object.entries(M.issueTypes).map(([k, x]) => [k, x[1]]), q.type, "Mọi loại")}</select>
    <select data-k="status" aria-label="Trạng thái">${opts([["openall", "Chưa đóng"], ...Object.entries(M.issueStatus)], q.status ?? "openall", "Mọi trạng thái")}</select>
    <select data-k="severity" aria-label="Mức độ">${opts(Object.entries(M.severity), q.severity, "Mọi mức độ")}</select>
    <select data-k="disc" aria-label="Bộ môn">${opts(M.disciplines, q.disc, "Mọi bộ môn")}</select>
    <select data-k="err" aria-label="Mã lỗi">${opts(TV_ERR.map(e => [e.id, e.id]), q.err, "Mọi mã lỗi")}</select>
    <input type="search" data-k="text" placeholder="Tìm mã, tiêu đề, vị trí" value="${esc(q.text || "")}" style="max-width:260px"></div>`;
}
export function readFilters(root) { const o = {}; $$("[data-k]", root).forEach(el => { if (el.value) o[el.dataset.k] = el.value; }); return o; }
export function applyText(list, t) { if (!t) return list; const s = t.toLowerCase(); return list.filter(i => [i.code, i.title, i.location, i.description].some(x => String(x || "").toLowerCase().includes(s))); }
export const issueQuery = f => { const p = new URLSearchParams(); ["type", "status", "severity", "disc", "err"].forEach(k => { if (f[k]) p.set(k, f[k]); }); return p.toString(); };

/* Bản đồ nhiệt: số vấn đề đang mở theo cặp bộ môn */
export function heatmap(pairs) {
  const D = S.meta.matrixDisc, cnt = {};
  pairs.forEach(p => { const k = [p.disc_a, p.disc_b].sort().join("|"); cnt[k] = (cnt[k] || 0) + (p.n || 1); });
  const max = Math.max(1, ...Object.values(cnt));
  return `<div class="tbl-wrap"><table class="mx"><thead><tr><th></th>${D.map(d => `<th title="${esc(discName(d))}">${d}</th>`).join("")}</tr></thead><tbody>
    ${D.map(a => `<tr><th title="${esc(discName(a))}">${a} <span class="small muted" style="text-transform:none;font-weight:500">${esc(discName(a))}</span></th>${D.map(b => {
      if (a === b) return '<td class="muted">—</td>';
      const n = cnt[[a, b].sort().join("|")] || 0, ids = TV_ERR.filter(e => e.cap.some(c => c.includes(a) && c.includes(b))).map(e => e.id);
      const bg = n ? `rgba(198,40,40,${(0.15 + 0.7 * n / max).toFixed(2)})` : ids.length ? "var(--tint)" : "";
      return `<td title="${esc(discName(a))} × ${esc(discName(b))}: ${n} vấn đề đang mở${ids.length ? "; lỗi thường gặp " + ids.join(", ") : ""}" style="${bg ? `background:${bg};` : ""}${n / max > 0.5 ? "color:#fff;" : ""}"><span class="heat">${n || (ids.length ? `<span class="small muted" style="font-weight:600">${ids[0]}${ids.length > 1 ? ` +${ids.length - 1}` : ""}</span>` : "")}</span></td>`;
    }).join("")}</tr>`).join("")}</tbody></table></div>
    <div class="legend" style="margin-top:8px"><span><span class="heat" style="background:rgba(198,40,40,.5);color:#fff">n</span> số vấn đề đang mở</span><span><span class="heat" style="background:var(--tint)">E1</span> cặp bộ môn có lỗi thường gặp (chưa có vấn đề)</span></div>`;
}
