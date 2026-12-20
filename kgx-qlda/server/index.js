"use strict";
/* Máy chủ KGX – Quản lý dự án, kiểm soát liên ngành */
const path = require("node:path");
const fs = require("node:fs");
const crypto = require("node:crypto");
const express = require("express");
const { openDb } = require("./db");
const { createAuth, hashPassword, passwordProblem } = require("./auth");
const { HttpError } = require("./perm");

const ROOT = path.join(__dirname, "..");

function createApp(opts = {}) {
  const dataDir = path.resolve(opts.dataDir || path.join(ROOT, "data"));
  try { fs.mkdirSync(dataDir, { recursive: true }); fs.accessSync(dataDir, fs.constants.W_OK); }
  catch (e) { throw new Error(`Không ghi được vào thư mục dữ liệu ${dataDir} (${e.code}). Kiểm tra quyền thư mục, ví dụ: sudo chown -R 1000:1000 data`); }
  const db = opts.db || openDb(path.join(dataDir, "kgx.sqlite"));
  const maxUploadMB = opts.maxUploadMB || 2048;
  const auth = createAuth(db, { sessionHours: opts.sessionHours || 168, cookieSecure: opts.cookieSecure || "auto" });
  const setup = { token: "" };
  fs.rmSync(path.join(dataDir, "tmp"), { recursive: true, force: true });
  fs.mkdirSync(path.join(dataDir, "files"), { recursive: true });

  /* Tài khoản quản trị đầu tiên: từ biến môi trường, hoặc mã cài đặt một lần in ra nhật ký */
  if (!db.prepare("SELECT 1 FROM users LIMIT 1").get()) {
    if (opts.adminEmail && opts.adminPassword) {
      const pp = passwordProblem(opts.adminPassword);
      if (pp) throw new Error("ADMIN_PASSWORD: " + pp);
      db.prepare("INSERT INTO users(email, name, role, pass_hash) VALUES(?,?,?,?)").run(String(opts.adminEmail).toLowerCase(), opts.adminName || "Quản trị", "admin", hashPassword(opts.adminPassword));
      if (!opts.quiet) console.log(`[kgx] Đã tạo tài khoản quản trị ${opts.adminEmail}`);
    } else {
      setup.token = opts.setupToken || crypto.randomBytes(9).toString("base64url");
      if (!opts.quiet) console.log(`[kgx] Chưa có tài khoản. Mở trang web, chọn "Khởi tạo quản trị" và nhập mã cài đặt: ${setup.token}`);
    }
  }

  const app = express();
  app.disable("x-powered-by");
  if (opts.trustProxy) app.set("trust proxy", opts.trustProxy);
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    if (!res.getHeader("Content-Security-Policy")) res.setHeader("Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; frame-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'");
    next();
  });
  app.use(express.json({ limit: "1mb" }));

  const vend = (url, dir) => app.use(url, express.static(path.join(ROOT, "node_modules", dir), { fallthrough: false, maxAge: "7d", index: false }));
  vend("/vendor/jszip", "jszip/dist");
  vend("/vendor/pdfjs", "pdfjs-dist/build");
  vend("/vendor/montserrat", "@fontsource/montserrat");
  app.use(express.static(path.join(ROOT, "public"), { index: "index.html", maxAge: opts.dev ? 0 : "1h" }));

  const api = express.Router();
  api.use(auth.loadUser, auth.csrf);
  const deps = { db, dataDir, maxUploadMB, auth, setup };
  api.use(require("./routes/admin")(deps));
  api.use(require("./routes/projects")(deps));
  api.use(require("./routes/files")(deps));
  api.use(require("./routes/issues")(deps));
  api.use(require("./routes/qc")(deps));
  api.use((_req, res) => res.status(404).json({ error: "Không có địa chỉ API này" }));
  app.use("/api", api);

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, _next) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Dữ liệu gửi lên không đúng định dạng JSON" });
    if (err.type === "entity.too.large") return res.status(413).json({ error: "Dữ liệu gửi lên quá lớn" });
    if (err.status === 404 && req.path.startsWith("/vendor/")) return res.status(404).end();
    if (/UNIQUE constraint failed/.test(err.message)) return res.status(409).json({ error: "Dữ liệu bị trùng" });
    if (!opts.quiet) console.error("[kgx]", err);
    res.status(500).json({ error: "Lỗi máy chủ" });
  });

  app.locals.db = db;
  app.locals.setup = setup;
  return app;
}

if (require.main === module) {
  const env = process.env;
  const app = createApp({
    dataDir: env.DATA_DIR, maxUploadMB: parseInt(env.MAX_UPLOAD_MB, 10) || 2048, sessionHours: parseInt(env.SESSION_HOURS, 10) || 168,
    cookieSecure: env.COOKIE_SECURE || "auto", trustProxy: env.TRUST_PROXY || "", adminEmail: env.ADMIN_EMAIL, adminPassword: env.ADMIN_PASSWORD,
    adminName: env.ADMIN_NAME, setupToken: env.SETUP_TOKEN, dev: env.NODE_ENV === "development"
  });
  const port = parseInt(env.PORT, 10) || 3000, host = env.HOST || "0.0.0.0";
  const server = app.listen(port, host, () => console.log(`[kgx] Đang chạy tại http://${host === "0.0.0.0" ? "localhost" : host}:${port}`));
  server.requestTimeout = 0; // tải lên tệp lớn
  server.headersTimeout = 120000;
  const stop = () => { server.close(() => { app.locals.db.close(); process.exit(0); }); setTimeout(() => process.exit(0), 5000).unref(); };
  process.on("SIGTERM", stop); process.on("SIGINT", stop);
}

module.exports = { createApp };
