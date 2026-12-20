"use strict";
/* Dự án, thành viên, thư mục, chuyển giai đoạn, bảng tổng quan */
const express = require("express");
const fs = require("node:fs");
const path = require("node:path");
const { tx } = require("../db");
const S = require("../seed");
const { projectContext, can, deny, bad, notFound, audit, visibleProjectIds } = require("../perm");
const { str, text, num, int, date, oneOf, required } = require("../util");

function createFolders(db, projectId) {
  const ins = db.prepare("INSERT INTO folders(project_id, parent_id, code, name, discipline, up, icon, sort) VALUES(?,?,?,?,?,?,?,?)");
  S.FOLDERS.forEach((f, i) => ins.run(projectId, null, f.code, f.name, f.disc, f.up, f.icon, i));
}
function createChecklists(db, projectId) {
  const ins = db.prepare("INSERT INTO checklist_items(project_id, phase, kind, grp, text, errs, folder_code, required, sort) VALUES(?,?,?,?,?,?,?,?,?)");
  Object.entries(S.GATES).forEach(([ph, items]) => items.forEach((it, i) => ins.run(projectId, ph, "gate", "", it.t, it.e || "", it.f || "", 1, i)));
  S.ITP.forEach(([g, t], i) => ins.run(projectId, "P3", "itp", g, t, "", "12", 1, i));
  S.HANDOVER.forEach(([g, t], i) => ins.run(projectId, "P5", "handover", g, t, "", "13", 1, i));
}

function nextCode(db) {
  const yy = String(new Date().getFullYear()).slice(2);
  const rows = db.prepare("SELECT code FROM projects WHERE code LIKE ?").all(`KGX-${yy}-%`);
  const n = rows.reduce((m, r) => Math.max(m, parseInt(r.code.split("-").pop(), 10) || 0), 0) + 1;
  return `KGX-${yy}-${String(n).padStart(3, "0")}`;
}

/* Thiếu sót của cổng giai đoạn hiện tại */
function gateMissing(db, project) {
  const missing = db.prepare("SELECT id, text FROM checklist_items WHERE project_id = ? AND kind = 'gate' AND phase = ? AND required = 1 AND done = 0 ORDER BY sort")
    .all(project.id, project.phase).map(r => ({ id: r.id, text: r.text }));
  if (["P1", "P2", "P3"].includes(project.phase)) {
    const n = db.prepare("SELECT COUNT(*) n FROM issues WHERE project_id = ? AND status <> 'closed' AND severity IN ('high','critical') AND type IN ('clash','ncr','rfi')").get(project.id).n;
    if (n) missing.push({ id: null, text: `Còn ${n} vấn đề mức Cao hoặc Nghiêm trọng chưa đóng` });
  }
  if (["P3", "P4", "P5"].includes(project.phase)) {
    const n = db.prepare("SELECT COUNT(*) n FROM issues WHERE project_id = ? AND status <> 'closed' AND type = 'ncr'").get(project.id).n;
    if (n) missing.push({ id: null, text: `Còn ${n} NCR chưa đóng` });
  }
  return missing;
}

function projectStats(db, pid) {
  const f = db.prepare("SELECT COUNT(*) n, COALESCE(SUM(size),0) bytes FROM files WHERE project_id = ?").get(pid);
  const iss = db.prepare("SELECT COUNT(*) n, SUM(CASE WHEN type='clash' THEN 1 ELSE 0 END) clash, SUM(CASE WHEN severity IN ('high','critical') THEN 1 ELSE 0 END) high FROM issues WHERE project_id = ? AND status <> 'closed'").get(pid);
  const g = db.prepare("SELECT COUNT(*) n, SUM(done) d FROM checklist_items WHERE project_id = ? AND kind='gate' AND required=1 AND phase = (SELECT phase FROM projects WHERE id = ?)").get(pid, pid);
  const m = db.prepare("SELECT COUNT(*) n FROM project_members WHERE project_id = ?").get(pid);
  return { files: f.n, bytes: f.bytes, openIssues: iss.n || 0, openClash: iss.clash || 0, openHigh: iss.high || 0, gateTotal: g.n || 0, gateDone: g.d || 0, members: m.n };
}

