"use strict";
/* Checklist (cổng giai đoạn, ITP, bàn giao) và biên bản nghiệm thu */
const express = require("express");
const S = require("../seed");
const { projectContext, can, deny, bad, notFound, audit } = require("../perm");
const { str, text, int, date, oneOf, required } = require("../util");

module.exports = function qcRouter({ db }) {
  const r = express.Router();
  const PH = S.PHASES.map(p => p.k);

  r.get("/projects/:pid/checklists", (req, res) => {
    const ctx = projectContext(db, req.user, int(req.params.pid));
    const w = ["c.project_id = ?"], a = [ctx.project.id];
    if (req.query.kind) { w.push("c.kind = ?"); a.push(oneOf(req.query.kind, ["gate", "itp", "handover"])); }
    if (req.query.phase) { w.push("c.phase = ?"); a.push(oneOf(req.query.phase, PH)); }
    res.json(db.prepare(`SELECT c.*, u.name AS done_by_name, f.name AS evidence_name FROM checklist_items c LEFT JOIN users u ON u.id = c.done_by
      LEFT JOIN files f ON f.id = c.evidence_file_id WHERE ${w.join(" AND ")} ORDER BY c.kind, c.phase, c.sort, c.id`).all(...a));
  });

  r.post("/projects/:pid/checklists", (req, res) => {
    const ctx = projectContext(db, req.user, int(req.params.pid));
    if (!can.editChecklist(ctx)) throw deny();
    const b = req.body || {};
    const info = db.prepare("INSERT INTO checklist_items(project_id, phase, kind, grp, text, required, sort) VALUES(?,?,?,?,?,?,?)")
      .run(ctx.project.id, oneOf(b.phase, PH), oneOf(b.kind, ["gate", "itp", "handover"]), str(b.grp, 80), required(str(b.text, 500), "nội dung"), b.required === false ? 0 : 1, 500);
    audit(db, req.user.id, ctx.project.id, "checklist.add", str(b.text, 120));
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });

  r.patch("/checklists/:id", (req, res) => {
    const c = db.prepare("SELECT * FROM checklist_items WHERE id = ?").get(int(req.params.id));
    if (!c) throw notFound();
    const ctx = projectContext(db, req.user, c.project_id);
    const b = req.body || {};
    if (b.required !== undefined || b.text !== undefined) { if (!can.editChecklist(ctx)) throw deny(); }
    else if (!can.tick(ctx)) throw deny("Chỉ Quản lý dự án hoặc Giám sát QA/QC được xác nhận");
    let { done, done_by, done_at, note, evidence_file_id, required: req1, text: t } = c;
    if (b.done !== undefined) { done = b.done ? 1 : 0; done_by = done ? req.user.id : null; done_at = done ? new Date().toISOString() : null; }
    if (b.note !== undefined) note = text(b.note, 1000);
    if (b.required !== undefined) req1 = b.required ? 1 : 0;
    if (b.text !== undefined) t = required(str(b.text, 500), "nội dung");
    if (b.evidence_file_id !== undefined) {
      const fid = int(b.evidence_file_id);
      if (fid && !db.prepare("SELECT 1 FROM files WHERE id = ? AND project_id = ?").get(fid, c.project_id)) throw bad("Tệp minh chứng không thuộc dự án");
      evidence_file_id = fid || null;
    }
    db.prepare("UPDATE checklist_items SET done=?, done_by=?, done_at=?, note=?, evidence_file_id=?, required=?, text=? WHERE id=?").run(done, done_by, done_at, note, evidence_file_id, req1, t, c.id);
    audit(db, req.user.id, c.project_id, b.done !== undefined ? (done ? "checklist.done" : "checklist.undo") : "checklist.update", c.text.slice(0, 120));
    res.json({ ok: true });
  });

  r.delete("/checklists/:id", (req, res) => {
    const c = db.prepare("SELECT * FROM checklist_items WHERE id = ?").get(int(req.params.id));
    if (!c) throw notFound();
    const ctx = projectContext(db, req.user, c.project_id);
    if (!can.editChecklist(ctx)) throw deny();
    db.prepare("DELETE FROM checklist_items WHERE id = ?").run(c.id);
    audit(db, req.user.id, c.project_id, "checklist.delete", c.text.slice(0, 120));
    res.json({ ok: true });
  });

  /* Biên bản nghiệm thu */
  r.get("/projects/:pid/acceptances", (req, res) => {
    const ctx = projectContext(db, req.user, int(req.params.pid));
    res.json(db.prepare(`SELECT a.*, u.name AS creator_name, f.name AS file_name, f.cde_status AS file_status FROM acceptances a LEFT JOIN users u ON u.id = a.created_by
      LEFT JOIN files f ON f.id = a.file_id WHERE a.project_id = ? ORDER BY a.date DESC, a.id DESC`).all(ctx.project.id)
      .map(x => (ctx.role === "owner" && x.file_status !== "published") ? { ...x, file_id: null, file_name: null } : x));
  });
  function readAcc(b, ctx, base) {
    const o = { ...base };
    if (b.item !== undefined) o.item = required(str(b.item, 300), "hạng mục nghiệm thu");
    if (b.phase !== undefined) o.phase = b.phase ? oneOf(b.phase, PH) : "";
    if (b.location !== undefined) o.location = str(b.location, 200);
    if (b.date !== undefined) o.date = date(b.date);
    if (b.result !== undefined) o.result = oneOf(b.result, S.ACCEPT_RESULT);
    if (b.participants !== undefined) o.participants = text(b.participants, 1000);
    if (b.note !== undefined) o.note = text(b.note, 2000);
    if (b.file_id !== undefined) {
      const fid = int(b.file_id);
      if (fid && !db.prepare("SELECT 1 FROM files WHERE id = ? AND project_id = ?").get(fid, ctx.project.id)) throw bad("Tệp biên bản không thuộc dự án");
      o.file_id = fid || null;
    }
    return o;
  }
  r.post("/projects/:pid/acceptances", (req, res) => {
    const ctx = projectContext(db, req.user, int(req.params.pid));
    if (!can.acceptance(ctx)) throw deny();
    const o = readAcc({ item: "", result: "pass", ...req.body }, ctx, { phase: ctx.project.phase, location: "", date: new Date().toISOString().slice(0, 10), participants: "", note: "", file_id: null });
    const info = db.prepare("INSERT INTO acceptances(project_id, phase, item, location, date, result, participants, note, file_id, created_by) VALUES(?,?,?,?,?,?,?,?,?,?)")
      .run(ctx.project.id, o.phase, o.item, o.location, o.date, o.result, o.participants, o.note, o.file_id, req.user.id);
    audit(db, req.user.id, ctx.project.id, "acceptance.create", o.item, S.ACCEPT_RESULT[o.result]);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });
  r.patch("/acceptances/:id", (req, res) => {
    const a = db.prepare("SELECT * FROM acceptances WHERE id = ?").get(int(req.params.id));
    if (!a) throw notFound();
    const ctx = projectContext(db, req.user, a.project_id);
    if (!can.acceptance(ctx)) throw deny();
    const o = readAcc(req.body || {}, ctx, a);
    db.prepare("UPDATE acceptances SET phase=?, item=?, location=?, date=?, result=?, participants=?, note=?, file_id=? WHERE id=?").run(o.phase, o.item, o.location, o.date, o.result, o.participants, o.note, o.file_id, a.id);
    audit(db, req.user.id, a.project_id, "acceptance.update", o.item);
    res.json({ ok: true });
  });
  r.delete("/acceptances/:id", (req, res) => {
    const a = db.prepare("SELECT * FROM acceptances WHERE id = ?").get(int(req.params.id));
    if (!a) throw notFound();
    const ctx = projectContext(db, req.user, a.project_id);
    if (!can.acceptance(ctx)) throw deny();
    db.prepare("DELETE FROM acceptances WHERE id = ?").run(a.id);
    audit(db, req.user.id, a.project_id, "acceptance.delete", a.item);
    res.json({ ok: true });
  });

  return r;
};
