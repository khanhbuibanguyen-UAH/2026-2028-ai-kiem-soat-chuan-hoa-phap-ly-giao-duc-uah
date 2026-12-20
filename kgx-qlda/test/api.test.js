"use strict";
/* Kiểm thử API: khởi tạo quản trị, đăng nhập, giới hạn tần suất, CSRF, phân quyền theo dự án, tải lên/tải về, cổng giai đoạn */
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { createApp } = require("../server/index.js");

let server, base, dataDir, app;
const SETUP = "ma-cai-dat-thu-nghiem";

/* Phiên làm việc đơn giản: giữ cookie, tự gắn header chống CSRF */
function client() {
  let cookie = "";
  async function call(method, url, body, { raw = false, headers = {}, csrf = true } = {}) {
    const h = { ...headers };
    if (cookie) h.cookie = cookie;
    if (csrf && method !== "GET") h["x-kgx"] = "1";
    let payload = body;
    if (body !== undefined && !(body instanceof FormData)) { h["content-type"] = "application/json"; payload = JSON.stringify(body); }
    const r = await fetch(base + url, { method, headers: h, body: payload, redirect: "manual" });
    const sc = r.headers.get("set-cookie");
    if (sc) { const m = /kgx_sid=([^;]*)/.exec(sc); if (m) cookie = m[1] ? `kgx_sid=${m[1]}` : ""; }
    if (raw) return r;
    const t = await r.text();
    let data = null; try { data = t ? JSON.parse(t) : null; } catch { data = t; }
    return { status: r.status, data, headers: r.headers };
  }
  return {
    get: (u, o) => call("GET", u, undefined, o), post: (u, b, o) => call("POST", u, b, o),
    patch: (u, b, o) => call("PATCH", u, b, o), del: (u, o) => call("DELETE", u, undefined, o),
    login: (email, password) => call("POST", "/api/auth/login", { email, password })
  };
}
const admin = client();
const sha = buf => crypto.createHash("sha256").update(buf).digest("hex");
function form(meta, name, buf) {
  const fd = new FormData();
  fd.append("meta", JSON.stringify(meta));
  fd.append("file", new Blob([buf]), name);
  return fd;
}

