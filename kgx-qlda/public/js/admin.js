/* Quản trị: người dùng và vai trò, thông tin công ty, logo, nhật ký hệ thống, sao lưu */
import { S, $, $$, esc, icon, api, upload, toast, fail, modal, formData, busy, opts, fmtDT, roleName, discName, actionLabel, csv, download, confirmBox, noAccent } from "./core.js";

const TABS = [["nguoi-dung", "users", "Người dùng"], ["cong-ty", "home", "Công ty, logo"], ["nhat-ky", "clock", "Nhật ký hệ thống"], ["sao-luu", "download", "Sao lưu"]];
const rerender = () => window.dispatchEvent(new HashChangeEvent("hashchange"));
const PW_HINT = "Ít nhất 8 ký tự, có cả chữ và số";

export async function adminPage(el, tab) {
  if (!TABS.some(t => t[0] === tab)) tab = "nguoi-dung";
  el.innerHTML = `<section class="page-hero"><div class="wrap"><div class="crumbs"><a href="#/">Trang chủ</a> / Quản trị</div><span class="eyebrow">Quản trị</span><h1>Quản trị hệ thống</h1>
    <p>Tài khoản và vai trò, thông tin công ty hiển thị trên đầu trang, chân trang và báo cáo; nhật ký thao tác; sao lưu dữ liệu.</p></div></section>
    <div class="wrap" style="padding-top:18px"><div class="tabs" style="margin-bottom:0">${TABS.map(([k, ic, l]) => `<a href="#/quan-tri/${k}" class="${k === tab ? "on" : ""}">${icon(ic)}${esc(l)}</a>`).join("")}</div></div>
    <div class="wrap view-body" id="ab"><p class="muted">Đang tải…</p></div>`;
  const box = $("#ab", el);
  await ({ "nguoi-dung": usersTab, "cong-ty": companyTab, "nhat-ky": auditTab, "sao-luu": backupTab })[tab](box);
}

/* ---------- Người dùng ---------- */
async function usersTab(box) {
  const users = await api.get("/users");
  const M = S.meta;
  box.innerHTML = `<div class="panel"><div class="panel-head"><h2>Người dùng (${users.length})</h2><div class="btns"><input type="search" id="uq" placeholder="Tìm tên, email, đơn vị" style="max-width:240px"><button class="btn primary sm" type="button" id="unew">${icon("plus")}Thêm người dùng</button></div></div>
    <div class="tbl-wrap"><table><thead><tr><th>Họ tên</th><th>Email</th><th>Vai trò</th><th>Bộ môn</th><th>Đơn vị</th><th>Đăng nhập gần nhất</th><th>Trạng thái</th><th></th></tr></thead><tbody id="utb">
    ${users.map(u => `<tr class="${u.active ? "" : "closed"}" data-s="${esc(noAccent([u.name, u.email, u.org, u.phone].join(" ")))}"><td><b>${esc(u.name)}</b><div class="sub">${esc(u.phone || "")}</div></td><td class="small">${esc(u.email)}</td><td class="small">${esc(roleName(u.role))}</td><td class="small">${esc(discName(u.discipline) || "—")}</td><td class="small">${esc(u.org || "—")}</td><td class="small">${u.last_login ? fmtDT(u.last_login) : "Chưa đăng nhập"}</td>
      <td>${u.active ? '<span class="chip ok">Hoạt động</span>' : '<span class="chip">Đã khóa</span>'}</td><td><button class="btn xs" type="button" data-ed="${u.id}">Sửa</button></td></tr>`).join("")}</tbody></table></div></div>
    <div class="grid-2"><div class="card"><h3>Vai trò hệ thống</h3><dl class="kv">
      <dt>${esc(M.roles.admin)}</dt><dd>Toàn quyền; quản lý người dùng, cài đặt, sao lưu; xem mọi dự án.</dd>
      <dt>${esc(M.roles.pm)}</dt><dd>Tạo dự án; với dự án mình quản lý: sửa thông tin, thêm thành viên, chuyển giai đoạn, toàn quyền hồ sơ và vấn đề.</dd>
      <dt>${esc(M.roles.lead)}</dt><dd>Tải lên thư mục bộ môn mình, thư mục 09 Phối hợp và 13 Bàn giao; tạo vấn đề; cập nhật vấn đề được giao.</dd>
      <dt>${esc(M.roles.qaqc)}</dt><dd>Đọc mọi hồ sơ dự án; lập NCR, biên bản nghiệm thu; tích checklist; tải lên thư mục 09, 12 và 13.</dd>
      <dt>${esc(M.roles.owner)}</dt><dd>Chỉ xem tệp Phát hành, tiến độ, nghiệm thu, bàn giao; xem RFI, thay đổi; được bình luận.</dd></dl></div>
      <div class="card"><h3>Lưu ý</h3><ul class="small" style="margin:0;padding-left:18px;display:grid;gap:6px"><li>Quyền trong từng dự án theo vai trò thành viên (trang Dự án → Thành viên); vai trò hệ thống là mặc định khi thêm vào dự án.</li><li>Khóa tài khoản hoặc đặt lại mật khẩu sẽ đăng xuất người đó khỏi mọi thiết bị.</li><li>Không thể tự hạ quyền hoặc khóa tài khoản của chính mình.</li><li>Mật khẩu: ${PW_HINT}. Giao mật khẩu tạm qua kênh riêng và yêu cầu người dùng đổi sau khi đăng nhập.</li></ul></div></div>`;
  $("#uq", box).oninput = e => { const s = noAccent(e.target.value.trim()); $$("#utb tr", box).forEach(tr => { tr.hidden = !!s && !tr.dataset.s.includes(s); }); };
  $("#unew", box).onclick = () => userModal(null);
  $$("[data-ed]", box).forEach(b => b.onclick = () => userModal(users.find(u => u.id === +b.dataset.ed)));
}

