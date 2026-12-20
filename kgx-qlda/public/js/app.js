/* Khung ứng dụng: header, menu, chân trang, định tuyến, trang chủ, đăng nhập, khởi tạo, liên hệ, pháp lý */
import { S, $, $$, esc, icon, api, toast, fail, modal, formData, busy, fmtSize, fmtDT, fmtDate, daysTo, phaseOf, sevChip, isAdmin, canImport, canCreateProject, num, actionLabel } from "./core.js";
import { projectsPage, projectPage, projectCard, phaseToolPage, newProjectModal } from "./projects.js";
import { importPage } from "./import.js";
import { controlPage } from "./control.js";
import { reportsPage } from "./reports.js";
import { adminPage } from "./admin.js";
import { TV_FIDIC, TV_FIDIC_NOTE } from "./trace.js";

const app = $("#app");

/* ---------- Menu ---------- */
const NAV = [
  { k: "", t: "Trang chủ", href: "#/" },
  { k: "du-an", t: "Dự án", sub: [["#/du-an", "grid", "Tất cả dự án"], ["#/du-an?f=design", "arch", "Thiết kế"], ["#/du-an?f=build", "build", "Thi công xây dựng"], ["#/du-an?f=fitout", "interior", "Hoàn thiện nội thất"], ["#/du-an?f=handover", "handover", "Bàn giao, bảo hành"]] },
  { k: "lien-nganh", t: "Liên ngành", sub: [["#/lien-nganh/ma-tran", "grid", "Ma trận lỗi E1–E11"], ["#/lien-nganh/so-van-de", "flag", "Sổ vấn đề liên ngành"], ["#/lien-nganh/kiem-tra", "search", "Kiểm tra tự động hồ sơ"], ["#/lien-nganh/anh-huong", "boq", "Tính ảnh hưởng BOQ, QA/QC"], ["#/lien-nganh/fidic", "book", "FIDIC, quy trình QA/QC"]] },
  { k: "giai-doan", t: "Giai đoạn", sub: [["#/giai-doan", "steps", "Giai đoạn & cổng kiểm soát"], ["#/qaqc", "qc", "QA/QC & Nghiệm thu"], ["#/ban-giao", "handover", "Bàn giao & Vận hành"]] },
  { k: "phap-ly", t: "Pháp lý", href: "#/phap-ly" },
  { k: "bao-cao", t: "Báo cáo", href: "#/bao-cao" },
  { k: "quan-tri", t: "Quản trị", href: "#/quan-tri", admin: true },
  { k: "lien-he", t: "Liên hệ", href: "#/lien-he" }
];
const ACTIVE = { qaqc: "giai-doan", "ban-giao": "giai-doan" };
const logoSrc = () => (S.info && S.info.logo) || "/assets/logo-kgx.svg";

