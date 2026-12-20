"use strict";
/* Vấn đề liên ngành: xung đột (clash), RFI, NCR, thay đổi; bình luận */
const express = require("express");
const S = require("../seed");
const { projectContext, can, deny, bad, notFound, audit, visibleProjectIds } = require("../perm");
const { str, text, num, int, date, oneOf, required, json } = require("../util");

const ERR_IDS = Array.from({ length: 11 }, (_, i) => `E${i + 1}`);
const DISC = S.DISCIPLINES.map(d => d[0]);

module.exports = function issuesRouter({ db }) {
  const r = express.Router();
  const shape = i => ({ ...i, file_ids: json(i.file_ids, []), calc: i.calc_json ? json(i.calc_json, null) : null, calc_json: undefined });
  const issueCtx = (req, id) => {
    const i = db.prepare("SELECT * FROM issues WHERE id = ?").get(id);
    if (!i) throw notFound("Không tìm thấy vấn đề");
    const ctx = projectContext(db, req.user, i.project_id);
    if (!can.viewIssue(ctx, i)) throw notFound("Không tìm thấy vấn đề");
    return { i, ctx };
  };
  const SELECT = `SELECT i.*, a.name AS assignee_name, c.name AS creator_name, p.code AS project_code, p.name AS project_name
    FROM issues i JOIN projects p ON p.id = i.project_id LEFT JOIN users a ON a.id = i.assignee_id LEFT JOIN users c ON c.id = i.created_by`;

  function filters(q, ownerOnly) {
    const w = [], a = [];
    if (q.type) { w.push("i.type = ?"); a.push(oneOf(q.type, S.ISSUE_TYPES)); }
    if (q.status === "openall") w.push("i.status <> 'closed'");
    else if (q.status) { w.push("i.status = ?"); a.push(oneOf(q.status, S.ISSUE_STATUS)); }
    if (q.err) { w.push("i.err = ?"); a.push(oneOf(q.err, ERR_IDS)); }
    if (q.disc) { w.push("(i.disc_a = ? OR i.disc_b = ?)"); a.push(q.disc, q.disc); }
    if (q.severity) { w.push("i.severity = ?"); a.push(oneOf(q.severity, S.SEVERITY)); }
    if (ownerOnly) w.push("i.type IN ('change','rfi')");
    return { w, a };
  }

  r.get("/projects/:pid/issues", (req, res) => {
    const ctx = projectContext(db, req.user, int(req.params.pid));
    const { w, a } = filters(req.query, ctx.role === "owner");
    res.json(db.prepare(`${SELECT} WHERE i.project_id = ? ${w.length ? "AND " + w.join(" AND ") : ""} ORDER BY (i.status = 'closed'), i.id DESC LIMIT 3000`).all(ctx.project.id, ...a).map(shape));
  });

  /* Vấn đề trên mọi dự án được xem */
  r.get("/issues", (req, res) => {
    const ids = visibleProjectIds(db, req.user);
    if (!ids.length) return res.json([]);
    const roles = new Map(db.prepare("SELECT project_id, project_role FROM project_members WHERE user_id = ?").all(req.user.id).map(x => [x.project_id, x.project_role]));
    const { w, a } = filters(req.query, false);
    if (req.query.mine === "1") { w.push("i.assignee_id = ?"); a.push(req.user.id); }
    const rows = db.prepare(`${SELECT} WHERE i.project_id IN (${ids.map(() => "?").join(",")}) ${w.length ? "AND " + w.join(" AND ") : ""} ORDER BY (i.status = 'closed'), i.id DESC LIMIT 5000`).all(...ids, ...a);
    res.json(rows.filter(i => req.user.role === "admin" || roles.get(i.project_id) !== "owner" || ["change", "rfi"].includes(i.type)).map(shape));
  });

  function readBody(b, ctx, base) {
    const o = { ...base };
    if (b.title !== undefined) o.title = required(str(b.title, 300), "tiêu đề");
    if (b.description !== undefined) o.description = text(b.description, 8000);
    if (b.location !== undefined) o.location = str(b.location, 300);
    if (b.err !== undefined) o.err = b.err ? oneOf(b.err, ERR_IDS) : "";
    if (b.disc_a !== undefined) o.disc_a = b.disc_a ? oneOf(b.disc_a, DISC) : "";
    if (b.disc_b !== undefined) o.disc_b = b.disc_b ? oneOf(b.disc_b, DISC) : "";
    if (b.severity !== undefined) o.severity = oneOf(b.severity, S.SEVERITY);
    if (b.phase !== undefined) o.phase = b.phase ? oneOf(b.phase, S.PHASES.map(p => p.k)) : "";
    if (b.due_date !== undefined) o.due_date = date(b.due_date);
    if (b.boq_vnd !== undefined) o.boq_vnd = num(b.boq_vnd);
    if (b.delay_days !== undefined) o.delay_days = num(b.delay_days, 0, 100000);
    if (b.fidic !== undefined) o.fidic = str(b.fidic, 300);
    if (b.resolution !== undefined) o.resolution = text(b.resolution, 8000);
    if (b.calc !== undefined) { const s = b.calc ? JSON.stringify(b.calc) : ""; if (s.length > 20000) throw bad("Dữ liệu tính toán quá lớn"); o.calc_json = s; }
    if (b.file_ids !== undefined) {
      const ids = (Array.isArray(b.file_ids) ? b.file_ids : []).map(int).filter(Boolean).slice(0, 50);
      const ok = ids.length ? db.prepare(`SELECT id FROM files WHERE project_id = ? AND id IN (${ids.map(() => "?").join(",")})`).all(ctx.project.id, ...ids).map(x => x.id) : [];
      o.file_ids = JSON.stringify(ok);
    }
    if (b.assignee_id !== undefined) {
      const aid = int(b.assignee_id);
      if (aid && !db.prepare("SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?").get(ctx.project.id, aid)) throw bad("Người xử lý phải là thành viên dự án");
      o.assignee_id = aid || null;
    }
    if (o.disc_a && o.disc_a === o.disc_b) throw bad("Hai bộ môn của xung đột phải khác nhau");
    return o;
  }

  r.post("/projects/:pid/issues", (req, res) => {
    const ctx = projectContext(db, req.user, int(req.params.pid));
    if (!can.createIssue(ctx)) throw deny();
    const b = req.body || {}, type = oneOf(b.type, S.ISSUE_TYPES);
    const o = readBody({ severity: "medium", ...b, title: b.title ?? "" }, ctx, { description: "", location: "", err: "", disc_a: "", disc_b: "", phase: ctx.project.phase, due_date: "", boq_vnd: 0, delay_days: 0, fidic: "", resolution: "", calc_json: "", file_ids: "[]", assignee_id: null });
    const prefix = S.ISSUE_TYPES[type][0];
    const n = db.prepare("SELECT code FROM issues WHERE project_id = ? AND type = ?").all(ctx.project.id, type).reduce((m, x) => Math.max(m, parseInt(x.code.split("-").pop(), 10) || 0), 0) + 1;
    const code = `${ctx.project.code}-${prefix}-${String(n).padStart(3, "0")}`;
    const info = db.prepare(`INSERT INTO issues(project_id, code, type, err, disc_a, disc_b, title, description, location, severity, phase, assignee_id, due_date, boq_vnd, delay_days, fidic, calc_json, file_ids, resolution, created_by)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(ctx.project.id, code, type, o.err, o.disc_a, o.disc_b, o.title, o.description, o.location, o.severity, o.phase, o.assignee_id,
      o.due_date, o.boq_vnd, o.delay_days, o.fidic, o.calc_json, o.file_ids, o.resolution, req.user.id);
    audit(db, req.user.id, ctx.project.id, "issue.create", code, o.title);
    res.status(201).json({ id: Number(info.lastInsertRowid), code });
  });

  r.get("/issues/:id", (req, res) => {
    const { i, ctx } = issueCtx(req, int(req.params.id));
    const full = db.prepare(`${SELECT} WHERE i.id = ?`).get(i.id);
    const comments = db.prepare("SELECT c.*, u.name AS user_name FROM comments c LEFT JOIN users u ON u.id = c.user_id WHERE c.issue_id = ? ORDER BY c.id").all(i.id);
    const ids = json(i.file_ids, []);
    let files = ids.length ? db.prepare(`SELECT id, name, ext, kind, revision, cde_status, size FROM files WHERE id IN (${ids.map(() => "?").join(",")})`).all(...ids) : [];
    if (ctx.role === "owner") files = files.filter(f => f.cde_status === "published");
    res.json({ ...shape(full), comments, files, can: { update: can.updateIssue(ctx, req.user, i), close: can.closeIssue(ctx, req.user, i), delete: can.deleteIssue(ctx), comment: true } });
  });

  r.patch("/issues/:id", (req, res) => {
    const { i, ctx } = issueCtx(req, int(req.params.id));
    if (!can.updateIssue(ctx, req.user, i)) throw deny("Chỉ người tạo, người xử lý hoặc Quản lý dự án được cập nhật");
    const b = req.body || {};
    const o = readBody(b, ctx, i);
    let status = i.status, closedAt = i.closed_at;
    if (b.status !== undefined && b.status !== i.status) {
      status = oneOf(b.status, S.ISSUE_STATUS);
      if ((status === "closed" || i.status === "closed") && !can.closeIssue(ctx, req.user, i)) throw deny("Chỉ người tạo hoặc Quản lý dự án được đóng, mở lại vấn đề");
      closedAt = status === "closed" ? new Date().toISOString() : null;
    }
    db.prepare(`UPDATE issues SET title=?, description=?, location=?, err=?, disc_a=?, disc_b=?, severity=?, phase=?, assignee_id=?, due_date=?, boq_vnd=?, delay_days=?, fidic=?, calc_json=?, file_ids=?, resolution=?, status=?, closed_at=?, updated_at=datetime('now') WHERE id=?`)
      .run(o.title, o.description, o.location, o.err, o.disc_a, o.disc_b, o.severity, o.phase, o.assignee_id, o.due_date, o.boq_vnd, o.delay_days, o.fidic, o.calc_json, o.file_ids, o.resolution, status, closedAt, i.id);
    audit(db, req.user.id, i.project_id, status !== i.status ? "issue.status" : "issue.update", i.code, status !== i.status ? `${S.ISSUE_STATUS[i.status]} → ${S.ISSUE_STATUS[status]}` : Object.keys(b).join(", "));
    res.json({ ok: true });
  });

  r.delete("/issues/:id", (req, res) => {
    const { i, ctx } = issueCtx(req, int(req.params.id));
    if (!can.deleteIssue(ctx)) throw deny();
    db.prepare("DELETE FROM issues WHERE id = ?").run(i.id);
    audit(db, req.user.id, i.project_id, "issue.delete", i.code, i.title);
    res.json({ ok: true });
  });

  r.post("/issues/:id/comments", (req, res) => {
    const { i } = issueCtx(req, int(req.params.id));
    const body = required(text((req.body || {}).body, 4000).trim(), "nội dung");
    db.prepare("INSERT INTO comments(issue_id, user_id, body) VALUES(?,?,?)").run(i.id, req.user.id, body);
    db.prepare("UPDATE issues SET updated_at = datetime('now') WHERE id = ?").run(i.id);
    audit(db, req.user.id, i.project_id, "issue.comment", i.code, body.slice(0, 120));
    res.status(201).json({ ok: true });
  });

  return r;
};
