"use strict";
/* Phân quyền theo vai trò trong dự án. Quản trị (admin toàn hệ thống) luôn có vai trò "admin" ở mọi dự án. */

const MANAGE = ["admin", "pm"];

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const deny = msg => new HttpError(403, msg || "Tài khoản không có quyền thực hiện thao tác này");
const notFound = msg => new HttpError(404, msg || "Không tìm thấy");
const bad = msg => new HttpError(400, msg);

/* Ngữ cảnh dự án: vai trò, bộ môn của người dùng trong dự án */
function projectContext(db, user, projectId) {
  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(projectId);
  if (!project) throw notFound("Không tìm thấy dự án");
  if (user.role === "admin") return { project, role: "admin", disc: user.discipline || "" };
  const m = db.prepare("SELECT project_role, discipline FROM project_members WHERE project_id = ? AND user_id = ?").get(projectId, user.id);
  if (!m) throw deny("Tài khoản không thuộc dự án này");
  return { project, role: m.project_role, disc: m.discipline || user.discipline || "" };
}

function folderAllows(folder, ctx) {
  if (MANAGE.includes(ctx.role)) return true;
  const up = String(folder.up || "");
  if (ctx.role === "qaqc") return up === "*" || up.split(",").includes("QAQC");
  if (ctx.role === "lead") return up === "*" || (!!ctx.disc && up.split(",").includes(ctx.disc));
  return false;
}

const can = {
  editProject: ctx => MANAGE.includes(ctx.role),
  manageMembers: ctx => MANAGE.includes(ctx.role),
  advancePhase: ctx => MANAGE.includes(ctx.role),
  upload: (ctx, folder) => folderAllows(folder, ctx),
  makeFolder: (ctx, parent) => MANAGE.includes(ctx.role) || (!!parent && folderAllows(parent, ctx)),
  viewFile: (ctx, file) => ctx.role !== "owner" || file.cde_status === "published",
  editFile: (ctx, user, file, folder) => MANAGE.includes(ctx.role)
    || (file.uploaded_by === user.id && file.cde_status !== "published")
    || (ctx.role === "lead" && folderAllows(folder, ctx) && file.cde_status !== "published"),
  publishFile: ctx => MANAGE.includes(ctx.role),
  createIssue: ctx => ["admin", "pm", "lead", "qaqc"].includes(ctx.role),
  viewIssue: (ctx, issue) => ctx.role !== "owner" || ["change", "rfi"].includes(issue.type),
  updateIssue: (ctx, user, issue) => MANAGE.includes(ctx.role) || issue.assignee_id === user.id || issue.created_by === user.id,
  closeIssue: (ctx, user, issue) => MANAGE.includes(ctx.role) || issue.created_by === user.id,
  deleteIssue: ctx => MANAGE.includes(ctx.role),
  tick: ctx => ["admin", "pm", "qaqc"].includes(ctx.role),
  editChecklist: ctx => MANAGE.includes(ctx.role),
  acceptance: ctx => ["admin", "pm", "qaqc"].includes(ctx.role),
  viewAudit: ctx => MANAGE.includes(ctx.role)
};

function audit(db, userId, projectId, action, target, detail) {
  db.prepare("INSERT INTO audit_log(user_id, project_id, action, target, detail) VALUES(?,?,?,?,?)")
    .run(userId || null, projectId || null, action, String(target || "").slice(0, 300), typeof detail === "string" ? detail.slice(0, 2000) : JSON.stringify(detail || {}).slice(0, 2000));
}

/* Danh sách id dự án người dùng được xem */
function visibleProjectIds(db, user) {
  if (user.role === "admin") return db.prepare("SELECT id FROM projects").all().map(r => r.id);
  return db.prepare("SELECT project_id AS id FROM project_members WHERE user_id = ?").all(user.id).map(r => r.id);
}

module.exports = { HttpError, deny, notFound, bad, projectContext, folderAllows, can, audit, visibleProjectIds, MANAGE };
