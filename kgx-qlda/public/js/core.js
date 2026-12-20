/* Tiện ích dùng chung: DOM, định dạng, biểu tượng, gọi API, thông báo, hộp thoại */

export const S = { info: null, me: null, meta: null, projects: null };

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
export const noAccent = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
export const norm = s => noAccent(s).replace(/[^a-z0-9]+/g, " ").trim();
export const extOf = p => { const m = /\.([a-z0-9]{1,8})$/i.exec(String(p || "")); return m ? m[1].toLowerCase() : ""; };
export const baseName = p => String(p || "").split("/").pop();
export const tick = () => new Promise(r => setTimeout(r, 0));

export function fmtSize(b) {
  b = Number(b) || 0;
  if (b < 1024) return b + " B";
  const u = ["KB", "MB", "GB", "TB"]; let i = -1;
  do { b /= 1024; i++; } while (b >= 1024 && i < u.length - 1);
  return (b >= 100 ? Math.round(b) : b.toFixed(1)).toString().replace(".", ",") + " " + u[i];
}
/* SQLite datetime('now') trả giờ UTC dạng "YYYY-MM-DD HH:MM:SS" */
export function toDate(v) {
  if (!v) return null;
  const s = String(v);
  const d = /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + "T00:00:00") : new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s.replace(" ", "T") + "Z");
  return isNaN(d) ? null : d;
}
export function fmtDate(v) { const d = toDate(v); return d ? d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }) : ""; }
export function fmtDT(v) { const d = toDate(v); return d ? d.toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : ""; }
export const vnd = v => Math.round(Number(v) || 0).toLocaleString("vi-VN") + " đ";
export const num = v => (Number(v) || 0).toLocaleString("vi-VN");
export const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
export const daysTo = v => { const d = toDate(v); if (!d) return null; return Math.round((d - new Date(today() + "T00:00:00")) / 86400000); };

