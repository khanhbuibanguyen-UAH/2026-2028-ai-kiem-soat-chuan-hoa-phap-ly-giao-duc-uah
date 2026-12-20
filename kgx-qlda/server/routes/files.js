"use strict";
/* Tệp hồ sơ: tải lên theo luồng (không giữ trong RAM), SHA-256, đọc phiên bản từ đầu tệp, tải về, trạng thái CDE */
const express = require("express");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const { pipeline } = require("node:stream/promises");
const busboy = require("busboy");
const S = require("../seed");
const { projectContext, can, deny, bad, notFound, audit, HttpError } = require("../perm");
const { str, text, int, oneOf, safeName, extOf, disposition, json } = require("../util");

const DWG_VER = { AC1015: "AutoCAD 2000", AC1018: "AutoCAD 2004", AC1021: "AutoCAD 2007", AC1024: "AutoCAD 2010", AC1027: "AutoCAD 2013", AC1032: "AutoCAD 2018+" };

/* Đọc đầu tệp trên máy chủ để có thông tin không phụ thuộc trình duyệt */
async function sniff(file, ext) {
  const fh = await fsp.open(file, "r");
  try {
    const buf = Buffer.alloc(64);
    const { bytesRead } = await fh.read(buf, 0, 64, 0);
    const head = buf.subarray(0, bytesRead).toString("latin1");
    const out = {};
    if (ext === "dwg" && /^AC10\d\d/.test(head)) { const v = head.slice(0, 6); out.acadver = DWG_VER[v] ? `${DWG_VER[v]} (${v})` : v; }
    if (head.startsWith("%PDF-")) out.pdfver = head.slice(5, 8);
    if (head.startsWith("PK\u0003\u0004")) out.zip = true;
    if (head.startsWith("\u00D0\u00CF\u0011\u00E0")) out.ole = true;
    return out;
  } finally { await fh.close(); }
}