function renderHeader(active) {
  const nav = NAV.filter(n => S.me ? (!n.admin || isAdmin()) : n.k === "lien-he");
  $("#hdr").innerHTML = `<div class="bar">
    <a class="brand" href="#/" aria-label="Trang chủ KGX"><img src="${esc(logoSrc())}" alt="${esc((S.info && S.info.company) || "KGX")}" width="200" height="40"><span class="brand-sub">${esc((S.info && S.info.slogan) || "")}</span></a>
    <nav class="main-nav" aria-label="Menu chính"><ul>${nav.map(n => n.sub
      ? `<li class="${active === n.k ? "on" : ""}"><button type="button" aria-haspopup="true">${esc(n.t)}${icon("down")}</button><ul class="sub">${n.sub.map(([h, ic, t]) => `<li><a href="${h}">${icon(ic)}${esc(t)}</a></li>`).join("")}</ul></li>`
      : `<li class="${active === n.k ? "on" : ""}"><a href="${n.href}">${esc(n.t)}</a></li>`).join("")}</ul></nav>
    <div class="header-actions">
      ${S.me ? `${canImport() ? `<a class="btn primary sm cta-top" href="#/nhap">${icon("upload")}Nhập hồ sơ</a>` : ""}
        <div class="user-chip" id="uchip"><button type="button" aria-haspopup="true" aria-expanded="false"><span class="av">${esc(initials(S.me.name))}</span><span class="nm" title="${esc(S.me.name)}">${esc(S.me.name)}</span>${icon("down")}</button>
        <div class="menu" role="menu"><div class="who"><b>${esc(S.me.name)}</b><div class="muted">${esc(S.me.email)}</div><div class="muted">${esc(S.meta ? S.meta.roles[S.me.role] : S.me.role)}</div></div>
        <button type="button" data-act="pw">${icon("lock")} Đổi mật khẩu</button><button type="button" data-act="out">${icon("logout")} Đăng xuất</button></div></div>`
      : `<a class="btn primary sm" href="#/dang-nhap">${icon("user")}Đăng nhập</a>`}
      <button class="burger" type="button" aria-label="Mở menu" id="burger">${icon("menu")}</button>
    </div></div>`;
  const chip = $("#uchip");
  if (chip) {
    const b = $("button", chip);
    b.onclick = e => { e.stopPropagation(); chip.classList.toggle("open"); b.setAttribute("aria-expanded", chip.classList.contains("open")); };
    $("[data-act=out]", chip).onclick = logout;
    $("[data-act=pw]", chip).onclick = passwordModal;
  }
  $$(".main-nav > ul > li > button").forEach(b => b.onclick = e => {
    e.stopPropagation();
    const li = b.parentElement, open = !li.classList.contains("open");
    $$(".main-nav li.open").forEach(x => x.classList.remove("open"));
    li.classList.toggle("open", open); b.setAttribute("aria-expanded", open);
  });
  $("#burger").onclick = () => openPanel(nav, active);
}
/* Đóng menu tài khoản, menu con khi bấm ra ngoài hoặc nhấn Esc */
const closeMenus = () => { $$("#uchip.open, .main-nav li.open").forEach(x => x.classList.remove("open")); $$('#hdr [aria-expanded="true"]').forEach(x => x.setAttribute("aria-expanded", "false")); };
document.addEventListener("click", e => { if (!e.target.closest("#uchip .menu")) closeMenus(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closeMenus(); });
function openPanel(nav, active) {
  const p = $("#mpanel");
  p.innerHTML = `<div class="shade"></div><div class="sheet" role="dialog" aria-label="Menu"><div class="top"><img src="${esc(logoSrc())}" alt="KGX"><button class="x-btn" type="button" aria-label="Đóng menu">${icon("close")}</button></div>
    ${canImport() ? `<a href="#/nhap" class="${active === "nhap" ? "on" : ""}">${icon("upload")}Nhập hồ sơ</a>` : ""}
    ${nav.map(n => n.sub ? `<div class="grp">${esc(n.t)}</div>${n.sub.map(([h, ic, t]) => `<a href="${h}">${icon(ic)}${esc(t)}</a>`).join("")}` : `<a href="${n.href}" class="${active === n.k ? "on" : ""}">${icon(n.k === "" ? "home" : n.k === "phap-ly" ? "book" : n.k === "bao-cao" ? "report" : n.k === "quan-tri" ? "sliders" : "phone")}${esc(n.t)}</a>`).join("")}
    ${S.me ? `<div class="grp">Tài khoản</div><a href="#" data-act="pw">${icon("lock")}Đổi mật khẩu</a><a href="#" data-act="out">${icon("logout")}Đăng xuất</a>` : `<a href="#/dang-nhap">${icon("user")}Đăng nhập</a>`}</div>`;
  p.classList.add("open"); p.setAttribute("aria-hidden", "false");
  const close = () => { p.classList.remove("open"); p.setAttribute("aria-hidden", "true"); };
  $(".shade", p).onclick = close; $(".x-btn", p).onclick = close;
  $$("a", p).forEach(a => a.addEventListener("click", e => {
    if (a.dataset.act) { e.preventDefault(); close(); a.dataset.act === "out" ? logout() : passwordModal(); return; }
    close();
  }));
}
const initials = n => String(n || "?").trim().split(/\s+/).slice(-2).map(w => w[0]).join("").toUpperCase();

function renderFooter() {
  const I = S.info || {};
  const tel = s => String(s || "").split(/[–\-,;]/).map(x => x.trim()).filter(Boolean);
  $("#ftr").innerHTML = `<div class="wrap">
    <div><img class="logo-w" src="${I.logo ? esc(I.logo) : "/assets/logo-kgx-white.svg"}" alt="${esc(I.company || "KGX")}" ${I.logo ? 'style="background:#fff;padding:6px 10px"' : ""}>
      <p style="margin:0 0 10px;color:#fff;font-weight:700">${esc(I.company || "")}</p>
      <p class="small" style="max-width:380px">${esc(I.slogan || "")}: kiểm soát liên ngành, đa ngành từ thiết kế, thi công xây dựng, hoàn thiện nội thất đến bàn giao, đưa công trình vào sử dụng.</p></div>
    <div><h4>Phân hệ</h4><ul>
      <li><a href="#/du-an?f=design">Thiết kế</a></li><li><a href="#/du-an?f=build">Thi công xây dựng</a></li><li><a href="#/du-an?f=fitout">Hoàn thiện nội thất</a></li>
      <li><a href="#/du-an?f=handover">Bàn giao, đưa vào sử dụng</a></li><li><a href="#/lien-nganh/ma-tran">Kiểm soát liên ngành</a></li><li><a href="#/phap-ly">Văn bản pháp lý</a></li></ul></div>
    <div><h4>Liên hệ</h4>
      ${I.owner_name ? `<div class="row">${icon("user")}<span>${esc(I.owner_title ? I.owner_title + ": " : "")}${esc(I.owner_name)}</span></div>` : ""}
      ${I.phones ? `<div class="row">${icon("phone")}<span>Hotline: ${tel(I.phones).map(t => `<a href="tel:${esc(t.replace(/\D/g, ""))}">${esc(t)}</a>`).join(" – ")}</span></div>` : ""}
      ${I.address ? `<div class="row">${icon("map")}<span>${esc(I.address)}</span></div>` : ""}
      ${I.email ? `<div class="row">${icon("mail")}<a href="mailto:${esc(I.email)}">${esc(I.email)}</a></div>` : ""}
      ${I.website && /^https?:\/\//i.test(I.website) ? `<div class="row">${icon("globe")}<a href="${esc(I.website)}" target="_blank" rel="noopener noreferrer">${esc(I.website.replace(/^https?:\/\//, ""))}</a></div>` : ""}
    </div></div>
    <div class="copy">© ${new Date().getFullYear()} ${esc(I.company || "KGX")}. Hệ thống quản lý dự án liên ngành.</div>`;
}

/* ---------- Tài khoản ---------- */
async function logout() {
  try { await api.post("/auth/logout"); } catch { /* bỏ qua */ }
  S.me = null; S.projects = null;
  location.hash = "#/dang-nhap";
  route();
}
function passwordModal() {
  const m = modal({ title: "Đổi mật khẩu", body: `<div class="form-grid"><label class="f full">Mật khẩu hiện tại<input type="password" name="current" autocomplete="current-password" required></label>
    <label class="f full">Mật khẩu mới (ít nhất 8 ký tự, có chữ và số)<input type="password" name="next" autocomplete="new-password" required></label></div>`,
    foot: `<button class="btn ghost" type="button" data-x>Hủy</button><button class="btn primary" type="button" data-ok>Đổi mật khẩu</button>` });
  m.$("[data-x]").onclick = m.close;
  m.$("[data-ok]").onclick = async e => {
    busy(e.target, true);
    try { await api.post("/auth/password", formData(m.el)); m.close(); toast("Đã đổi mật khẩu; các phiên đăng nhập khác đã được đăng xuất"); }
    catch (err) { fail(err); busy(e.target, false); }
  };
}

function loginPage() {
  const I = S.info || {};
  app.innerHTML = `<div class="auth-wrap"><div class="side"><img src="/assets/logo-kgx-white.svg" alt="KGX" style="height:46px;margin-bottom:28px">
    <span class="eyebrow" style="color:var(--on-media)">${esc(I.company || "")}</span><h1>Quản lý dự án<span>liên ngành & đồng bộ</span></h1>
    <p style="color:#d8e7dc;max-width:460px">Hồ sơ 14 bộ môn trên một nơi; kiểm soát xung đột liên ngành, cổng giai đoạn, QA/QC, nghiệm thu và bàn giao đưa công trình vào sử dụng.</p>
    <p class="small" style="color:#a9c3b2;margin-top:18px">${esc(I.address || "")}<br>Hotline: ${esc(I.phones || "")}</p></div>
    <div class="form"><h2>Đăng nhập</h2><p class="muted small">Tài khoản do Quản trị hệ thống cấp.</p>
    <form id="lf" class="form-grid" style="grid-template-columns:1fr" novalidate><label class="f">Email<input type="email" name="email" autocomplete="username" required></label>
    <label class="f">Mật khẩu<input type="password" name="password" autocomplete="current-password" required></label>
    <button class="btn primary" type="submit">${icon("lock")}Đăng nhập</button><p class="small muted" id="lmsg" role="alert"></p></form></div></div>`;
  $("#lf").onsubmit = async e => {
    e.preventDefault();
    const b = $("button", e.target); busy(b, true); $("#lmsg").textContent = "";
    try { await api.post("/auth/login", formData(e.target)); await loadSession(); location.hash = "#/"; route(); }
    catch (err) { $("#lmsg").textContent = err.message; busy(b, false); }
  };
  $("input[name=email]").focus();
}
function setupPage() {
  app.innerHTML = `<div class="auth-wrap"><div class="side"><img src="/assets/logo-kgx-white.svg" alt="KGX" style="height:46px;margin-bottom:28px"><h1>Khởi tạo<span>hệ thống</span></h1>
    <p style="color:#d8e7dc;max-width:460px">Tạo tài khoản Quản trị đầu tiên. Mã cài đặt được in trong nhật ký khởi động máy chủ (lệnh <code>docker compose logs</code>), chỉ dùng một lần.</p></div>
    <div class="form"><h2>Tài khoản Quản trị</h2><form id="sf" class="form-grid" style="grid-template-columns:1fr" novalidate>
    <label class="f">Mã cài đặt<input type="text" name="token" autocomplete="off" required></label><label class="f">Họ tên<input type="text" name="name" required></label>
    <label class="f">Email<input type="email" name="email" autocomplete="username" required></label><label class="f">Điện thoại<input type="tel" name="phone"></label>
    <label class="f">Mật khẩu (ít nhất 8 ký tự, có chữ và số)<input type="password" name="password" autocomplete="new-password" required></label>
    <button class="btn primary" type="submit">Tạo tài khoản và đăng nhập</button><p class="small muted" id="smsg" role="alert"></p></form></div></div>`;
  $("#sf").onsubmit = async e => {
    e.preventDefault();
    const b = $("button", e.target); busy(b, true);
    try { await api.post("/setup", formData(e.target)); S.info.needsSetup = false; await loadSession(); location.hash = "#/"; route(); }
    catch (err) { $("#smsg").textContent = err.message; busy(b, false); }
  };
}

/* ---------- Trang chủ ---------- */
const PLAN_SVG = `<svg class="plan" viewBox="0 0 400 300" aria-hidden="true"><rect x="10" y="10" width="380" height="280"/><path d="M10 120h140M150 10v70M150 110v60M150 200v90M150 170h120M300 170h90M270 170v120M230 10v90h160"/>
  <path d="M150 80a30 30 0 0 1 30 30M150 170a30 30 0 0 0 30 30M270 200a30 30 0 0 1 30-30"/><path d="M40 160h80v100H40zM40 180h80M40 200h80M40 220h80M40 240h80"/><circle cx="330" cy="60" r="22"/><path d="M190 230h50v40h-50zM300 210h70v60h-70z"/>
  <path d="M10 300v8M390 300v8M10 305h380" stroke-dasharray="4 4"/></svg>`;
const MODULES = [
  ["design", "arch", "Thiết kế", "P0–P1", "Nhiệm vụ thiết kế, hồ sơ 7 bộ môn, phối hợp và kiểm tra va chạm trước khi phát hành."],
  ["build", "build", "Thi công xây dựng", "P2", "Giấy phép, biện pháp, shop drawing, nghiệm thu công việc, nhật ký thi công."],
  ["fitout", "interior", "Hoàn thiện nội thất", "P3", "Mẫu vật liệu, đo thực tế, shop drawing đồ gỗ, ITP trần, vách, sàn, thiết bị."],
  ["handover", "handover", "Bàn giao, đưa vào sử dụng", "P4–P6", "Nghiệm thu PCCC, hồ sơ hoàn công, O&M, đào tạo vận hành, bảo hành."]
];
async function homePage() {
  const d = await api.get("/dashboard");
  const T = d.totals, M = S.meta;
  const grpCount = g => d.projects.filter(p => phaseOf(p.phase).group === g).length;
  const fmts = f => f.ext.length ? f.ext.map(e => "." + e).join(" ") : "";
  app.innerHTML = `
  <section class="hero">${PLAN_SVG}<div class="inner">
    <span class="eyebrow">${esc(S.info.company || "")}</span>
    <h1>Quản lý dự án<span class="l2">liên ngành & đồng bộ</span></h1>
    <p class="lead">Kiểm soát liên ngành, đa ngành từ thiết kế, thi công xây dựng, hoàn thiện nội thất đến bàn giao, đưa công trình vào sử dụng. Mọi hồ sơ có bộ môn, mã sửa đổi, trạng thái; mọi xung đột có người xử lý và hạn xử lý.</p>
    <div class="btns">${canImport() ? `<a class="btn primary" href="#/nhap">${icon("upload")}Nhập hồ sơ</a>` : ""}<a class="btn light" href="#/du-an">${icon("grid")}Xem dự án</a>${canCreateProject() ? `<button class="btn light" type="button" id="hNew">${icon("plus")}Tạo dự án</button>` : ""}</div>
  </div></section>
  <div class="wrap home-stats"><div class="stats">
    <div class="s"><div class="v">${T.active}<small>/${T.projects}</small></div><div class="k">Dự án đang triển khai</div><div class="d">trên tổng số dự án được xem</div></div>
    <div class="s"><div class="v">${T.openIssues}</div><div class="k">Vấn đề liên ngành đang mở</div><div class="d">${T.openClash} xung đột giữa các bộ môn</div></div>
    <div class="s"><div class="v">${num(T.files)}</div><div class="k">Hồ sơ đã lưu</div><div class="d">${fmtSize(T.bytes)}</div></div>
    <div class="s"><div class="v">${T.gatePct == null ? "—" : T.gatePct}<small>${T.gatePct == null ? "" : "%"}</small></div><div class="k">Đạt cổng giai đoạn hiện tại</div><div class="d">tỷ lệ điều kiện đã xác nhận</div></div>
  </div></div>

  <section class="section"><div class="wrap"><div class="sec-head"><div><span class="eyebrow">Nhập dữ liệu</span><h2>14 thư mục hồ sơ dự án</h2>
    <p>Nhận mọi định dạng: AutoCAD (.dwg, .dxf), Revit, IFC, SketchUp, Word, Excel, PowerPoint, PDF, ảnh, bản đồ (.kml, .kmz, .geojson), tệp nén .zip… Hệ thống tự xếp tệp vào thư mục theo tên và đuôi tệp.</p></div>
    ${canImport() ? `<a class="btn" href="#/nhap">${icon("upload")}Nhập hồ sơ</a>` : ""}</div>
    <div class="folders-grid">${M.folders.map(f => `<a class="ftile" href="${canImport() ? `#/nhap?folder=${f.code}` : "#/du-an"}" title="${esc(f.name)}"><span class="code">${f.code}</span><span class="ic">${icon(f.icon)}</span><span class="t">${esc(f.name)}</span><span class="x">${esc(fmts(f) || upLabel(f.up))}</span></a>`).join("")}</div>
  </div></section>

  <section class="section alt"><div class="wrap"><div class="sec-head"><div><span class="eyebrow">Phân hệ</span><h2>Từ bản vẽ đến công trình đưa vào sử dụng</h2></div></div>
    <div class="svc">${MODULES.map(([g, ic, t, ph, x]) => `<div class="card hover"><div class="media">${icon(ic)}<span class="tag">${ph} · ${grpCount(g)} dự án</span></div><div class="body"><h3>${t}</h3><p class="small muted" style="margin:0">${x}</p><a class="more" href="#/du-an?f=${g}">Xem dự án ${icon("arrow")}</a></div></div>`).join("")}</div>
  </div></section>

  <section class="section"><div class="wrap"><div class="sec-head"><div><span class="eyebrow">Danh mục</span><h2>Dự án gần đây</h2></div><a class="btn" href="#/du-an">Tất cả dự án ${icon("arrow")}</a></div>
    ${d.projects.length ? `<div class="proj-grid">${d.projects.slice(0, 6).map(projectCard).join("")}</div>` : `<div class="empty">${canCreateProject() ? `Chưa có dự án. <button class="btn sm primary" type="button" id="hNew2">${icon("plus")}Tạo dự án đầu tiên</button>` : "Tài khoản chưa được thêm vào dự án nào. Liên hệ Quản lý dự án."}</div>`}
  </div></section>

  <section class="section alt"><div class="wrap grid-2">
    <div class="panel" style="margin:0"><div class="panel-head"><h3>${icon("clock")} Việc đến hạn</h3><a class="small" href="#/lien-nganh/so-van-de">Sổ vấn đề</a></div>
      ${d.due.length ? `<div class="tbl-wrap"><table><tbody>${d.due.map(i => { const n = daysTo(i.due_date); return `<tr><td><a href="#/du-an/${i.project_id}/lien-nganh?issue=${i.id}"><b>${esc(i.code)}</b></a><div class="sub">${esc(i.title)}</div></td><td>${sevChip(i.severity)}</td><td class="num"><span class="chip ${n < 0 ? "crit" : n <= 3 ? "warn" : ""}">${n < 0 ? `quá ${-n} ngày` : n === 0 ? "hôm nay" : `còn ${n} ngày`}</span><div class="sub">${fmtDate(i.due_date)}</div></td></tr>`; }).join("")}</tbody></table></div>` : '<p class="muted small" style="margin:0">Không có vấn đề có hạn xử lý.</p>'}</div>
    <div class="panel" style="margin:0"><div class="panel-head"><h3>${icon("refresh")} Hoạt động gần đây</h3></div>
      ${d.recent.length ? `<ul class="notes">${d.recent.slice(0, 8).map(a => `<li><span class="small"><b>${esc(a.user_name || "")}</b> ${esc(actionLabel(a.action))} <b>${esc(a.target || "")}</b>${a.project_code ? ` · <span class="mono">${esc(a.project_code)}</span>` : ""}<br><span class="muted">${fmtDT(a.at)}</span></span></li>`).join("")}</ul>` : '<p class="muted small" style="margin:0">Chưa có hoạt động.</p>'}</div>
  </div></section>

  <section class="section"><div class="wrap"><div class="sec-head"><div><span class="eyebrow">Hệ thống quản lý</span><h2>Quy trình kiểm soát liên ngành</h2>
    <p>Mỗi bước gắn với một phân hệ của hệ thống; vai trò và quyền được kiểm tra trên máy chủ theo thành viên dự án.</p></div></div>
    <div class="steps5"><div><b>Lập kế hoạch, phân công</b><span>Dự án, thành viên, chủ trì bộ môn, quy định đơn vị, cao độ, đặt tên tệp.</span></div>
      <div><b>Phối hợp trên môi trường dữ liệu chung</b><span>14 thư mục; trạng thái Đang làm, Chia sẻ, Phát hành, Lưu trữ (ISO 19650).</span></div>
      <div><b>Kiểm soát xung đột</b><span>Ma trận lỗi E1–E11, sổ vấn đề, RFI, thay đổi; kiểm tra tự động hồ sơ.</span></div>
      <div><b>Cổng giai đoạn, QA/QC</b><span>Checklist bắt buộc, NCR, ITP, biên bản nghiệm thu kèm tệp.</span></div>
      <div><b>Bàn giao, vận hành</b><span>Hoàn công, O&M, nghiệm thu PCCC, đào tạo, bảo hành.</span></div></div>
    ${(d.people || []).length ? `<div class="legend" style="margin-top:16px">${d.people.map(p => `<span class="chip">${esc(M.roles[p.project_role] || p.project_role)}: ${p.n}</span>`).join("")}</div>` : ""}
  </div></section>

  <section class="commit"><div class="wrap"><h2>Cam kết kiểm soát</h2><ul>
    <li><span class="ic">${icon("layers")}</span>Đúng phiên bản: mỗi bản vẽ chỉ một bản Phát hành</li>
    <li><span class="ic">${icon("users")}</span>Đúng người: mọi xung đột có người xử lý, hạn xử lý</li>
    <li><span class="ic">${icon("shield")}</span>Đúng cổng: không chuyển giai đoạn khi chưa đạt</li></ul></div></section>`;
  const nb = $("#hNew") || null, nb2 = $("#hNew2");
  [nb, nb2].forEach(b => { if (b) b.onclick = newProjectModal; });
}
const upLabel = up => up === "*" ? "Mọi bộ môn" : up === "PM" ? "Quản lý dự án" : up === "QAQC" ? "Giám sát QA/QC" : "Bộ môn " + up.replace(/,/g, ", ");

/* ---------- Liên hệ ---------- */
function contactPage() {
  const I = S.info || {};
  const phones = String(I.phones || "").split(/[–\-,;]/).map(x => x.trim()).filter(Boolean);
  app.innerHTML = `<section class="page-hero"><div class="wrap"><span class="eyebrow">Liên hệ</span><h1>${esc(I.company || "")}</h1><p>${esc(I.slogan || "")}</p></div></section>
  <div class="wrap view-body"><div class="grid-3">
    <div class="card"><span class="ftile" style="border:0;padding:0;min-height:0;align-items:flex-start;cursor:default"><span class="ic">${icon("user")}</span></span><h3 style="margin-top:12px">${esc(I.owner_name || "")}</h3><p class="muted">${esc(I.owner_title || "")}, ${esc(I.company || "")}</p></div>
    <div class="card"><span class="ftile" style="border:0;padding:0;min-height:0;align-items:flex-start;cursor:default"><span class="ic">${icon("phone")}</span></span><h3 style="margin-top:12px">Hotline</h3>${phones.map(t => `<p style="margin:0 0 4px"><a href="tel:${esc(t.replace(/\D/g, ""))}" style="font-size:1.25rem;font-weight:800">${esc(t)}</a></p>`).join("")}${I.email ? `<p><a href="mailto:${esc(I.email)}">${esc(I.email)}</a></p>` : ""}</div>
    <div class="card"><span class="ftile" style="border:0;padding:0;min-height:0;align-items:flex-start;cursor:default"><span class="ic">${icon("map")}</span></span><h3 style="margin-top:12px">Địa chỉ</h3><p>${esc(I.address || "")}</p>
      ${I.address ? `<a class="btn sm" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(I.address)}" target="_blank" rel="noopener noreferrer">${icon("external")}Xem bản đồ</a>` : ""}
      ${I.website && /^https?:\/\//i.test(I.website) ? ` <a class="btn sm" href="${esc(I.website)}" target="_blank" rel="noopener noreferrer">${icon("globe")}${esc(I.website.replace(/^https?:\/\//, ""))}</a>` : ""}</div>
  </div>
  <div class="panel" style="margin-top:22px"><h3>Hỗ trợ sử dụng hệ thống</h3><ul class="small" style="margin:0;padding-left:18px;display:grid;gap:6px">
    <li>Cấp tài khoản, đổi vai trò, khóa tài khoản: liên hệ Quản trị hệ thống.</li>
    <li>Thêm thành viên vào dự án, phân quyền tải lên theo bộ môn: Quản lý dự án.</li>
    <li>Quên mật khẩu: Quản trị đặt lại mật khẩu tại trang Quản trị.</li></ul></div></div>`;
}

/* ---------- Văn bản pháp lý ---------- */
function legalPage() {
  const M = S.meta, CH = { con: "ok", can: "warn", het: "" };
  app.innerHTML = `<section class="page-hero"><div class="wrap"><span class="eyebrow">Pháp lý</span><h1>Văn bản pháp lý áp dụng</h1>
    <p>Tình trạng kiểm chứng tại thời điểm soạn (12/2026). Luôn đối chiếu văn bản gốc trên Công báo hoặc cổng thông tin của cơ quan ban hành trước khi trích dẫn trong hồ sơ, hợp đồng.</p></div></section>
  <div class="wrap view-body">
    <div class="legend" style="margin-bottom:14px">${Object.entries(M.legalStatus).map(([k, v]) => `<span class="chip ${CH[k]}">${esc(v)}</span>`).join("")}</div>
    <div class="tbl-wrap"><table><thead><tr><th>Văn bản</th><th>Nội dung</th><th>Hiệu lực</th><th>Tình trạng</th><th>Ghi chú, nguồn tra cứu</th></tr></thead><tbody>
    ${M.legal.map(l => `<tr${l.tt === "het" ? ' class="closed"' : ""}><td><b>${esc(l.so)}</b></td><td>${esc(l.ten)}</td><td class="small">${esc(l.hl)}</td><td><span class="chip ${CH[l.tt]}">${esc(M.legalStatus[l.tt])}</span></td>
      <td class="small">${esc(l.ghi)}${l.nguon ? `<br><a href="${esc(l.nguon)}" target="_blank" rel="noopener noreferrer">${icon("external")} ${esc(new URL(l.nguon).hostname)}</a>` : ""}</td></tr>`).join("")}</tbody></table></div>
    <h2 style="margin-top:30px">Điều khoản FIDIC liên quan đến lỗi hồ sơ liên ngành</h2>
    <div class="tbl-wrap"><table><thead><tr><th>Điều</th><th>Nội dung</th><th>Liên quan đến lỗi hồ sơ</th><th>Ảnh hưởng</th></tr></thead><tbody>${TV_FIDIC.map(r => `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td><td class="small">${esc(r[2])}</td><td class="small">${esc(r[3])}</td></tr>`).join("")}</tbody></table></div>
    <p class="small muted" style="margin-top:8px">${esc(TV_FIDIC_NOTE)}</p></div>`;
}

/* ---------- Định tuyến ---------- */
function parseHash() {
  const h = location.hash.replace(/^#\/?/, "");
  const [path, qs] = h.split("?");
  return { parts: path.split("/").filter(Boolean).map(decodeURIComponent), q: Object.fromEntries(new URLSearchParams(qs || "")) };
}
const PUBLIC = new Set(["lien-he", "dang-nhap", "cai-dat"]);
let routing = 0;
export async function route() {
  const my = ++routing;
  const { parts, q } = parseHash();
  let k = parts[0] || "";
  if (S.info && S.info.needsSetup && k !== "cai-dat" && k !== "lien-he") { location.replace("#/cai-dat"); k = "cai-dat"; }
  else if (!S.me && !PUBLIC.has(k)) { location.replace("#/dang-nhap"); k = "dang-nhap"; }
  else if (S.me && (k === "dang-nhap" || k === "cai-dat")) { location.replace("#/"); k = ""; }
  renderHeader(ACTIVE[k] ?? k);
  renderFooter();
  window.scrollTo(0, 0);
  try {
    if (k === "") await homePage();
    else if (k === "dang-nhap") loginPage();
    else if (k === "cai-dat") setupPage();
    else if (k === "lien-he") contactPage();
    else if (k === "phap-ly") legalPage();
    else if (k === "du-an" && parts[1]) await projectPage(app, parts.slice(1), q);
    else if (k === "du-an") await projectsPage(app, q);
    else if (k === "nhap") await importPage(app, q);
    else if (k === "lien-nganh") await controlPage(app, parts[1] || "ma-tran", q);
    else if (k === "giai-doan" || k === "qaqc" || k === "ban-giao") await phaseToolPage(app, k, q);
    else if (k === "bao-cao") await reportsPage(app, q);
    else if (k === "quan-tri" && isAdmin()) await adminPage(app, parts[1] || "nguoi-dung");
    else app.innerHTML = `<div class="wrap view-body"><div class="empty">Không tìm thấy trang. <a href="#/">Về trang chủ</a></div></div>`;
  } catch (err) {
    if (my !== routing) return;
    if (err && err.status === 401) return;
    app.innerHTML = `<div class="wrap view-body"><div class="empty">${esc(err.message || String(err))}<br><a href="#/">Về trang chủ</a></div></div>`;
  }
  document.title = (k ? ($("h1", app) || {}).textContent || "KGX" : "Trang chủ") + " – KGX";
}

async function loadSession() {
  try { S.me = await api.get("/auth/me"); } catch { S.me = null; }
  if (S.me && !S.meta) S.meta = await api.get("/meta");
}
async function boot() {
  try { S.info = await api.get("/public/info"); }
  catch { app.innerHTML = '<div class="wrap view-body"><div class="empty">Không kết nối được máy chủ. Tải lại trang sau ít phút.</div></div>'; return; }
  await loadSession();
  window.addEventListener("hashchange", route);
  route();
}
boot();