module.exports = function projectsRouter({ db, dataDir }) {
  const r = express.Router();
  const ctxOf = req => projectContext(db, req.user, int(req.params.pid));

  r.get("/projects", (req, res) => {
    const ids = visibleProjectIds(db, req.user);
    if (!ids.length) return res.json([]);
    const rows = db.prepare(`SELECT * FROM projects WHERE id IN (${ids.map(() => "?").join(",")}) ORDER BY updated_at DESC`).all(...ids);
    res.json(rows.map(p => ({ ...p, stats: projectStats(db, p.id) })));
  });

  r.post("/projects", (req, res) => {
    if (!["admin", "pm"].includes(req.user.role)) throw deny("Chỉ Quản trị hoặc Quản lý dự án được tạo dự án");
    const b = req.body || {};
    const p = {
      code: str(b.code, 40).toUpperCase() || nextCode(db), name: required(str(b.name, 200), "tên dự án"), client: str(b.client, 200), address: str(b.address, 300),
      type: str(b.type, 60), scope: str(b.scope, 80), contract_form: str(b.contract_form, 120), contract_value: num(b.contract_value),
      start_date: date(b.start_date), end_date: date(b.end_date), description: text(b.description, 4000)
    };
    if (!/^[A-Z0-9][A-Z0-9._-]{1,39}$/.test(p.code)) throw bad("Mã dự án chỉ gồm chữ, số, dấu chấm, gạch nối, gạch dưới");
    if (db.prepare("SELECT 1 FROM projects WHERE code = ?").get(p.code)) throw bad("Mã dự án đã tồn tại");
    const id = tx(db, () => {
      const info = db.prepare(`INSERT INTO projects(code, name, client, address, type, scope, contract_form, contract_value, start_date, end_date, description, created_by)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).run(p.code, p.name, p.client, p.address, p.type, p.scope, p.contract_form, p.contract_value, p.start_date, p.end_date, p.description, req.user.id);
      const pid = Number(info.lastInsertRowid);
      createFolders(db, pid);
      createChecklists(db, pid);
      db.prepare("INSERT INTO project_members(project_id, user_id, project_role, discipline) VALUES(?,?,?,?)").run(pid, req.user.id, "pm", req.user.discipline || "");
      audit(db, req.user.id, pid, "project.create", p.code, p.name);
      return pid;
    });
    res.status(201).json({ id });
  });

  r.get("/projects/:pid", (req, res) => {
    const ctx = ctxOf(req);
    const members = db.prepare(`SELECT m.user_id, m.project_role, m.discipline, u.name, u.email, u.phone, u.org, u.role AS global_role
      FROM project_members m JOIN users u ON u.id = m.user_id WHERE m.project_id = ? ORDER BY m.project_role, u.name`).all(ctx.project.id);
    let folders = db.prepare("SELECT * FROM folders WHERE project_id = ? ORDER BY sort, code, name").all(ctx.project.id);
    const counts = new Map((ctx.role === "owner"
      ? db.prepare("SELECT folder_id, COUNT(*) n FROM files WHERE project_id = ? AND cde_status = 'published' GROUP BY folder_id")
      : db.prepare("SELECT folder_id, COUNT(*) n FROM files WHERE project_id = ? GROUP BY folder_id")).all(ctx.project.id).map(x => [x.folder_id, x.n]));
    folders = folders.map(f => ({ ...f, files: counts.get(f.id) || 0, canUpload: can.upload(ctx, f) }));
    res.json({ ...ctx.project, myRole: ctx.role, myDisc: ctx.disc, members, folders, stats: projectStats(db, ctx.project.id), gateMissing: gateMissing(db, ctx.project),
      can: { edit: can.editProject(ctx), members: can.manageMembers(ctx), phase: can.advancePhase(ctx), issue: can.createIssue(ctx), tick: can.tick(ctx), acceptance: can.acceptance(ctx), publish: can.publishFile(ctx), audit: can.viewAudit(ctx), checklist: can.editChecklist(ctx) } });
  });

  r.patch("/projects/:pid", (req, res) => {
    const ctx = ctxOf(req);
    if (!can.editProject(ctx)) throw deny();
    const b = req.body || {}, p = ctx.project;
    const up = {
      name: b.name !== undefined ? required(str(b.name, 200), "tên dự án") : p.name, client: b.client !== undefined ? str(b.client, 200) : p.client,
      address: b.address !== undefined ? str(b.address, 300) : p.address, type: b.type !== undefined ? str(b.type, 60) : p.type,
      scope: b.scope !== undefined ? str(b.scope, 80) : p.scope, contract_form: b.contract_form !== undefined ? str(b.contract_form, 120) : p.contract_form,
      contract_value: b.contract_value !== undefined ? num(b.contract_value) : p.contract_value, start_date: b.start_date !== undefined ? date(b.start_date) : p.start_date,
      end_date: b.end_date !== undefined ? date(b.end_date) : p.end_date, description: b.description !== undefined ? text(b.description, 4000) : p.description,
      status: b.status !== undefined ? oneOf(b.status, ["active", "paused", "done"]) : p.status
    };
    db.prepare(`UPDATE projects SET name=?, client=?, address=?, type=?, scope=?, contract_form=?, contract_value=?, start_date=?, end_date=?, description=?, status=?, updated_at=datetime('now') WHERE id=?`)
      .run(up.name, up.client, up.address, up.type, up.scope, up.contract_form, up.contract_value, up.start_date, up.end_date, up.description, up.status, p.id);
    audit(db, req.user.id, p.id, "project.update", p.code, Object.keys(b).join(", "));
    res.json({ ok: true });
  });

  r.delete("/projects/:pid", (req, res) => {
    if (req.user.role !== "admin") throw deny("Chỉ Quản trị được xóa dự án");
    const ctx = ctxOf(req);
    if (str((req.body || {}).confirm, 40).toUpperCase() !== ctx.project.code.toUpperCase()) throw bad("Nhập đúng mã dự án để xác nhận xóa");
    db.prepare("DELETE FROM projects WHERE id = ?").run(ctx.project.id);
    fs.rmSync(path.join(dataDir, "files", String(ctx.project.id)), { recursive: true, force: true });
    audit(db, req.user.id, null, "project.delete", ctx.project.code, ctx.project.name);
    res.json({ ok: true });
  });

  /* Thành viên */
  r.post("/projects/:pid/members", (req, res) => {
    const ctx = ctxOf(req);
    if (!can.manageMembers(ctx)) throw deny();
    const b = req.body || {}, uid = int(b.user_id);
    const u = db.prepare("SELECT id, name, role, discipline, active FROM users WHERE id = ?").get(uid);
    if (!u || !u.active) throw bad("Không tìm thấy người dùng");
    const role = oneOf(b.project_role, S.PROJECT_ROLES);
    const disc = b.discipline !== undefined ? str(b.discipline, 10) : u.discipline;
    if (disc && !S.DISCIPLINES.some(d => d[0] === disc)) throw bad("Bộ môn không hợp lệ");
    db.prepare(`INSERT INTO project_members(project_id, user_id, project_role, discipline) VALUES(?,?,?,?)
      ON CONFLICT(project_id, user_id) DO UPDATE SET project_role = excluded.project_role, discipline = excluded.discipline`).run(ctx.project.id, uid, role, disc);
    audit(db, req.user.id, ctx.project.id, "member.set", u.name, `${role} ${disc}`);
    res.json({ ok: true });
  });
  r.delete("/projects/:pid/members/:uid", (req, res) => {
    const ctx = ctxOf(req);
    if (!can.manageMembers(ctx)) throw deny();
    const uid = int(req.params.uid);
    const pms = db.prepare("SELECT user_id FROM project_members WHERE project_id = ? AND project_role = 'pm'").all(ctx.project.id).map(x => x.user_id);
    if (pms.length === 1 && pms[0] === uid) throw bad("Dự án cần ít nhất một Quản lý dự án");
    db.prepare("DELETE FROM project_members WHERE project_id = ? AND user_id = ?").run(ctx.project.id, uid);
    audit(db, req.user.id, ctx.project.id, "member.remove", String(uid));
    res.json({ ok: true });
  });

  /* Thư mục con */
  r.post("/projects/:pid/folders", (req, res) => {
    const ctx = ctxOf(req);
    const b = req.body || {}, parent = db.prepare("SELECT * FROM folders WHERE id = ? AND project_id = ?").get(int(b.parent_id), ctx.project.id);
    if (!parent) throw bad("Chọn thư mục cha");
    if (!can.makeFolder(ctx, parent)) throw deny();
    const name = required(str(b.name, 120).replace(/[\\/:*?"<>|]/g, "_"), "tên thư mục");
    if (db.prepare("SELECT 1 FROM folders WHERE project_id = ? AND parent_id = ? AND name = ?").get(ctx.project.id, parent.id, name)) throw bad("Thư mục đã có");
    const info = db.prepare("INSERT INTO folders(project_id, parent_id, code, name, discipline, up, icon, sort) VALUES(?,?,?,?,?,?,?,?)")
      .run(ctx.project.id, parent.id, "", name, parent.discipline, parent.up, parent.icon, 100);
    audit(db, req.user.id, ctx.project.id, "folder.create", name);
    res.status(201).json({ id: Number(info.lastInsertRowid) });
  });
  r.delete("/projects/:pid/folders/:fid", (req, res) => {
    const ctx = ctxOf(req);
    if (!can.editProject(ctx)) throw deny();
    const f = db.prepare("SELECT * FROM folders WHERE id = ? AND project_id = ?").get(int(req.params.fid), ctx.project.id);
    if (!f) throw notFound();
    if (!f.parent_id) throw bad("Không xóa được thư mục gốc theo mẫu");
    const ids = [f.id]; for (let i = 0; i < ids.length; i++) db.prepare("SELECT id FROM folders WHERE parent_id = ?").all(ids[i]).forEach(x => ids.push(x.id));
    const n = db.prepare(`SELECT COUNT(*) n FROM files WHERE folder_id IN (${ids.map(() => "?").join(",")})`).get(...ids).n;
    if (n) throw bad("Thư mục còn tệp; chuyển hoặc xóa tệp trước");
    db.prepare("DELETE FROM folders WHERE id = ?").run(f.id);
    audit(db, req.user.id, ctx.project.id, "folder.delete", f.name);
    res.json({ ok: true });
  });

  /* Chuyển giai đoạn qua cổng kiểm soát */
  r.post("/projects/:pid/phase", (req, res) => {
    const ctx = ctxOf(req);
    if (!can.advancePhase(ctx)) throw deny("Chỉ Quản lý dự án được chuyển giai đoạn");
    const b = req.body || {}, to = oneOf(b.to, S.PHASES.map(p => p.k)), from = ctx.project.phase;
    if (to === from) throw bad("Dự án đang ở giai đoạn này");
    const forward = S.PHASES.findIndex(p => p.k === to) > S.PHASES.findIndex(p => p.k === from);
    const missing = forward ? gateMissing(db, ctx.project) : [];
    const reason = text(b.reason, 2000).trim();
    if (missing.length && !b.force) return res.status(409).json({ error: "Cổng giai đoạn chưa đạt", missing });
    if ((missing.length || !forward) && reason.length < 10) throw bad(forward ? "Chuyển giai đoạn khi cổng chưa đạt phải ghi lý do (ít nhất 10 ký tự)" : "Quay lại giai đoạn trước phải ghi lý do (ít nhất 10 ký tự)");
    tx(db, () => {
      db.prepare("UPDATE projects SET phase = ?, updated_at = datetime('now') WHERE id = ?").run(to, ctx.project.id);
      db.prepare("INSERT INTO phase_log(project_id, from_phase, to_phase, user_id, reason, forced, missing) VALUES(?,?,?,?,?,?,?)")
        .run(ctx.project.id, from, to, req.user.id, reason, missing.length ? 1 : 0, JSON.stringify(missing.map(m => m.text)));
      audit(db, req.user.id, ctx.project.id, "phase.change", `${from} → ${to}`, missing.length ? `Bỏ qua ${missing.length} điều kiện: ${reason}` : reason);
    });
    res.json({ ok: true, forced: !!missing.length });
  });
  r.get("/projects/:pid/phase-log", (req, res) => {
    const ctx = ctxOf(req);
    res.json(db.prepare("SELECT l.*, u.name AS user_name FROM phase_log l LEFT JOIN users u ON u.id = l.user_id WHERE l.project_id = ? ORDER BY l.id DESC").all(ctx.project.id));
  });

  r.get("/projects/:pid/audit", (req, res) => {
    const ctx = ctxOf(req);
    if (!can.viewAudit(ctx)) throw deny();
    res.json(db.prepare("SELECT a.*, u.name AS user_name FROM audit_log a LEFT JOIN users u ON u.id = a.user_id WHERE a.project_id = ? ORDER BY a.id DESC LIMIT 500").all(ctx.project.id));
  });

  /* Tổng quan cho trang chủ */
  r.get("/dashboard", (req, res) => {
    const ids = visibleProjectIds(db, req.user);
    const empty = { projects: [], totals: { projects: 0, active: 0, files: 0, bytes: 0, openIssues: 0, openClash: 0, gatePct: null }, pairs: [], errs: [], due: [], recent: [], byPhase: {} };
    if (!ids.length) return res.json(empty);
    const IN = `(${ids.map(() => "?").join(",")})`;
    const owner = req.user.role === "owner";
    const projects = db.prepare(`SELECT * FROM projects WHERE id IN ${IN} ORDER BY updated_at DESC`).all(...ids).map(p => ({ ...p, stats: projectStats(db, p.id) }));
    const totals = projects.reduce((t, p) => { t.files += p.stats.files; t.bytes += p.stats.bytes; t.openIssues += p.stats.openIssues; t.openClash += p.stats.openClash; t.gT += p.stats.gateTotal; t.gD += p.stats.gateDone; if (p.status === "active") t.active++; return t; },
      { projects: projects.length, active: 0, files: 0, bytes: 0, openIssues: 0, openClash: 0, gT: 0, gD: 0 });
    totals.gatePct = totals.gT ? Math.round(totals.gD / totals.gT * 100) : null;
    const typeFilter = owner ? "AND type IN ('change','rfi')" : "";
    const pairs = owner ? [] : db.prepare(`SELECT disc_a, disc_b, COUNT(*) n FROM issues WHERE project_id IN ${IN} AND status <> 'closed' AND disc_a <> '' AND disc_b <> '' GROUP BY disc_a, disc_b`).all(...ids);
    const errs = owner ? [] : db.prepare(`SELECT err, COUNT(*) n FROM issues WHERE project_id IN ${IN} AND status <> 'closed' AND err <> '' GROUP BY err`).all(...ids);
    const due = db.prepare(`SELECT i.id, i.code, i.title, i.due_date, i.severity, i.status, i.type, p.code AS project_code, p.id AS project_id, u.name AS assignee
      FROM issues i JOIN projects p ON p.id = i.project_id LEFT JOIN users u ON u.id = i.assignee_id
      WHERE i.project_id IN ${IN} AND i.status <> 'closed' AND i.due_date <> '' ${typeFilter} ORDER BY i.due_date LIMIT 12`).all(...ids);
    const recent = owner ? [] : db.prepare(`SELECT a.action, a.target, a.detail, a.at, u.name AS user_name, p.code AS project_code FROM audit_log a
      LEFT JOIN users u ON u.id = a.user_id LEFT JOIN projects p ON p.id = a.project_id WHERE a.project_id IN ${IN} ORDER BY a.id DESC LIMIT 15`).all(...ids);
    const byPhase = {}; projects.forEach(p => { byPhase[p.phase] = (byPhase[p.phase] || 0) + 1; });
    const people = db.prepare(`SELECT project_role, COUNT(DISTINCT user_id) n FROM project_members WHERE project_id IN ${IN} GROUP BY project_role`).all(...ids);
    delete totals.gT; delete totals.gD;
    res.json({ projects, totals, pairs, errs, due, recent, byPhase, people });
  });

  return r;
};
module.exports.gateMissing = gateMissing;
