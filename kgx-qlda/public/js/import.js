/* Nhập hồ sơ: kéo thả tệp, thư mục, .zip → đọc trên trình duyệt → tự xếp vào 14 thư mục → kiểm tra trùng → tải lên */
import { S, $, $$, esc, icon, api, upload, toast, fail, modal, fmtSize, extOf, baseName, tick, opts, lastPid, projectsList, canCreateProject, download, KIND_ICON } from "./core.js";
import { analyzeBlob, expandZips, readDrop, fromInput, isJunk, sha256, guessFolder, guessRevision, metaLine, kindOf } from "./analyze.js";

/* Danh sách thư mục đích (gốc và con) cho ô chọn */
export function folderOptions(P, sel, onlyUpload = true) {
  const roots = P.folders.filter(f => !f.parent_id);
  const out = [];
  const walk = (f, depth) => {
    const dis = onlyUpload && !f.canUpload;
    out.push(`<option value="${f.id}"${String(f.id) === String(sel ?? "") ? " selected" : ""}${dis ? " disabled" : ""}>${"\u00a0\u00a0".repeat(depth * 2)}${esc((f.code ? f.code + " " : "") + f.name)}${dis ? " (không có quyền)" : ""}</option>`);
    P.folders.filter(c => c.parent_id === f.id).forEach(c => walk(c, depth + 1));
  };
  roots.forEach(f => walk(f, 0));
  return out.join("");
}

/* Hàng đợi tải lên, 2 luồng song song */
export async function uploadQueue(pid, items, onRow) {
  let i = 0;
  const worker = async () => {
    while (i < items.length) {
      const it = items[i++];
      const form = new FormData();
      form.append("meta", JSON.stringify({ name: it.name, rel_path: it.rel_path || "", revision: it.revision || "", note: it.note || "", client_sha: it.sha || "", meta: it.meta || {} }));
      form.append("file", it.blob, it.name);
      try {
        onRow(it, "start");
        const r = await upload(`/projects/${pid}/folders/${it.folder_id}/upload`, form, (l, t) => onRow(it, "progress", t ? l / t : 0));
        it.result = r; onRow(it, "done", r);
      } catch (err) { it.error = err.message; onRow(it, "error", err); }
    }
  };
  await Promise.all([worker(), worker()]);
}

/* Đọc danh sách {path, blob} → bản ghi xem lại */
export async function analyzeEntries(list, P, defCode, onStep) {
  const recs = [];
  const byCode = new Map(P.folders.filter(f => !f.parent_id).map(f => [f.code, f]));
  let n = 0;
  for (const e of list) {
    if (isJunk(e.path)) continue;
    n++; if (onStep) onStep(n, list.length, e.path);
    const a = await analyzeBlob(e.path, e.blob);
    const sha = await sha256(e.blob);
    const code = guessFolder(e.path) || defCode || "";
    const f = byCode.get(code);
    recs.push({ key: recs.length, path: e.path, name: baseName(e.path), rel_path: e.path, blob: e.blob, size: e.blob.size, ext: a.ext, kind: a.kind, meta: a.meta, thumb: a.thumb, sha,
      folder_id: f ? f.id : "", auto: !!guessFolder(e.path), revision: guessRevision(e.path), include: true, dup: null, zipError: !!e.zipError });
    await tick();
  }
  return recs;
}

/* Cây thư mục mẫu .zip để đội ngũ sắp xếp hồ sơ trước khi nhập */
export async function templateZip() {
  if (!window.JSZip) { toast("Chưa tải được thư viện nén", true); return; }
  const z = new window.JSZip(), M = S.meta;
  const up = u => u === "*" ? "mọi chủ trì bộ môn và giám sát" : u === "PM" ? "Quản lý dự án" : u === "QAQC" ? "Giám sát QA/QC" : "chủ trì bộ môn " + u;
  M.folders.forEach(f => z.file(`${f.code} ${f.name.replace(/[\\/:*?"<>|]/g, "-")}/_HUONG_DAN.txt`,
    `Thư mục ${f.code} ${f.name}\r\nNgười được tải lên: ${up(f.up)} (Quản lý dự án luôn được tải lên).\r\nTừ khóa để hệ thống tự xếp tệp vào thư mục này: ${f.kw.join(", ")}${f.ext.length ? "\r\nĐuôi tệp gợi ý: " + f.ext.map(e => "." + e).join(" ") : ""}\r\nĐặt tên tệp: <Mã dự án>_<Bộ môn>_<Nội dung>_<Mã sửa đổi>, ví dụ KGX-26-001_KT_MB-tang-1_RevB.dwg\r\nTệp _HUONG_DAN.txt được bỏ qua khi nhập.\r\n`));
  download("mau-thu-muc-ho-so-KGX.zip", await z.generateAsync({ type: "blob" }));
}