before(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "kgx-test-"));
  app = createApp({ dataDir, quiet: true, setupToken: SETUP });
  await new Promise(ok => { server = app.listen(0, "127.0.0.1", ok); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise(ok => server.close(ok));
  app.locals.db.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

let pid, folders, users = {};

test("khởi tạo quản trị bằng mã cài đặt một lần", async () => {
  const info = await admin.get("/api/public/info");
  assert.equal(info.data.needsSetup, true);
  assert.equal((await admin.get("/api/auth/me")).data, null);
  const wrong = await admin.post("/api/setup", { token: "sai", email: "admin@kgx.test", name: "Quản trị", password: "Admin-2026" });
  assert.equal(wrong.status, 403);
  const weak = await admin.post("/api/setup", { token: SETUP, email: "admin@kgx.test", name: "Quản trị", password: "ngan" });
  assert.equal(weak.status, 400);
  const ok = await admin.post("/api/setup", { token: SETUP, email: "admin@kgx.test", name: "Quản trị", password: "Admin-2026" });
  assert.equal(ok.status, 201);
  assert.equal((await admin.get("/api/auth/me")).data.role, "admin");
  const again = await client().post("/api/setup", { token: SETUP, email: "x@kgx.test", name: "X", password: "Admin-2026" });
  assert.equal(again.status, 403, "không khởi tạo lại được khi đã có tài khoản");
});

test("yêu cầu ghi thiếu header chống CSRF bị từ chối", async () => {
  const r = await admin.post("/api/projects", { name: "Không có header" }, { csrf: false });
  assert.equal(r.status, 403);
});

test("đăng nhập sai nhiều lần bị giới hạn tần suất", async () => {
  const c = client();
  for (let i = 0; i < 5; i++) assert.equal((await c.login("admin@kgx.test", "Sai-mat-khau1")).status, 401);
  assert.equal((await c.login("admin@kgx.test", "Admin-2026")).status, 429, "đúng mật khẩu vẫn bị chặn trong thời gian khóa");
});

test("tạo người dùng theo vai trò", async () => {
  for (const [k, role, discipline] of [["pm", "pm", ""], ["lead", "lead", "KC"], ["qaqc", "qaqc", ""], ["owner", "owner", ""], ["out", "pm", ""]]) {
    const r = await admin.post("/api/users", { email: `${k}@kgx.test`, name: `Người ${k}`, role, discipline, password: "Matkhau-2026" });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    users[k] = { id: r.data.id, c: client() };
    assert.equal((await users[k].c.login(`${k}@kgx.test`, "Matkhau-2026")).status, 200);
  }
  assert.equal((await users.pm.c.get("/api/users")).status, 403, "chỉ Quản trị xem danh sách người dùng");
});

test("tạo dự án sinh đủ 14 thư mục và checklist", async () => {
  assert.equal((await users.lead.c.post("/api/projects", { name: "Chủ trì không được tạo" })).status, 403);
  const r = await users.pm.c.post("/api/projects", { code: "KGX-T-01", name: "Dự án thử", contract_value: 1000000000 });
  assert.equal(r.status, 201);
  pid = r.data.id;
  const P = (await users.pm.c.get(`/api/projects/${pid}`)).data;
  const roots = P.folders.filter(f => !f.parent_id);
  assert.equal(roots.length, 14);
  assert.deepEqual(roots.map(f => f.code), ["00", "01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12", "13"]);
  assert.equal(P.myRole, "pm", "người tạo là Quản lý dự án của dự án");
  folders = Object.fromEntries(roots.map(f => [f.code, f.id]));
  for (const kind of ["gate", "itp", "handover"]) {
    const items = (await users.pm.c.get(`/api/projects/${pid}/checklists?kind=${kind}`)).data;
    assert.ok(items.length > 0, `có checklist ${kind}`);
  }
  for (const [k, project_role, discipline] of [["lead", "lead", "KC"], ["qaqc", "qaqc", ""], ["owner", "owner", ""]]) {
    const m = await users.pm.c.post(`/api/projects/${pid}/members`, { user_id: users[k].id, project_role, discipline });
    assert.ok(m.status < 300, JSON.stringify(m.data));
  }
});

test("người ngoài dự án không xem được dự án", async () => {
  assert.equal((await users.out.c.get(`/api/projects/${pid}`)).status, 403);
  assert.equal((await users.out.c.get(`/api/projects/${pid}/files`)).status, 403);
  const list = (await users.out.c.get("/api/projects")).data;
  assert.equal(list.length, 0);
});

let fileId;
const pdf = Buffer.from("%PDF-1.4\n% thử nghiệm KGX\n" + "x".repeat(5000));
test("tải lên, tải về khớp SHA-256; cảnh báo trùng nội dung", async () => {
  const up = await users.lead.c.post(`/api/projects/${pid}/folders/${folders["03"]}/upload`, form({ name: "KC-01.pdf", revision: "Rev A", client_sha: sha(pdf) }, "KC-01.pdf", pdf));
  assert.equal(up.status, 201, JSON.stringify(up.data));
  assert.equal(up.data.sha256, sha(pdf));
  assert.equal(up.data.duplicate_of, null);
  fileId = up.data.id;
  const r = await users.lead.c.get(`/api/files/${fileId}/download`, { raw: true });
  assert.equal(r.status, 200);
  assert.match(r.headers.get("content-disposition"), /^attachment/);
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
  assert.equal(sha(Buffer.from(await r.arrayBuffer())), sha(pdf));
  const dup = await users.pm.c.post(`/api/projects/${pid}/files/dupcheck`, { shas: [sha(pdf)] });
  assert.equal(dup.data.length, 1);
  const again = await users.pm.c.post(`/api/projects/${pid}/folders/${folders["09"]}/upload`, form({ name: "ban-sao.pdf" }, "ban-sao.pdf", pdf));
  assert.equal(again.status, 201);
  assert.equal(again.data.duplicate_of.id, fileId);
});

test("chủ trì bộ môn chỉ tải lên thư mục bộ môn mình và thư mục chung", async () => {
  const no = await users.lead.c.post(`/api/projects/${pid}/folders/${folders["02"]}/upload`, form({ name: "a.dxf" }, "a.dxf", Buffer.from("0\nEOF\n")));
  assert.equal(no.status, 403);
  const yes = await users.lead.c.post(`/api/projects/${pid}/folders/${folders["09"]}/upload`, form({ name: "rfi.txt" }, "rfi.txt", Buffer.from("RFI 01")));
  assert.equal(yes.status, 201);
  const owner = await users.owner.c.post(`/api/projects/${pid}/folders/${folders["13"]}/upload`, form({ name: "o.txt" }, "o.txt", Buffer.from("o")));
  assert.equal(owner.status, 403, "chủ đầu tư chỉ xem");
});

test("chủ đầu tư chỉ thấy tệp đã phát hành; chỉ Quản lý dự án được phát hành", async () => {
  let seen = (await users.owner.c.get(`/api/projects/${pid}/files`)).data;
  assert.equal(seen.length, 0);
  assert.equal((await users.owner.c.get(`/api/files/${fileId}/download`, { raw: true })).status, 404);
  assert.equal((await users.lead.c.patch(`/api/files/${fileId}`, { cde_status: "published" })).status, 403);
  assert.equal((await users.pm.c.patch(`/api/files/${fileId}`, { cde_status: "published" })).status, 200);
  seen = (await users.owner.c.get(`/api/projects/${pid}/files`)).data;
  assert.deepEqual(seen.map(f => f.id), [fileId]);
  assert.equal((await users.owner.c.get(`/api/files/${fileId}/download`, { raw: true })).status, 200);
});

test("vấn đề: mã tự sinh, phân quyền tạo và cập nhật", async () => {
  const r = await users.lead.c.post(`/api/projects/${pid}/issues`, { type: "clash", title: "Ống gió va chạm dầm trục 3", err: "E2", disc_a: "NT", disc_b: "HV", severity: "high" });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const i = (await users.pm.c.get(`/api/issues/${r.data.id}`)).data;
  assert.equal(i.code, "KGX-T-01-XD-001");
  assert.equal((await users.owner.c.post(`/api/projects/${pid}/issues`, { type: "clash", title: "Chủ đầu tư không tạo xung đột" })).status, 403);
  assert.equal((await users.qaqc.c.patch(`/api/issues/${r.data.id}`, { boq_vnd: 5 })).status, 403, "không phải người tạo, người xử lý");
  const p = await users.pm.c.patch(`/api/issues/${r.data.id}`, { boq_vnd: 141570000, delay_days: 12, calc: { ngay: 12 } });
  assert.equal(p.status, 200);
  const after = (await users.pm.c.get(`/api/issues/${r.data.id}`)).data;
  assert.equal(after.boq_vnd, 141570000);
  assert.equal(after.title, "Ống gió va chạm dầm trục 3", "cập nhật một phần giữ nguyên các trường khác");
  const ownerList = (await users.owner.c.get(`/api/projects/${pid}/issues`)).data;
  assert.equal(ownerList.length, 0, "chủ đầu tư chỉ xem RFI và thay đổi");
});

test("cổng giai đoạn chặn khi checklist chưa đạt; bỏ qua phải ghi lý do", async () => {
  assert.equal((await users.lead.c.post(`/api/projects/${pid}/phase`, { to: "P1" })).status, 403);
  const blocked = await users.pm.c.post(`/api/projects/${pid}/phase`, { to: "P1" });
  assert.equal(blocked.status, 409);
  assert.ok(blocked.data.missing.length > 0);
  const noReason = await users.pm.c.post(`/api/projects/${pid}/phase`, { to: "P1", force: true, reason: "ngắn" });
  assert.equal(noReason.status, 400);
  const gate = (await users.pm.c.get(`/api/projects/${pid}/checklists?kind=gate&phase=P0`)).data.filter(x => x.required);
  for (const g of gate) assert.equal((await users.qaqc.c.patch(`/api/checklists/${g.id}`, { done: true })).status, 200);
  const ok = await users.pm.c.post(`/api/projects/${pid}/phase`, { to: "P1" });
  assert.equal(ok.status, 200, JSON.stringify(ok.data));
  assert.equal((await users.pm.c.get(`/api/projects/${pid}`)).data.phase, "P1");
  const log = (await users.pm.c.get(`/api/projects/${pid}/phase-log`)).data;
  assert.equal(log[0].to_phase, "P1");
});

test("khóa tài khoản đăng xuất người đó; tệp tĩnh có CSP", async () => {
  assert.equal((await admin.patch(`/api/users/${users.out.id}`, { active: false })).status, 200);
  assert.equal((await users.out.c.get("/api/projects")).status, 401);
  assert.equal((await admin.patch(`/api/users/${(await admin.get("/api/auth/me")).data.id}`, { active: false })).status, 400, "không tự khóa mình");
  const r = await fetch(base + "/");
  assert.match(r.headers.get("content-security-policy"), /script-src 'self'/);
  assert.equal(r.headers.get("x-frame-options"), "SAMEORIGIN");
  const b = await admin.get("/api/admin/backup", { raw: true });
  assert.equal(b.status, 200);
  assert.equal(Buffer.from(await b.arrayBuffer()).subarray(0, 15).toString(), "SQLite format 3");
});
