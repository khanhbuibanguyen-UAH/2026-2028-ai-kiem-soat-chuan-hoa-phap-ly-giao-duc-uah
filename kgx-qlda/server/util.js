"use strict";
/* Tiện ích kiểm tra dữ liệu vào */
const { bad } = require("./perm");

const str = (v, max = 500) => String(v ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
const text = (v, max = 20000) => String(v ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").slice(0, max);
const num = (v, min = 0, max = 1e15) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : 0; };
const int = v => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : null; };
const date = v => { const s = str(v, 10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ""; };
function oneOf(v, allowed, def) {
  const list = Array.isArray(allowed) ? allowed : Object.keys(allowed);
  if (v === undefined || v === null || v === "") { if (def !== undefined) return def; throw bad("Thiếu giá trị bắt buộc"); }
  if (!list.includes(v)) throw bad(`Giá trị không hợp lệ: ${String(v).slice(0, 40)}`);
  return v;
}
function required(v, label) { if (!v) throw bad(`Chưa nhập ${label}`); return v; }
const email = v => { const s = str(v, 200).toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw bad("Email không hợp lệ"); return s; };
/* Tên tệp an toàn: bỏ đường dẫn, ký tự điều khiển, ký tự cấm trên Windows */
function safeName(n) {
  const base = String(n || "").split(/[\\/]/).pop();
  const clean = base.replace(/[\u0000-\u001F\u007F<>:"|?*]/g, "_").replace(/^\.+/, "").trim().slice(0, 200);
  return clean || "tep";
}
const extOf = n => { const m = /\.([A-Za-z0-9]{1,8})$/.exec(String(n || "")); return m ? m[1].toLowerCase() : ""; };
/* Header Content-Disposition có tên tiếng Việt (RFC 6266 / 5987) */
function disposition(name, inline) {
  const ascii = String(name).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "_");
  return `${inline ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}
const json = (v, def) => { try { return JSON.parse(v); } catch { return def; } };

module.exports = { str, text, num, int, date, oneOf, required, email, safeName, extOf, disposition, json };