function userModal(u) {
  const M = S.meta, edit = !!u, self = edit && u.id === S.me.id;
  const m = modal({
    title: edit ? `Sửa tài khoản: ${u.name}` : "Thêm người dùng",
    body: `<form class="form-grid" autocomplete="off">
      <label class="f">Họ tên *<input name="name" required maxlength="120" value="${esc(edit ? u.name : "")}"></label>
      <label class="f">Email đăng nhập *<input name="email" type="email" required maxlength="200" value="${esc(edit ? u.email : "")}" ${edit ? "disabled" : ""}></label>
      <label class="f">Điện thoại<input name="phone" maxlength="40" value="${esc(edit ? u.phone || "" : "")}"></label>
      <label class="f">Đơn vị (công ty, phòng ban)<input name="org" maxlength="120" value="${esc(edit ? u.org || "" : "")}"></label>
      <label class="f">Vai trò *<select name="role" ${self ? "disabled" : ""}>${opts(Object.entries(M.roles), edit ? u.role : "lead")}</select></label>
      <label class="f">Bộ môn<select name="discipline">${opts(M.disciplines, edit ? u.discipline : "", "Không")}</select></label>
      <label class="f" style="grid-column:1/-1">${edit ? "Đặt lại mật khẩu (để trống nếu giữ nguyên)" : "Mật khẩu tạm *"}<input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="200" ${edit ? "" : "required"} placeholder="${PW_HINT}"></label>
      ${edit && !self ? `<label class="check" style="grid-column:1/-1"><input type="checkbox" name="active" ${u.active ? "checked" : ""}><span>Tài khoản đang hoạt động (bỏ chọn để khóa)</span></label>` : ""}
    </form>`,
    foot: `<button class="btn" type="button" data-x>Hủy</button><button class="btn primary" type="button" data-ok>${edit ? "Lưu" : "Tạo tài khoản"}</button>`
  });
  m.$("[data-x]").onclick = m.close;
  m.$("[data-ok]").onclick = async e => {
    const f = m.$("form"); if (!f.reportValidity()) return;
    const b = formData(f), btn = e.currentTarget;
    if (edit) { delete b.email; if (!b.password) delete b.password; if (self) delete b.role; else b.active = !!m.$("[name=active]").checked; }
    busy(btn, true);
    try {
      if (edit) await api.patch(`/users/${u.id}`, b); else await api.post("/users", b);
      m.close(); toast(edit ? "Đã lưu tài khoản" : "Đã tạo tài khoản"); rerender();
    } catch (err) { fail(err); } finally { busy(btn, false); }
  };
}

