"use strict";
/* Xác thực: băm mật khẩu scrypt, phiên lưu trong SQLite, cookie HttpOnly, chống CSRF bằng header riêng, giới hạn tần suất đăng nhập */
const crypto = require("node:crypto");

const SCRYPT = { N: 16384, r: 8, p: 1, len: 64 };
const COOKIE = "kgx_sid";

function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const h = crypto.scryptSync(String(pw), salt, SCRYPT.len, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p });
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString("base64")}$${h.toString("base64")}`;
}
function verifyPassword(pw, stored) {
  const parts = String(stored || "").split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [, N, r, p, salt, hash] = parts;
  const want = Buffer.from(hash, "base64");
  const got = crypto.scryptSync(String(pw), Buffer.from(salt, "base64"), want.length, { N: +N, r: +r, p: +p });
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}
const DUMMY_HASH = hashPassword(crypto.randomBytes(12).toString("hex"));

function parseCookies(header) {
  const out = {};
  String(header || "").split(";").forEach(part => {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

function passwordProblem(pw) {
  pw = String(pw || "");
  if (pw.length < 8) return "Mật khẩu cần ít nhất 8 ký tự";
  if (pw.length > 200) return "Mật khẩu quá dài";
  if (!/[A-Za-zÀ-ỹ]/.test(pw) || !/\d/.test(pw)) return "Mật khẩu cần có cả chữ và số";
  return "";
}

function createAuth(db, opts = {}) {
  const sessionHours = opts.sessionHours || 168;
  const attempts = new Map(); // khóa: ip|email → {n, until}
  const WINDOW = 15 * 60 * 1000, MAX = 5;

  function rateKey(req, email) { return `${req.ip}|${String(email || "").toLowerCase()}`; }
  function blocked(req, email) {
    const a = attempts.get(rateKey(req, email));
    if (!a) return 0;
    if (Date.now() > a.until) { attempts.delete(rateKey(req, email)); return 0; }
    return a.n >= MAX ? Math.ceil((a.until - Date.now()) / 60000) : 0;
  }
  function fail(req, email) {
    const k = rateKey(req, email), a = attempts.get(k);
    if (!a || Date.now() > a.until) attempts.set(k, { n: 1, until: Date.now() + WINDOW });
    else a.n++;
  }

  function cookieOpts(req) {
    const secure = opts.cookieSecure === "true" || (opts.cookieSecure !== "false" && req.secure);
    return `Path=/; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
  }

  function startSession(req, res, userId) {
    const id = crypto.randomBytes(32).toString("base64url");
    const exp = new Date(Date.now() + sessionHours * 3600 * 1000).toISOString();
    db.prepare("INSERT INTO sessions(id, user_id, expires_at, ip, ua) VALUES(?,?,?,?,?)").run(id, userId, exp, String(req.ip || ""), String(req.get("user-agent") || "").slice(0, 200));
    db.prepare("UPDATE users SET last_login = datetime('now') WHERE id = ?").run(userId);
    res.setHeader("Set-Cookie", `${COOKIE}=${id}; ${cookieOpts(req)}; Max-Age=${sessionHours * 3600}`);
    return id;
  }
  function endSession(req, res) {
    const sid = parseCookies(req.headers.cookie)[COOKIE];
    if (sid) db.prepare("DELETE FROM sessions WHERE id = ?").run(sid);
    res.setHeader("Set-Cookie", `${COOKIE}=; ${cookieOpts(req)}; Max-Age=0`);
  }

  /* Gắn req.user nếu phiên hợp lệ */
  function loadUser(req, _res, next) {
    const sid = parseCookies(req.headers.cookie)[COOKIE];
    req.user = null;
    if (sid) {
      const u = db.prepare(`SELECT u.id, u.email, u.name, u.phone, u.org, u.role, u.discipline, u.active, s.id AS sid
        FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.expires_at > ? AND u.active = 1`).get(sid, new Date().toISOString());
      if (u) req.user = u;
    }
    next();
  }
  function requireAuth(req, res, next) {
    if (!req.user) return res.status(401).json({ error: "Cần đăng nhập" });
    next();
  }
  function requireRole(...roles) {
    return (req, res, next) => {
      if (!req.user) return res.status(401).json({ error: "Cần đăng nhập" });
      if (!roles.includes(req.user.role)) return res.status(403).json({ error: "Tài khoản không có quyền thực hiện thao tác này" });
      next();
    };
  }
  /* Yêu cầu ghi phải có header X-KGX: 1 (trình duyệt không gửi header này từ trang khác nếu không qua CORS) */
  function csrf(req, res, next) {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
    if (req.get("x-kgx") !== "1") return res.status(403).json({ error: "Thiếu header bảo vệ yêu cầu" });
    next();
  }

  function login(req, res) {
    const email = String((req.body || {}).email || "").trim(), pw = String((req.body || {}).password || "");
    const wait = blocked(req, email);
    if (wait) return res.status(429).json({ error: `Đăng nhập sai quá nhiều lần. Thử lại sau ${wait} phút.` });
    const u = db.prepare("SELECT id, pass_hash, active FROM users WHERE email = ?").get(email);
    const ok = verifyPassword(pw, u ? u.pass_hash : DUMMY_HASH);
    if (!u || !ok || !u.active) { fail(req, email); return res.status(401).json({ error: "Email hoặc mật khẩu không đúng" }); }
    attempts.delete(rateKey(req, email));
    db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(new Date().toISOString());
    startSession(req, res, u.id);
    res.json({ ok: true });
  }

  return { loadUser, requireAuth, requireRole, csrf, login, startSession, endSession };
}

module.exports = { createAuth, hashPassword, verifyPassword, passwordProblem, parseCookies, COOKIE };
