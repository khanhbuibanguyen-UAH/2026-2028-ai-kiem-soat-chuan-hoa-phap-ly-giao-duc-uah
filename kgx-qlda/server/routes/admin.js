"use strict";
/* Đăng nhập, khởi tạo quản trị lần đầu, người dùng, cài đặt công ty, logo, nhật ký, sao lưu */
const express = require("express");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const busboy = require("busboy");
const S = require("../seed");
const { hashPassword, verifyPassword, passwordProblem } = require("../auth");
const { deny, bad, notFound, audit, HttpError } = require("../perm");
const { str, int, oneOf, required, email, disposition } = require("../util");

function getSettings(db) {
  const out = { ...S.DEFAULT_SETTINGS };
  db.prepare("SELECT key, value FROM settings").all().forEach(r => { if (r.key in out || r.key === "logo") out[r.key] = r.value; });
  return out;
}

module.exports = function adminRouter({ db, dataDir, auth, setup }) {
  const r = express.Router();
  const userOut = u => ({ id: u.id, email: u.email, name: u.name, phone: u.phone, org: u.org, role: u.role, discipline: u.discipline, active: !!u.active, created_at: u.created_at, last_login: u.last_login });

  /* ---- Công khai ---- */
  r.get("/public/info", (_req, res) => {
    const s = getSettings(db);
    res.json({ company: s.company, owner_name: s.owner_name, owner_title: s.owner_title, phones: s.phones, address: s.address, email: s.email, website: s.website, slogan: s.slogan,
      logo: s.logo ? "/api/public/logo" : "", needsSetup: !db.prepare("SELECT 1 FROM users LIMIT 1").get() });
  });
  r.get("/public/logo", (_req, res) => {
    const s = getSettings(db);
    if (!s.logo) throw notFound();
    const abs = path.join(dataDir, s.logo);
    if (!fs.existsSync(abs)) throw notFound();
    const ext = path.extname(abs).slice(1);
    res.setHeader("Content-Type", { svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg" }[ext] || "application/octet-stream");
    res.setHeader("Content-Security-Policy", "sandbox; default-src 'none'; style-src 'unsafe-inline'");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.sendFile(abs);
  });

  /* Khởi tạo tài khoản quản trị đầu tiên bằng mã cài đặt in ra nhật ký máy chủ */
  r.post("/setup", (req, res) => {
    if (db.prepare("SELECT 1 FROM users LIMIT 1").get()) throw deny("Hệ thống đã có tài khoản quản trị");
    const b = req.body || {};
    const tok = Buffer.from(str(b.token, 100)), want = Buffer.from(setup.token || "");
    if (!setup.token || tok.length !== want.length || !crypto.timingSafeEqual(tok, want)) throw deny("Mã cài đặt không đúng (xem nhật ký khởi động máy chủ)");
    const pp = passwordProblem(b.password); if (pp) throw bad(pp);
    const info = db.prepare("INSERT INTO users(email, name, phone, role, pass_hash) VALUES(?,?,?,?,?)").run(email(b.email), required(str(b.name, 120), "họ tên"), str(b.phone, 40), "admin", hashPassword(b.password));
    setup.token = "";
    audit(db, Number(info.lastInsertRowid), null, "setup.admin", str(b.email, 200));
    auth.startSession(req, res, Number(info.lastInsertRowid));
    res.status(201).json({ ok: true });
  });

  r.post("/auth/login", auth.login);
  r.post("/auth/logout", (req, res) => { auth.endSession(req, res); res.json({ ok: true }); });
  r.get("/auth/me", (req, res) => {
    if (!req.user) return res.json(null); // chưa đăng nhập: trả null, không báo lỗi
    const u = req.user;
    res.json({ id: u.id, email: u.email, name: u.name, phone: u.phone, org: u.org, role: u.role, discipline: u.discipline });
  });

  /* ---- Cần đăng nhập ---- */
  r.use(auth.requireAuth);
  r.get("/meta", (_req, res) => res.json(S.meta()));

  r.post("/auth/password", (req, res) => {
    const b = req.body || {};
    const u = db.prepare("SELECT pass_hash FROM users WHERE id = ?").get(req.user.id);
    if (!verifyPassword(String(b.current || ""), u.pass_hash)) throw bad("Mật khẩu hiện tại không đúng");
    const pp = passwordProblem(b.next); if (pp) throw bad(pp);
    db.prepare("UPDATE users SET pass_hash = ? WHERE id = ?").run(hashPassword(b.next), req.user.id);
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND id <> ?").run(req.user.id, req.user.sid);
    audit(db, req.user.id, null, "user.password", req.user.email);
    res.json({ ok: true });
  });

  /* Danh bạ để thêm thành viên dự án (Quản trị, Quản lý dự án) */
  r.get("/users/directory", (req, res) => {
    if (!["admin", "pm"].includes(req.user.role)) throw deny();
    res.json(db.prepare("SELECT id, name, email, org, role, discipline FROM users WHERE active = 1 ORDER BY name").all());
  });

  r.get("/users", auth.requireRole("admin"), (_req, res) => res.json(db.prepare("SELECT * FROM users ORDER BY active DESC, role, name").all().map(userOut)));
  r.post("/users", auth.requireRole("admin"), (req, res) => {
    const b = req.body || {};
    const pp = passwordProblem(b.password); if (pp) throw bad(pp);
    const em = email(b.email);
    if (db.prepare("SELECT 1 FROM users WHERE email = ?").get(em)) throw bad("Email đã có tài khoản");
    const disc = str(b.discipline, 10); if (disc && !S.DISCIPLINES.some(d => d[0] === disc)) throw bad("Bộ môn không hợp lệ");
    const info = db.prepare("INSERT INTO users(email, name, phone, org, role, discipline, pass_hash) VALUES(?,?,?,?,?,?,?)")
      .run(em, required(str(b.name, 120), "họ tên"), str(b.phone, 40), str(b.org, 120), oneOf(b.role, S.ROLES), disc, hashPassword(b.password));
    audit(db, req.user.id, null, "user.create", em, b.role);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });
  r.patch("/users/:id", auth.requireRole("admin"), (req, res) => {
    const u = db.prepare("SELECT * FROM users WHERE id = ?").get(int(req.params.id));
    if (!u) throw notFound();
    const b = req.body || {}, o = { ...u };
    if (b.name !== undefined) o.name = required(str(b.name, 120), "họ tên");
    if (b.phone !== undefined) o.phone = str(b.phone, 40);
    if (b.org !== undefined) o.org = str(b.org, 120);
    if (b.discipline !== undefined) { o.discipline = str(b.discipline, 10); if (o.discipline && !S.DISCIPLINES.some(d => d[0] === o.discipline)) throw bad("Bộ môn không hợp lệ"); }
    if (b.role !== undefined) o.role = oneOf(b.role, S.ROLES);
    if (b.active !== undefined) o.active = b.active ? 1 : 0;
    if (u.id === req.user.id && (o.role !== "admin" || !o.active)) throw bad("Không tự hạ quyền hoặc khóa tài khoản của chính mình");
    if (b.password) { const pp = passwordProblem(b.password); if (pp) throw bad(pp); o.pass_hash = hashPassword(b.password); }
    db.prepare("UPDATE users SET name=?, phone=?, org=?, discipline=?, role=?, active=?, pass_hash=? WHERE id=?").run(o.name, o.phone, o.org, o.discipline, o.role, o.active, o.pass_hash, u.id);
    if (!o.active || b.password) db.prepare("DELETE FROM sessions WHERE user_id = ?").run(u.id);
    audit(db, req.user.id, null, "user.update", u.email, Object.keys(b).filter(k => k !== "password").join(", ") + (b.password ? ", đặt lại mật khẩu" : ""));
    res.json({ ok: true });
  });

  r.get("/admin/settings", auth.requireRole("admin"), (_req, res) => res.json(getSettings(db)));
  r.put("/admin/settings", auth.requireRole("admin"), (req, res) => {
    const b = req.body || {};
    const up = db.prepare("INSERT INTO settings(key, value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value");
    Object.keys(S.DEFAULT_SETTINGS).forEach(k => { if (b[k] !== undefined) up.run(k, str(b[k], 300)); });
    audit(db, req.user.id, null, "settings.update", Object.keys(b).join(", "));
    res.json({ ok: true });
  });

  r.post("/admin/logo", auth.requireRole("admin"), async (req, res) => {
    await fsp.mkdir(path.join(dataDir, "brand"), { recursive: true });
    const saved = await new Promise((resolve, reject) => {
      const bb = busboy({ headers: req.headers, defParamCharset: "utf8", limits: { files: 1, fileSize: 1048576 } });
      let out = null, big = false, writing = null;
      const tmp = path.join(dataDir, "brand", `upload-${crypto.randomUUID()}.tmp`);
      bb.on("file", (_n, stream, info) => {
        const ext = (/\.(svg|png|jpe?g)$/i.exec(info.filename || "") || [])[1];
        if (!ext || out) { stream.resume(); return; }
        out = path.join("brand", "logo." + ext.toLowerCase().replace("jpeg", "jpg"));
        stream.on("limit", () => { big = true; });
        writing = new Promise((ok, ko) => stream.pipe(fs.createWriteStream(tmp)).on("finish", ok).on("error", ko));
      });
      bb.on("close", async () => {
        try {
          if (writing) await writing;
          if (!out) return reject(new HttpError(400, "Chỉ nhận logo .svg, .png, .jpg"));
          if (big) { await fsp.rm(tmp, { force: true }); return reject(new HttpError(413, "Logo tối đa 1 MB")); }
          await fsp.rename(tmp, path.join(dataDir, out));
          resolve(out);
        } catch (e) { await fsp.rm(tmp, { force: true }).catch(() => {}); reject(e); }
      });
      bb.on("error", e => reject(new HttpError(400, e.message)));
      req.pipe(bb);
    });
    db.prepare("INSERT INTO settings(key, value) VALUES('logo', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(saved);
    audit(db, req.user.id, null, "settings.logo", saved);
    res.json({ ok: true });
  });
  r.delete("/admin/logo", auth.requireRole("admin"), (req, res) => {
    db.prepare("DELETE FROM settings WHERE key = 'logo'").run();
    audit(db, req.user.id, null, "settings.logo", "về logo mặc định");
    res.json({ ok: true });
  });

  r.get("/admin/audit", auth.requireRole("admin"), (_req, res) => {
    res.json(db.prepare(`SELECT a.*, u.name AS user_name, p.code AS project_code FROM audit_log a LEFT JOIN users u ON u.id = a.user_id
      LEFT JOIN projects p ON p.id = a.project_id ORDER BY a.id DESC LIMIT 1000`).all());
  });

  /* Sao lưu cơ sở dữ liệu (bản chụp nhất quán bằng VACUUM INTO). Tệp hồ sơ sao lưu bằng cách chép thư mục data/files. */
  r.get("/admin/backup", auth.requireRole("admin"), async (req, res) => {
    const tmp = path.join(dataDir, "tmp", `backup-${Date.now()}.sqlite`);
    await fsp.mkdir(path.dirname(tmp), { recursive: true });
    db.exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
    audit(db, req.user.id, null, "backup.download", path.basename(tmp));
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
    res.setHeader("Content-Disposition", disposition(`kgx-qlda-${stamp}.sqlite`, false));
    res.setHeader("Content-Type", "application/octet-stream");
    res.sendFile(tmp, err => { fs.rm(tmp, { force: true }, () => {}); if (err && !res.headersSent) res.status(500).end(); });
  });

  return r;
};
module.exports.getSettings = getSettings;