/* ---------- Biểu tượng (nét 24×24) ---------- */
const P = {
  law: '<path d="M12 3v18M6 21h12M5 7h14M5 7l-3 6a3 3 0 0 0 6 0zM19 7l-3 6a3 3 0 0 0 6 0z"/>',
  survey: '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/>',
  arch: '<path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6M9 11h.01M15 11h.01"/>',
  struct: '<path d="M3 4h18M3 20h18M6 4v16M18 4v16M6 8l12 8M18 8L6 16"/>',
  elec: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  water: '<path d="M12 3s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11z"/><path d="M9 14a3 3 0 0 0 3 3"/>',
  hvac: '<circle cx="12" cy="12" r="2"/><path d="M12 10c0-4 1-7 4-7 2 0 3 2 2 4-1 1.5-3 2.5-6 3zM14 12c4 0 7 1 7 4 0 2-2 3-4 2-1.5-1-2.5-3-3-6zM12 14c0 4-1 7-4 7-2 0-3-2-2-4 1-1.5 3-2.5 6-3zM10 12c-4 0-7-1-7-4 0-2 2-3 4-2 1.5 1 2.5 3 3 6z"/>',
  fire: '<path d="M12 22a7 7 0 0 0 7-7c0-4-3-6-4-10-2 2-3 4-3 6-1-1-2-2-2-4-3 2-5 5-5 8a7 7 0 0 0 7 7z"/>',
  interior: '<path d="M4 11V8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v3M2 13a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v5H2zM5 18v2M19 18v2"/>',
  coord: '<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>',
  boq: '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15v3M8 18h4"/>',
  build: '<path d="M2 19h20M4 19v-3a8 8 0 0 1 16 0v3M10 9V5h4v4M8 12v-1M16 12v-1"/>',
  qc: '<rect x="5" y="4" width="14" height="18" rx="2"/><path d="M9 4V2h6v2M9 13l2 2 4-4"/>',
  handover: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M14 9l2 2"/>',
  home: '<path d="M3 11l9-8 9 8M5 10v11h14V10M10 21v-6h4v6"/>',
  folder: '<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  upload: '<path d="M12 15V3M7 8l5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  right: '<path d="M9 6l6 6-6 6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  check: '<path d="M5 12l5 5L20 7"/>',
  warn: '<path d="M12 3l10 18H2zM12 10v4M12 17.5v.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6"/>',
  report: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5"/>',
  zip: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M10 4v2M10 8v2M10 12v2M9 16h2v3H9z"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>',
  cube: '<path d="M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10"/>',
  cad: '<circle cx="12" cy="5" r="2"/><path d="M11 7L5 21M13 7l6 14M7.5 15h9"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 10h18M3 15h18M9 4v16"/>',
  slides: '<rect x="3" y="4" width="18" height="12" rx="1"/><path d="M12 16v4M8 20h8"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/>',
  map: '<path d="M12 22s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15M10 11v6M14 11v6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/>',
  phone: '<path d="M5 3h4l2 5-3 2a11 11 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4"/>',
  sliders: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  link: '<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  steps: '<path d="M3 20h5v-5h5v-5h5V5h3"/>',
  book: '<path d="M4 4h6a3 3 0 0 1 2 1 3 3 0 0 1 2-1h6v15h-6a2 2 0 0 0-2 1 2 2 0 0 0-2-1H4zM12 5v15"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-15-3M4 4v4h4M4 13a8 8 0 0 0 15 3M20 20v-4h-4"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5"/>',
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>'
};
export const icon = (name, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || P.file}</svg>`;
export const KIND_ICON = { cad: "cad", bim: "layers", model: "cube", pdf: "report", image: "image", design: "image", word: "report", excel: "table", ppt: "slides", text: "file", schedule: "calendar", map: "map", video: "video", zip: "zip", archive: "zip", other: "file" };

/* ---------- Gọi API ---------- */
export class ApiError extends Error { constructor(status, data) { super((data && data.error) || `Lỗi ${status}`); this.status = status; this.data = data; } }
async function call(method, url, body) {
  const opt = { method, headers: { "X-KGX": "1" }, credentials: "same-origin" };
  if (body !== undefined) { opt.headers["Content-Type"] = "application/json"; opt.body = JSON.stringify(body); }
  let res;
  try { res = await fetch("/api" + url, opt); } catch { throw new ApiError(0, { error: "Không kết nối được máy chủ" }); }
  let data = null;
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && !url.startsWith("/auth/")) { S.me = null; location.hash = "#/dang-nhap"; }
    throw new ApiError(res.status, data);
  }
  return data;
}
export const api = {
  get: u => call("GET", u), post: (u, b = {}) => call("POST", u, b), patch: (u, b = {}) => call("PATCH", u, b),
  put: (u, b = {}) => call("PUT", u, b), del: (u, b) => call("DELETE", u, b)
};
/* Tải lên bằng XHR để có tiến trình */
export function upload(url, form, onProgress) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("POST", "/api" + url);
    x.setRequestHeader("X-KGX", "1");
    x.responseType = "json";
    x.upload.onprogress = e => { if (e.lengthComputable && onProgress) onProgress(e.loaded, e.total); };
    x.onload = () => (x.status >= 200 && x.status < 300) ? resolve(x.response) : reject(new ApiError(x.status, x.response));
    x.onerror = () => reject(new ApiError(0, { error: "Mất kết nối khi tải lên" }));
    x.onabort = () => reject(new ApiError(0, { error: "Đã hủy" }));
    x.send(form);
    if (onProgress) onProgress(0, 1, x);
  });
}

/* ---------- Thông báo, hộp thoại ---------- */
export function toast(msg, err = false) {
  let box = $(".toast-box");
  if (!box) { box = document.createElement("div"); box.className = "toast-box"; box.setAttribute("role", "status"); document.body.appendChild(box); }
  const t = document.createElement("div");
  t.className = "toast" + (err ? " err" : "");
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => t.remove(), err ? 6000 : 3200);
}
export const fail = e => toast(e && e.message ? e.message : String(e), true);

export function modal({ title, body, foot = "", wide = false, onClose } = {}) {
  const bg = document.createElement("div");
  bg.className = "modal-bg";
  bg.innerHTML = `<div class="modal${wide ? " wide" : ""}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="mh"><h2>${esc(title)}</h2><button class="x-btn" type="button" aria-label="Đóng">${icon("close")}</button></div>
    <div class="mb">${body}</div>${foot ? `<div class="mf">${foot}</div>` : ""}</div>`;
  const prev = document.activeElement;
  const close = () => { bg.remove(); document.removeEventListener("keydown", onKey); if (onClose) onClose(); if (prev && prev.focus) prev.focus(); };
  const onKey = e => { if (e.key === "Escape") close(); };
  bg.addEventListener("mousedown", e => { if (e.target === bg) close(); });
  $(".x-btn", bg).onclick = close;
  document.addEventListener("keydown", onKey);
  document.body.appendChild(bg);
  const first = $("input:not([type=hidden]):not([disabled]), select, textarea", $(".mb", bg));
  (first || $(".x-btn", bg)).focus();
  return { el: bg, close, $: s => $(s, bg), $$: s => $$(s, bg) };
}
export function confirmBox(msg, { ok = "Đồng ý", danger = false, title = "Xác nhận" } = {}) {
  return new Promise(resolve => {
    let done = false;
    const m = modal({ title, body: `<p>${esc(msg)}</p>`, foot: `<button class="btn ghost" type="button" data-x>Hủy</button><button class="btn ${danger ? "danger" : "primary"}" type="button" data-ok>${esc(ok)}</button>`,
      onClose: () => { if (!done) resolve(false); } });
    m.$("[data-x]").onclick = () => m.close();
    m.$("[data-ok]").onclick = () => { done = true; m.close(); resolve(true); };
    m.$("[data-ok]").focus();
  });
}
/* Lấy giá trị các trường trong một vùng theo thuộc tính name */
export function formData(root) {
  const o = {};
  $$("[name]", root).forEach(el => {
    if (el.type === "checkbox") o[el.name] = el.checked;
    else if (el.type === "radio") { if (el.checked) o[el.name] = el.value; }
    else o[el.name] = el.value;
  });
  return o;
}
export function busy(btn, on) { if (!btn) return; btn.disabled = on; if (on) { btn.dataset.t = btn.innerHTML; btn.textContent = "Đang xử lý…"; } else if (btn.dataset.t) btn.innerHTML = btn.dataset.t; }

export function download(name, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
export const csv = rows => "\ufeff" + rows.map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\r\n");

/* ---------- Danh mục từ máy chủ ---------- */
export const M = () => S.meta;
export const phaseOf = k => (S.meta.phases.find(p => p.k === k) || { k, name: k, short: k, group: "" });
export const discName = k => ((S.meta.disciplines.find(d => d[0] === k) || [])[1]) || k || "";
export const folderDef = code => S.meta.folders.find(f => f.code === code);
export const roleName = k => S.meta.roles[k] || k;
export const opts = (list, sel, blank) => (blank !== undefined ? `<option value="">${esc(blank)}</option>` : "") +
  list.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(sel ?? "") ? " selected" : ""}>${esc(l)}</option>`).join("");