module.exports = function filesRouter({ db, dataDir, maxUploadMB }) {
  const r = express.Router();
  const fileCtx = (req, id) => {
    const f = db.prepare("SELECT * FROM files WHERE id = ?").get(id);
    if (!f) throw notFound("Không tìm thấy tệp");
    const ctx = projectContext(db, req.user, f.project_id);
    if (!can.viewFile(ctx, f)) throw notFound("Không tìm thấy tệp");
    const folder = db.prepare("SELECT * FROM folders WHERE id = ?").get(f.folder_id);
    return { f, ctx, folder };
  };
  const limitMB = () => {
    const s = db.prepare("SELECT value FROM settings WHERE key = 'max_upload_mb'").get();
    const v = s && parseInt(s.value, 10);
    return v > 0 ? Math.min(v, maxUploadMB) : maxUploadMB;
  };
  const shape = f => ({ ...f, meta: json(f.meta_json, {}), meta_json: undefined });

  r.get("/projects/:pid/files", (req, res) => {
    const ctx = projectContext(db, req.user, int(req.params.pid));
    const fid = int(req.query.folder_id);
    let sql = `SELECT f.*, u.name AS uploader FROM files f LEFT JOIN users u ON u.id = f.uploaded_by WHERE f.project_id = ?`;
    const args = [ctx.project.id];
    if (fid) {
      const ids = [fid]; for (let i = 0; i < ids.length && ids.length < 500; i++) db.prepare("SELECT id FROM folders WHERE parent_id = ? AND project_id = ?").all(ids[i], ctx.project.id).forEach(x => ids.push(x.id));
      sql += ` AND f.folder_id IN (${ids.map(() => "?").join(",")})`; args.push(...ids);
    }
    if (ctx.role === "owner") sql += " AND f.cde_status = 'published'";
    sql += " ORDER BY f.uploaded_at DESC, f.id DESC LIMIT 5000";
    res.json(db.prepare(sql).all(...args).map(shape));
  });

  /* Kiểm tra trùng theo SHA-256 trước khi tải lên */
  r.post("/projects/:pid/files/dupcheck", (req, res) => {
    const ctx = projectContext(db, req.user, int(req.params.pid));
    const shas = [...new Set(((req.body || {}).shas || []).map(s => str(s, 80)).filter(s => /^[a-f0-9]{64}$/.test(s)))].slice(0, 2000);
    if (!shas.length) return res.json([]);
    const rows = db.prepare(`SELECT f.id, f.name, f.sha256, f.revision, f.cde_status, d.name AS folder FROM files f JOIN folders d ON d.id = f.folder_id
      WHERE f.project_id = ? AND f.sha256 IN (${shas.map(() => "?").join(",")})`).all(ctx.project.id, ...shas);
    res.json(ctx.role === "owner" ? rows.filter(x => x.cde_status === "published") : rows);
  });

  r.post("/projects/:pid/folders/:fid/upload", async (req, res) => {
    const ctx = projectContext(db, req.user, int(req.params.pid));
    const folder = db.prepare("SELECT * FROM folders WHERE id = ? AND project_id = ?").get(int(req.params.fid), ctx.project.id);
    if (!folder) throw notFound("Không tìm thấy thư mục");
    if (!can.upload(ctx, folder)) throw deny(`Tài khoản không được tải lên thư mục "${folder.name}"`);
    const maxBytes = limitMB() * 1048576;
    const tmpDir = path.join(dataDir, "tmp"), dir = path.join(dataDir, "files", String(ctx.project.id));
    await fsp.mkdir(tmpDir, { recursive: true }); await fsp.mkdir(dir, { recursive: true });

    const result = await new Promise((resolve, reject) => {
      let bb;
      try { bb = busboy({ headers: req.headers, defParamCharset: "utf8", limits: { files: 1, fields: 10, fieldSize: 256 * 1024, fileSize: maxBytes } }); }
      catch { return reject(new HttpError(400, "Yêu cầu tải lên không hợp lệ")); }
      let meta = {}, got = null, writing = null, failed = null;
      bb.on("field", (name, val) => { if (name === "meta") meta = json(val, {}); });
      bb.on("file", (_name, stream, info) => {
        const tmp = path.join(tmpDir, crypto.randomUUID());
        const hash = crypto.createHash("sha256");
        got = { tmp, filename: info.filename, mime: info.mimeType, size: 0, truncated: false, hash };
        stream.on("data", d => { hash.update(d); got.size += d.length; });
        stream.on("limit", () => { got.truncated = true; });
        writing = pipeline(stream, fs.createWriteStream(tmp)).catch(e => { failed = e; });
      });
      bb.on("error", e => reject(new HttpError(400, "Lỗi khi nhận tệp: " + e.message)));
      bb.on("close", async () => {
        try {
          if (writing) await writing;
          if (!got) return reject(new HttpError(400, "Không có tệp"));
          if (failed) { await fsp.rm(got.tmp, { force: true }); return reject(new HttpError(500, "Không ghi được tệp")); }
          if (got.truncated) { await fsp.rm(got.tmp, { force: true }); return reject(new HttpError(413, `Tệp vượt giới hạn ${limitMB()} MB`)); }
          resolve({ ...got, meta });
        } catch (e) { reject(e); }
      });
      req.on("aborted", () => reject(new HttpError(400, "Tải lên bị hủy")));
      req.pipe(bb);
    });

    const name = safeName(str(result.meta.name, 255) || result.filename);
    const ext = extOf(name), kind = S.KIND_BY_EXT[ext] || "other", sha = result.hash.digest("hex");
    const storage = path.join(String(ctx.project.id), crypto.randomUUID());
    await fsp.rename(result.tmp, path.join(dataDir, "files", storage));
    let clientMeta = result.meta.meta && typeof result.meta.meta === "object" ? result.meta.meta : {};
    if (JSON.stringify(clientMeta).length > 64 * 1024) clientMeta = { note: "Siêu dữ liệu quá lớn, đã bỏ" };
    const serverMeta = await sniff(path.join(dataDir, "files", storage), ext).catch(() => ({}));
    const metaAll = { ...clientMeta, ...serverMeta };
    if (result.meta.client_sha && result.meta.client_sha !== sha) metaAll.sha_mismatch = true;
    const disc = str(result.meta.discipline, 10) || folder.discipline || ctx.disc || "";
    const dup = db.prepare("SELECT id, name FROM files WHERE project_id = ? AND sha256 = ? LIMIT 1").get(ctx.project.id, sha);
    const info = db.prepare(`INSERT INTO files(project_id, folder_id, name, rel_path, ext, kind, mime, size, sha256, storage, discipline, revision, cde_status, meta_json, note, uploaded_by)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(ctx.project.id, folder.id, name, str(result.meta.rel_path, 600), ext, kind, str(result.mime, 120), result.size, sha, storage,
      disc, str(result.meta.revision, 20), "wip", JSON.stringify(metaAll), text(result.meta.note, 1000), req.user.id);
    db.prepare("UPDATE projects SET updated_at = datetime('now') WHERE id = ?").run(ctx.project.id);
    audit(db, req.user.id, ctx.project.id, "file.upload", name, `${folder.code || folder.name} · ${result.size} B`);
    res.status(201).json({ id: Number(info.lastInsertRowid), sha256: sha, size: result.size, duplicate_of: dup || null });
  });

  r.get("/files/:id", (req, res) => {
    const { f } = fileCtx(req, int(req.params.id));
    res.json(shape(f));
  });

  r.patch("/files/:id", (req, res) => {
    const { f, ctx, folder } = fileCtx(req, int(req.params.id));
    if (!can.editFile(ctx, req.user, f, folder)) throw deny("Không sửa được tệp này (tệp đã phát hành chỉ Quản lý dự án sửa)");
    const b = req.body || {}, up = { revision: f.revision, cde_status: f.cde_status, folder_id: f.folder_id, note: f.note, discipline: f.discipline, supersedes_id: f.supersedes_id };
    if (b.revision !== undefined) up.revision = str(b.revision, 20);
    if (b.note !== undefined) up.note = text(b.note, 1000);
    if (b.discipline !== undefined) up.discipline = str(b.discipline, 10);
    if (b.cde_status !== undefined) {
      up.cde_status = oneOf(b.cde_status, S.CDE_STATUS);
      if ((up.cde_status === "published" || f.cde_status === "published") && up.cde_status !== f.cde_status && !can.publishFile(ctx)) throw deny("Chỉ Quản lý dự án được phát hành hoặc thu hồi phát hành");
    }
    if (b.folder_id !== undefined) {
      const to = db.prepare("SELECT * FROM folders WHERE id = ? AND project_id = ?").get(int(b.folder_id), f.project_id);
      if (!to) throw bad("Thư mục đích không hợp lệ");
      if (!can.upload(ctx, to)) throw deny(`Không được chuyển tệp vào "${to.name}"`);
      up.folder_id = to.id;
    }
    if (b.supersedes_id !== undefined) {
      const sid = int(b.supersedes_id);
      if (sid) { const s = db.prepare("SELECT id FROM files WHERE id = ? AND project_id = ?").get(sid, f.project_id); if (!s || sid === f.id) throw bad("Tệp được thay thế không hợp lệ"); }
      up.supersedes_id = sid || null;
    }
    db.prepare("UPDATE files SET revision=?, cde_status=?, folder_id=?, note=?, discipline=?, supersedes_id=? WHERE id=?")
      .run(up.revision, up.cde_status, up.folder_id, up.note, up.discipline, up.supersedes_id, f.id);
    /* Phát hành bản mới thì bản bị thay thế chuyển sang Lưu trữ */
    if (up.cde_status === "published" && up.supersedes_id) db.prepare("UPDATE files SET cde_status = 'archived' WHERE id = ? AND cde_status <> 'archived'").run(up.supersedes_id);
    audit(db, req.user.id, f.project_id, "file.update", f.name, Object.keys(b).map(k => `${k}=${String(b[k]).slice(0, 40)}`).join(", "));
    res.json({ ok: true });
  });

  r.delete("/files/:id", async (req, res) => {
    const { f, ctx, folder } = fileCtx(req, int(req.params.id));
    if (!can.editFile(ctx, req.user, f, folder)) throw deny("Không xóa được tệp này");
    db.prepare("DELETE FROM files WHERE id = ?").run(f.id);
    await fsp.rm(path.join(dataDir, "files", f.storage), { force: true });
    audit(db, req.user.id, f.project_id, "file.delete", f.name);
    res.json({ ok: true });
  });

  r.get("/files/:id/download", (req, res) => {
    const { f } = fileCtx(req, int(req.params.id));
    const abs = path.join(dataDir, "files", f.storage);
    if (!fs.existsSync(abs)) throw notFound("Tệp không còn trên máy chủ");
    const inline = req.query.inline === "1" && S.INLINE_MIME[f.ext];
    res.setHeader("Content-Disposition", disposition(f.name, !!inline));
    res.setHeader("Content-Type", inline ? S.INLINE_MIME[f.ext] : "application/octet-stream");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    if (inline && f.ext !== "pdf") res.setHeader("Content-Security-Policy", "sandbox; default-src 'none'; img-src 'self'");
    res.sendFile(abs, { dotfiles: "allow", headers: {} }, err => { if (err && !res.headersSent) res.status(500).end(); });
  });

  return r;
};