/* ---------- Công ty, logo ---------- */
async function companyTab(box) {
  const s = await api.get("/admin/settings");
  const F = [["company", "Tên công ty"], ["slogan", "Khẩu hiệu (trang chủ)"], ["owner_name", "Người đại diện (ký báo cáo)"], ["owner_title", "Chức danh người đại diện"], ["phones", "Điện thoại, hotline"], ["email", "Email liên hệ"], ["address", "Địa chỉ"], ["website", "Trang web"], ["max_upload_mb", "Giới hạn dung lượng mỗi tệp (MB, để trống = theo máy chủ)"]];
  box.innerHTML = `<div class="grid-2" style="grid-template-columns:minmax(0,3fr) minmax(0,2fr)">
    <div class="panel"><div class="panel-head"><h2>Thông tin công ty</h2></div><form class="form-grid" id="cf">
      ${F.map(([k, l]) => `<label class="f" ${k === "address" || k === "company" ? 'style="grid-column:1/-1"' : ""}>${esc(l)}<input name="${k}" maxlength="300" value="${esc(s[k] || "")}" ${k === "max_upload_mb" ? 'type="number" min="1" step="1"' : k === "email" ? 'type="email"' : k === "website" ? 'type="url"' : ""}></label>`).join("")}
    </form><div class="btns" style="margin-top:12px"><button class="btn primary" type="button" id="csave">Lưu thông tin</button></div>
    <p class="small muted" style="margin:10px 0 0">Hiển thị ở đầu trang, chân trang, trang Liên hệ và phần đầu, phần ký của báo cáo Word.</p></div>
    <div class="panel"><div class="panel-head"><h2>Logo</h2></div>
      <div style="border:1px solid var(--border);padding:22px;display:flex;align-items:center;justify-content:center;min-height:120px;background:#fff"><img src="${esc(S.info.logo || "/assets/logo-kgx.svg")}?t=${Date.now()}" alt="Logo hiện tại" style="max-height:72px;max-width:100%"></div>
      <p class="small">${s.logo ? "Đang dùng logo tải lên." : "Đang dùng logo KGX mặc định."} Nhận .svg, .png, .jpg, tối đa 1 MB; nên dùng logo ngang nền trong suốt.</p>
      <div class="btns"><label class="btn sm">${icon("upload")}Tải logo mới<input type="file" id="clogo" accept=".svg,.png,.jpg,.jpeg,image/svg+xml,image/png,image/jpeg" hidden></label>${s.logo ? `<button class="btn sm danger" type="button" id="cdel">Về logo mặc định</button>` : ""}</div></div></div>`;
  $("#csave", box).onclick = async e => {
    const f = $("#cf", box); if (!f.reportValidity()) return;
    busy(e.currentTarget, true);
    try { await api.put("/admin/settings", formData(f)); S.info = await api.get("/public/info"); toast("Đã lưu thông tin công ty"); rerender(); }
    catch (err) { fail(err); } finally { busy(e.currentTarget, false); }
  };
  $("#clogo", box).onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    if (file.size > 1048576) { toast("Logo tối đa 1 MB", true); return; }
    const fd = new FormData(); fd.append("logo", file, file.name);
    try { await upload("/admin/logo", fd); S.info = await api.get("/public/info"); toast("Đã cập nhật logo"); rerender(); } catch (err) { fail(err); }
  };
  if ($("#cdel", box)) $("#cdel", box).onclick = async () => {
    if (!await confirmBox("Bỏ logo tải lên và dùng lại logo KGX mặc định?")) return;
    try { await api.del("/admin/logo"); S.info = await api.get("/public/info"); toast("Đã dùng logo mặc định"); rerender(); } catch (err) { fail(err); }
  };
}