export async function importPage(el, q) {
  const projects = await projectsList(true);
  const writable = projects.filter(p => p.status !== "done");
  let pid = parseInt(q.p, 10) || lastPid();
  if (!projects.some(p => p.id === pid)) pid = (writable[0] || projects[0] || {}).id;
  const defCode = /^\d{2}$/.test(q.folder || "") ? q.folder : "";
  el.innerHTML = `<section class="page-hero"><div class="wrap"><div class="crumbs"><a href="#/">Trang chủ</a> / Nhập hồ sơ</div><span class="eyebrow">Nhập dữ liệu</span><h1>Nhập hồ sơ dự án</h1>
    <p>Kéo thả tệp, cả thư mục hoặc tệp .zip. Trình duyệt đọc thông tin bản vẽ (phiên bản, đơn vị, lớp, cao độ), PDF, Word, Excel, PowerPoint, ảnh, bản đồ; tự xếp tệp vào 14 thư mục để bạn xem lại trước khi tải lên.</p></div></section>
  <div class="wrap view-body">
    ${projects.length ? "" : `<div class="note warn">Chưa có dự án để nhập hồ sơ. ${canCreateProject() ? '<a href="#/du-an?new=1">Tạo dự án</a>.' : "Liên hệ Quản lý dự án để được thêm vào dự án."}</div>`}
    <div class="panel"><div class="panel-head"><h3>1. Chọn dự án</h3><button class="btn sm ghost" type="button" id="tpl">${icon("zip")}Tải cây thư mục mẫu (.zip)</button></div>
      <div class="sel-proj"><select id="pSel" aria-label="Dự án">${opts(projects.map(p => [p.id, `${p.code} · ${p.name}`]), pid)}</select><span class="small muted" id="pInfo"></span></div></div>
    <div class="panel"><div class="panel-head"><h3>2. Chọn tệp</h3>${defCode ? `<span class="chip green">Tệp không tự xếp được sẽ vào thư mục ${esc(defCode)} ${esc((S.meta.folders.find(f => f.code === defCode) || {}).name || "")}</span>` : ""}</div>
      <div class="drop" id="drop"><div>${icon("upload")}</div><div class="big">Kéo thả tệp, thư mục hoặc .zip vào đây</div>
        <p class="small muted" style="margin:6px 0 14px">AutoCAD · Revit · IFC · SketchUp · Word · Excel · PowerPoint · PDF · ảnh · bản đồ · .zip · mọi định dạng khác</p>
        <div class="btns" style="justify-content:center"><label class="btn primary">${icon("file")}Chọn tệp<input type="file" multiple id="inF" hidden></label><label class="btn">${icon("folder")}Chọn thư mục<input type="file" id="inD" webkitdirectory multiple hidden></label></div>
        <label class="check" style="justify-content:center;margin-top:12px"><input type="checkbox" id="unzip" checked><span>Giải nén tệp .zip và xếp từng tệp bên trong vào thư mục</span></label>
        <div class="fmt">${["dwg", "dxf", "rvt", "ifc", "skp", "pdf", "docx", "xlsx", "pptx", "jpg", "png", "kml", "kmz", "zip", "mpp", "mp4"].map(x => `<span class="chip">.${x}</span>`).join("")}</div></div>
      <p class="small muted" id="stat" style="margin:10px 0 0"></p></div>
    <div id="review"></div></div>`;
  let P = null, recs = [];
  const pSel = $("#pSel");
  const loadP = async () => {
    if (!pSel.value) return;
    P = await api.get(`/projects/${pSel.value}`);
    lastPid(P.id);
    const n = P.folders.filter(f => !f.parent_id && f.canUpload).length;
    $("#pInfo").innerHTML = `Vai trò: <b>${esc(S.meta.roles[P.myRole] || P.myRole)}</b>${P.myDisc ? ` · bộ môn ${esc(P.myDisc)}` : ""} · được tải lên ${n}/14 thư mục`;
    if (recs.length) { const byCode = new Map(P.folders.filter(f => !f.parent_id).map(f => [f.code, f])); recs.forEach(r => { const f = byCode.get(guessFolder(r.path) || defCode); r.folder_id = f ? f.id : ""; }); await dupCheck(); renderReview(); }
  };
  pSel.onchange = () => loadP().catch(fail);
  $("#tpl").onclick = templateZip;
  if (pSel.value) await loadP();

  const take = async list => {
    if (!P) { toast("Chọn dự án trước", true); return; }
    const stat = $("#stat");
    stat.textContent = `Đang đọc ${list.length} mục…`;
    if ($("#unzip").checked) list = await expandZips(list, p => { stat.textContent = "Đang giải nén " + p; });
    const add = await analyzeEntries(list, P, defCode, (i, n, p) => { stat.textContent = `Đang đọc ${i}/${n}: ${p}`; });
    add.forEach(r => { r.key = recs.length; recs.push(r); });
    stat.textContent = `Đã đọc ${recs.length} tệp (${fmtSize(recs.reduce((a, r) => a + r.size, 0))}).`;
    await dupCheck();
    renderReview();
  };
  const dupCheck = async () => {
    const shas = [...new Set(recs.map(r => r.sha).filter(Boolean))];
    let rows = [];
    if (shas.length) { try { rows = await api.post(`/projects/${P.id}/files/dupcheck`, { shas }); } catch { rows = []; } }
    const byS = new Map(rows.map(r => [r.sha256, r])), seen = new Map();
    recs.forEach(r => {
      r.dup = null;
      if (r.sha && byS.has(r.sha)) { const x = byS.get(r.sha); r.dup = `Đã có: ${x.folder} / ${x.name}`; }
      else if (r.sha && seen.has(r.sha)) r.dup = `Trùng với ${seen.get(r.sha)} trong lần nhập này`;
      if (r.sha && !seen.has(r.sha)) seen.set(r.sha, r.path);
      if (r.dup && r.include && !r.touched) r.include = false;
    });
  };

  const drop = $("#drop");
  drop.addEventListener("dragover", e => { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("over"));
  drop.addEventListener("drop", async e => { e.preventDefault(); drop.classList.remove("over"); try { await take(await readDrop(e.dataTransfer)); } catch (err) { fail(err); } });
  $("#inF").onchange = e => take(fromInput(e.target.files)).catch(fail).finally(() => { e.target.value = ""; });
  $("#inD").onchange = e => take(fromInput(e.target.files)).catch(fail).finally(() => { e.target.value = ""; });

  function renderReview() {
    const box = $("#review");
    if (!recs.length) { box.innerHTML = ""; return; }
    const inc = recs.filter(r => r.include), noF = inc.filter(r => !r.folder_id);
    const byF = {}; inc.forEach(r => { byF[r.folder_id] = (byF[r.folder_id] || 0) + 1; });
    const fname = id => { const f = P.folders.find(x => String(x.id) === String(id)); return f ? `${f.code || ""} ${f.name}`.trim() : "Chưa xếp"; };
    box.innerHTML = `<div class="panel"><div class="panel-head"><h3>3. Xem lại và chọn thư mục đích</h3>
      <div class="btns"><button class="btn sm ghost" type="button" id="clr">${icon("trash")}Xóa danh sách</button><button class="btn primary" type="button" id="go" ${!inc.length || noF.length ? "disabled" : ""}>${icon("upload")}Tải lên ${inc.length} tệp (${fmtSize(inc.reduce((a, r) => a + r.size, 0))})</button></div></div>
      <div class="legend" style="margin-bottom:12px">${Object.entries(byF).map(([id, n]) => `<span class="chip ${id ? "green" : "warn"}">${esc(fname(id))}: ${n}</span>`).join("")}${recs.filter(r => r.dup).length ? `<span class="chip warn">${recs.filter(r => r.dup).length} tệp trùng (mặc định bỏ qua)</span>` : ""}</div>
      ${noF.length ? `<div class="note warn">${noF.length} tệp chưa xếp được thư mục; chọn thư mục ở cột "Thư mục đích" hoặc dùng ô gán hàng loạt.</div>` : ""}
      <div class="btns" style="margin-bottom:10px"><span class="small"><b>Gán các tệp đã đánh dấu vào</b></span><select id="bulkF" style="max-width:340px">${folderOptions(P, "")}</select><button class="btn sm" type="button" id="bulkGo">Áp dụng</button>
        <span style="flex:1"></span><input type="text" id="note" placeholder="Ghi chú chung cho lần nhập (không bắt buộc)" style="max-width:340px"></div>
      <div class="tbl-wrap"><table><thead><tr><th><input type="checkbox" id="all" aria-label="Chọn tất cả" ${inc.length === recs.length ? "checked" : ""}></th><th>Tệp</th><th>Thông tin đọc được</th><th>Thư mục đích</th><th>Mã sửa đổi</th><th>Tình trạng</th></tr></thead><tbody>
      ${recs.map(r => `<tr data-k="${r.key}"><td><input type="checkbox" data-inc ${r.include ? "checked" : ""} aria-label="Chọn tệp"></td>
        <td><div style="display:flex;gap:10px;align-items:center">${r.thumb ? `<img class="thumb" src="${r.thumb}" alt="">` : `<span class="ftile" style="min-height:0;padding:0;border:0;background:none"><span class="ic" style="width:40px;height:40px">${icon(KIND_ICON[r.kind] || "file")}</span></span>`}
          <div><b>${esc(r.name)}</b><div class="sub mono">${esc(r.path.includes("/") ? r.path.slice(0, r.path.lastIndexOf("/")) : "")}</div><div class="sub">${esc(S.meta.kindLabel[r.kind] || r.kind)} · ${fmtSize(r.size)}</div></div></div></td>
        <td class="small">${esc(metaLine(r.meta)) || '<span class="muted">—</span>'}${r.meta.text ? `<div class="sub" title="${esc(r.meta.text)}">${esc(r.meta.text.slice(0, 90))}…</div>` : ""}</td>
        <td><select data-f aria-label="Thư mục đích" style="min-width:200px">${r.folder_id ? "" : '<option value="">— Chọn thư mục —</option>'}${folderOptions(P, r.folder_id)}</select>${r.folder_id && !r.auto ? '<div class="sub">theo thư mục mặc định</div>' : ""}</td>
        <td><input type="text" data-rev value="${esc(r.revision)}" maxlength="20" style="width:90px" placeholder="Rev A"></td>
        <td class="small" data-st>${r.zipError ? '<span class="chip warn">.zip không mở được, lưu nguyên tệp</span>' : ""}${r.dup ? `<span class="chip warn" title="${esc(r.dup)}">Trùng</span><div class="sub">${esc(r.dup)}</div>` : r.sha ? '<span class="chip ok">Mới</span>' : '<span class="chip">Chưa kiểm tra trùng</span>'}</td></tr>`).join("")}
      </tbody></table></div><div class="progress" style="margin-top:12px" hidden id="allBar"><i style="width:0"></i></div><p class="small" id="upStat"></p></div>`;
    const rowOf = el => recs[+el.closest("tr").dataset.k];
    $$("[data-inc]", box).forEach(c => c.onchange = () => { const r = rowOf(c); r.include = c.checked; r.touched = true; renderReview(); });
    $$("[data-f]", box).forEach(s => s.onchange = () => { const r = rowOf(s); r.folder_id = s.value ? +s.value : ""; r.auto = true; renderReview(); });
    $$("[data-rev]", box).forEach(i => i.oninput = () => { rowOf(i).revision = i.value.trim(); });
    $("#all", box).onchange = e => { recs.forEach(r => { r.include = e.target.checked; r.touched = true; }); renderReview(); };
    $("#bulkGo", box).onclick = () => { const v = $("#bulkF", box).value; if (!v) return; recs.filter(r => r.include).forEach(r => { r.folder_id = +v; r.auto = true; }); renderReview(); };
    $("#clr", box).onclick = () => { recs = []; $("#stat").textContent = ""; renderReview(); };
    $("#go", box).onclick = () => runUpload(box);
  }

  async function runUpload(box) {
    const items = recs.filter(r => r.include && r.folder_id && !r.result);
    if (!items.length) return;
    const note = ($("#note", box) || {}).value || "";
    items.forEach(r => { r.note = note; });
    $$("button, select, input", box).forEach(x => { x.disabled = true; });
    const bar = $("#allBar", box), total = items.reduce((a, r) => a + r.size, 0) || 1, prog = new Map();
    bar.hidden = false;
    let ok = 0, bad = 0;
    const cell = r => $(`tr[data-k="${r.key}"] [data-st]`, box);
    await uploadQueue(P.id, items, (r, ev, x) => {
      if (ev === "start") cell(r).innerHTML = '<span class="chip info">Đang tải lên</span>';
      if (ev === "progress") { prog.set(r.key, x * r.size); cell(r).innerHTML = `<span class="chip info">${Math.round(x * 100)}%</span>`; }
      if (ev === "done") { prog.set(r.key, r.size); ok++; cell(r).innerHTML = `<span class="chip ok">${icon("check")}Đã lưu</span>${x.duplicate_of ? `<div class="sub">Trùng nội dung với ${esc(x.duplicate_of.name)}</div>` : ""}`; }
      if (ev === "error") { bad++; cell(r).innerHTML = `<span class="chip crit">Lỗi</span><div class="sub">${esc(x.message)}</div>`; }
      const done = [...prog.values()].reduce((a, b) => a + b, 0);
      $("i", bar).style.width = Math.min(100, done / total * 100) + "%";
      $("#upStat", box).textContent = `Đã lưu ${ok}/${items.length} tệp${bad ? `, lỗi ${bad}` : ""}.`;
    });
    $("#upStat", box).innerHTML = `Hoàn tất: đã lưu <b>${ok}</b> tệp${bad ? `, <b>${bad}</b> tệp lỗi (xem cột Tình trạng)` : ""}. <a href="#/du-an/${P.id}/ho-so">Mở thư mục hồ sơ dự án</a>`;
    toast(`Đã lưu ${ok} tệp vào ${P.code}`, !!bad);
    S.projects = null;
    const again = document.createElement("button");
    again.className = "btn sm"; again.type = "button"; again.textContent = "Nhập thêm tệp";
    again.onclick = () => { recs = []; renderReview(); $("#stat").textContent = ""; };
    $("#upStat", box).append(" ", again);
  }
}

/* Tải nhanh vào một thư mục cố định (dùng ở trang thư mục dự án) */
export function quickUpload(P, folder, onDone) {
  const inp = document.createElement("input");
  inp.type = "file"; inp.multiple = true;
  inp.onchange = async () => {
    const list = fromInput(inp.files);
    if (!list.length) return;
    const m = modal({ title: `Tải lên: ${folder.code ? folder.code + " " : ""}${folder.name}`, body: `<p class="small muted" id="qs">Đang đọc ${list.length} tệp…</p><ul class="notes" id="ql"></ul>` });
    const recs = [];
    for (const e of list) {
      $("#qs", m.el).textContent = `Đang đọc ${e.path}`;
      const a = await analyzeBlob(e.path, e.blob);
      recs.push({ key: recs.length, name: baseName(e.path), rel_path: e.path, blob: e.blob, size: e.blob.size, meta: a.meta, sha: await sha256(e.blob), folder_id: folder.id, revision: guessRevision(e.path) });
    }
    $("#ql", m.el).innerHTML = recs.map(r => `<li data-k="${r.key}">${icon(KIND_ICON[kindOf(extOf(r.name))] || "file")}<span style="flex:1"><b>${esc(r.name)}</b> <span class="muted small">${fmtSize(r.size)}${r.revision ? " · " + esc(r.revision) : ""}</span></span><span data-st class="chip">Chờ</span></li>`).join("");
    $("#qs", m.el).textContent = "Đang tải lên…";
    let ok = 0;
    await uploadQueue(P.id, recs, (r, ev, x) => {
      const c = $(`li[data-k="${r.key}"] [data-st]`, m.el); if (!c) return;
      if (ev === "progress") { c.className = "chip info"; c.textContent = Math.round(x * 100) + "%"; }
      if (ev === "done") { ok++; c.className = "chip ok"; c.textContent = x.duplicate_of ? "Đã lưu (trùng nội dung)" : "Đã lưu"; }
      if (ev === "error") { c.className = "chip crit"; c.textContent = x.message; }
    });
    $("#qs", m.el).textContent = `Đã lưu ${ok}/${recs.length} tệp.`;
    if (onDone) onDone();
  };
  inp.click();
}