const SEV_CHIP = { low: "", medium: "info", high: "warn", critical: "crit" };
const STATUS_CHIP = { open: "warn", progress: "info", review: "gold", closed: "ok" };
const CDE_CHIP = { wip: "", shared: "info", published: "ok", archived: "" };
const RES_CHIP = { pass: "ok", conditional: "warn", fail: "crit" };
export const sevChip = k => `<span class="chip ${SEV_CHIP[k] || ""}">${esc(S.meta.severity[k] || k)}</span>`;
export const statusChip = k => `<span class="chip ${STATUS_CHIP[k] || ""}">${esc(S.meta.issueStatus[k] || k)}</span>`;
export const cdeChip = k => `<span class="chip ${CDE_CHIP[k] || ""}">${esc(S.meta.cdeStatus[k] || k)}</span>`;
export const resChip = k => `<span class="chip ${RES_CHIP[k] || ""}">${esc(S.meta.acceptResult[k] || k)}</span>`;
export const typeChip = k => `<span class="chip">${esc((S.meta.issueTypes[k] || [k])[0])}</span>`;
export const phaseChip = k => `<span class="chip green">${esc(k)} · ${esc(phaseOf(k).short)}</span>`;
export const canCreateProject = () => S.me && ["admin", "pm"].includes(S.me.role);
export const isAdmin = () => S.me && S.me.role === "admin";
/* Chủ đầu tư chỉ xem: ẩn các lối vào nhập hồ sơ */
export const canImport = () => !!S.me && S.me.role !== "owner";

/* Dự án đã chọn gần nhất (dùng cho các trang cần chọn dự án) */
export const lastPid = v => { try { if (v !== undefined) localStorage.setItem("kgx-last-pid", String(v)); return parseInt(localStorage.getItem("kgx-last-pid"), 10) || null; } catch { return null; } };
export async function projectsList(force) {
  if (!S.projects || force) S.projects = await api.get("/projects");
  return S.projects;
}
export const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
export const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* bỏ qua */ } };

/* Nhãn thao tác trong nhật ký */
const ACTIONS = { "project.create": "tạo dự án", "project.update": "cập nhật dự án", "file.upload": "tải lên", "file.update": "cập nhật tệp", "file.delete": "xóa tệp", "issue.create": "tạo vấn đề", "issue.update": "cập nhật", "issue.status": "đổi trạng thái", "issue.comment": "bình luận", "issue.delete": "xóa vấn đề", "phase.change": "chuyển giai đoạn", "checklist.done": "xác nhận", "checklist.undo": "bỏ xác nhận", "checklist.add": "thêm checklist", "checklist.update": "sửa checklist", "checklist.delete": "xóa checklist", "acceptance.create": "lập biên bản nghiệm thu", "acceptance.update": "sửa biên bản", "acceptance.delete": "xóa biên bản", "member.set": "phân công", "member.remove": "rút khỏi dự án", "folder.create": "tạo thư mục", "folder.delete": "xóa thư mục" };
export const actionLabel = a => ACTIONS[a] || a;