/* ---------- Nhật ký ---------- */
async function auditTab(box) {
  const rows = await api.get("/admin/audit");
  box.innerHTML = `<div class="panel"><div class="panel-head"><h2>Nhật ký hệ thống (${rows.length} mục gần nhất)</h2><div class="btns"><input type="search" id="aq" placeholder="Tìm người, dự án, thao tác" style="max-width:240px"><button class="btn sm" type="button" id="acsv">${icon("download")}Xuất CSV</button></div></div>
    ${rows.length ? `<div class="tbl-wrap"><table><thead><tr><th>Thời gian</th><th>Người thực hiện</th><th>Dự án</th><th>Thao tác</th><th>Đối tượng</th><th>Chi tiết</th></tr></thead><tbody id="atb">
    ${rows.map(a => `<tr data-s="${esc(noAccent([a.user_name, a.project_code, actionLabel(a.action), a.target, a.detail].join(" ")))}"><td class="small" style="white-space:nowrap">${fmtDT(a.at)}</td><td class="small">${esc(a.user_name || "—")}</td><td class="small">${a.project_id ? `<a href="#/du-an/${a.project_id}">${esc(a.project_code || a.project_id)}</a>` : "—"}</td><td class="small">${esc(actionLabel(a.action))}</td><td class="small">${esc(a.target)}</td><td class="small muted">${esc(String(a.detail || "").slice(0, 200))}</td></tr>`).join("")}</tbody></table></div>` : '<div class="empty">Chưa có thao tác nào.</div>'}</div>`;
  if ($("#aq", box)) $("#aq", box).oninput = e => { const s = noAccent(e.target.value.trim()); $$("#atb tr", box).forEach(tr => { tr.hidden = !!s && !tr.dataset.s.includes(s); }); };
  $("#acsv", box).onclick = () => download(`NhatKyHeThong_${new Date().toISOString().slice(0, 10)}.csv`, new Blob([csv([["Thời gian", "Người thực hiện", "Dự án", "Thao tác", "Mã thao tác", "Đối tượng", "Chi tiết"], ...rows.map(a => [fmtDT(a.at), a.user_name, a.project_code, actionLabel(a.action), a.action, a.target, a.detail])])], { type: "text/csv;charset=utf-8" }));
}

/* ---------- Sao lưu ---------- */
function backupTab(box) {
  box.innerHTML = `<div class="grid-2">
    <div class="card"><h3>${icon("download")}Tải bản sao cơ sở dữ liệu</h3>
      <p class="small">Bản chụp nhất quán của toàn bộ dữ liệu quản lý (người dùng, dự án, thư mục, danh mục tệp, vấn đề, checklist, nghiệm thu, nhật ký), dạng tệp SQLite. Không gồm nội dung các tệp hồ sơ.</p>
      <div class="note warn small">Tệp sao lưu chứa thông tin tài khoản (mật khẩu đã băm) và toàn bộ dữ liệu dự án: lưu ở nơi an toàn, không gửi qua kênh công khai.</div>
      <div class="btns" style="margin-top:10px"><button class="btn primary" type="button" id="bdb">${icon("download")}Tải bản sao .sqlite</button></div></div>
    <div class="card"><h3>${icon("folder")}Sao lưu trọn bộ trên máy chủ</h3>
      <p class="small">Toàn bộ dữ liệu nằm trong thư mục <code>data/</code> (gắn vào container Docker). Sao lưu định kỳ bằng cách chép thư mục này sang ổ khác hoặc kho lưu trữ đám mây:</p>
      <pre class="small" style="background:var(--alt);padding:12px;overflow:auto;border:1px solid var(--border)">cd /opt/kgx-qlda
docker compose stop
tar czf kgx-qlda-$(date +%F).tar.gz data
docker compose start</pre>
      <p class="small">Khôi phục: dừng ứng dụng, giải nén vào <code>data/</code>, khởi động lại. Chi tiết trong README, mục Sao lưu và khôi phục.</p></div></div>`;
  $("#bdb", box).onclick = e => {
    const a = document.createElement("a"); a.href = "/api/admin/backup"; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove();
    toast("Đang tạo bản sao, trình duyệt sẽ tải về sau giây lát");
    e.currentTarget.blur();
  };
}

