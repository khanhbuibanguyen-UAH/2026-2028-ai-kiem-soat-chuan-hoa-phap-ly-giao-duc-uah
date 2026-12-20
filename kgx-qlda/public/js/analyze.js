/* Đọc tệp trên trình duyệt trước khi tải lên: loại tệp, SHA-256, siêu dữ liệu bản vẽ (DXF, DWG, Revit, SketchUp, IFC),
   PDF, Office, ảnh, bản đồ; giải nén .zip; kéo thả cả thư mục. Chuyển từ app có sẵn trong kho (index.html), bỏ phần dò AI. */
import { S, extOf, baseName, norm, tick } from "./core.js";

export const DWG_VER = { AC1015: "AutoCAD 2000", AC1018: "AutoCAD 2004", AC1021: "AutoCAD 2007", AC1024: "AutoCAD 2010", AC1027: "AutoCAD 2013", AC1032: "AutoCAD 2018+" };
const MIME = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif", svg: "image/svg+xml" };
export const kindOf = ext => S.meta.kindByExt[ext] || "other";

export function isJunk(path) {
  const n = baseName(path);
  return /(^|\/)__MACOSX\//.test(path) || /^\._/.test(n) || /^(\.DS_Store|Thumbs\.db|desktop\.ini)$/i.test(n) || /^~\$/.test(n) || /^_HUONG_DAN/i.test(n) || /\.(bak|sv\$|dwl2?|tmp|log)$/i.test(n);
}

/* SHA-256 đầy đủ; tệp quá lớn thì bỏ qua (máy chủ vẫn tính SHA-256 khi nhận tệp) */
export const SHA_MAX = 512 * 1048576;
export async function sha256(blob) {
  if (!crypto.subtle || blob.size > SHA_MAX) return "";
  try {
    const h = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
    return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, "0")).join("");
  } catch { return ""; }
}

/* DXF dạng chữ: phiên bản, đơn vị, lớp, cao độ, tỷ lệ ghi trên bản vẽ */
export function parseDXF(text, meta) {
  const L = text.split(/\r?\n/), H = {}, texts = [], layers = new Set();
  let ent = null, e = {}, n = 0, cur = null, dims = 0;
  const close = () => {
    if (!ent) return;
    if ((ent === "TEXT" || ent === "MTEXT") && e.t) texts.push(e.t);
    if (e[8] && layers.size < 300) layers.add(e[8]);
    if (ent === "DIMENSION") dims++;
    n++;
  };
  for (let i = 0; i + 1 < L.length; i += 2) {
    const code = parseInt(L[i], 10), val = L[i + 1];
    if (code === 9 && val && val[0] === "$") { cur = val.trim(); continue; }
    if (cur && code !== 0 && code !== 9) { if (H[cur] == null) H[cur] = val.trim(); }
    if (code === 0) { cur = null; close(); ent = val.trim(); e = {}; continue; }
    if (!ent) continue;
    if (code === 1 || code === 3) e.t = (e.t || "") + val.replace(/\\P/g, " ").replace(/\{\\[^;]*;|[{}]/g, "");
    else if (code === 8) e[8] = val.trim();
    else if (code === 2 && ent === "LAYER") layers.add(val.trim());
  }
  close();
  const ver = H.$ACADVER || "";
  meta.acadver = DWG_VER[ver] ? `${DWG_VER[ver]} (${ver})` : ver;
  meta.units = H.$INSUNITS != null && H.$INSUNITS !== "" && !isNaN(parseInt(H.$INSUNITS, 10)) ? parseInt(H.$INSUNITS, 10) : null;
  meta.layers = [...layers].filter(Boolean).slice(0, 200);
  meta.entities = n; meta.dims = dims;
  if (H.$LASTSAVEDBY) meta.author = H.$LASTSAVEDBY;
  const tj = texts.join("\n");
  meta.levels = [...new Set((tj.match(/(?:^|[^\d.,])[+\-±]\s?\d{1,2}[.,]\d{3}(?!\d)/g) || []).map(m => m.replace(/^[^+\-±]*/, "").replace(/\s/g, "").replace(",", ".")))].slice(0, 30);
  meta.scales = [...new Set((tj.match(/(?:TL|T\.L|tỷ lệ|ty le|scale)\s*[:.]?\s*1\s*[/:]\s*\d{1,4}/gi) || []).map(m => "1/" + m.match(/(\d{1,4})\s*$/)[1]))].slice(0, 10);
  if (tj.trim()) meta.text = tj.replace(/\s+/g, " ").trim().slice(0, 600);
}

function xmlText(x) { return x.replace(/<\/(w:p|a:p)>/g, "\n").replace(/<w:tab\/>/g, " ").replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&"); }
const tagVal = (x, t) => { const m = new RegExp("<" + t + "[^>]*>([^<]*)</" + t + ">").exec(x || ""); return m ? m[1].trim() : ""; };
const clip = (s, n = 600) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);

let pdfLib = null;
async function pdfjs() {
  if (!pdfLib) {
    pdfLib = await import("/vendor/pdfjs/pdf.min.mjs");
    pdfLib.GlobalWorkerOptions.workerSrc = "/vendor/pdfjs/pdf.worker.min.mjs";
  }
  return pdfLib;
}

async function imageInfo(blob, withThumb) {
  try {
    const bmp = await createImageBitmap(blob);
    const out = { w: bmp.width, h: bmp.height };
    if (withThumb) {
      const t = document.createElement("canvas"), sc = 96 / Math.max(out.w, out.h);
      t.width = Math.max(1, Math.round(out.w * sc)); t.height = Math.max(1, Math.round(out.h * sc));
      t.getContext("2d").drawImage(bmp, 0, 0, t.width, t.height);
      out.thumb = t.toDataURL("image/jpeg", 0.7);
    }
    if (bmp.close) bmp.close();
    return out;
  } catch { return null; }
}

/* Đọc siêu dữ liệu một tệp. Trả { meta, thumb } — meta gửi kèm khi tải lên (giới hạn 64 KB) */
export async function analyzeBlob(path, blob) {
  const ext = extOf(path), kind = kindOf(ext), meta = {};
  let thumb = "";
  try {
    if (kind === "image" && ["jpg", "jpeg", "png", "webp", "gif", "bmp", "avif"].includes(ext)) {
      const info = await imageInfo(blob, true);
      if (info) { meta.w = info.w; meta.h = info.h; thumb = info.thumb; }
    } else if (ext === "dxf") {
      const head = new Uint8Array(await blob.slice(0, 22).arrayBuffer());
      if (String.fromCharCode(...head).startsWith("AutoCAD Binary DXF")) meta.note = "DXF nhị phân";
      else if (blob.size <= 150 * 1048576) parseDXF(await blob.text(), meta);
    } else if (ext === "dwg") {
      const v = String.fromCharCode(...new Uint8Array(await blob.slice(0, 6).arrayBuffer()));
      meta.acadver = DWG_VER[v] ? `${DWG_VER[v]} (${v})` : v;
    } else if (ext === "ifc") {
      const h = await blob.slice(0, 16384).text();
      const sc = (h.match(/FILE_SCHEMA\s*\(\s*\(\s*'([^']+)'/i) || [])[1];
      const fn = (h.match(/FILE_NAME\s*\(([\s\S]*?)\);/i) || [])[1] || "";
      const app = (fn.match(/'([^']*(?:Revit|ArchiCAD|Archicad|SketchUp|Tekla|AutoCAD|Allplan|Vectorworks)[^']*)'/i) || [])[1];
      meta.swver = (sc || "IFC") + (app ? " · " + app : "");
    } else if (ext === "rvt" || ext === "rfa" || ext === "rte") {
      const u8 = new Uint8Array(await blob.slice(0, Math.min(blob.size, 6 * 1048576)).arrayBuffer());
      const td = new TextDecoder("utf-16le"), s16 = td.decode(u8) + "\n" + td.decode(u8.subarray(1));
      const m = s16.match(/Autodesk Revit (20\d\d)/) || s16.match(/Format: ?(20\d\d)/);
      if (m) meta.swver = "Revit " + m[1];
    } else if (ext === "skp") {
      const u8 = new Uint8Array(await blob.slice(0, 512).arrayBuffer());
      const td = new TextDecoder("utf-16le"), s16 = td.decode(u8) + "\n" + td.decode(u8.subarray(1));
      const m = s16.match(/\{(\d{1,2})\.(\d+)\.(\d+)\}/);
      if (/SketchUp/i.test(s16) && m) { const v = +m[1]; meta.swver = "SketchUp " + (v >= 13 ? 2000 + v : v) + " (" + m[1] + "." + m[2] + ")"; }
    } else if (kind === "pdf") {
      const lib = await pdfjs();
      const doc = await lib.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), isEvalSupported: false }).promise;
      const md = await doc.getMetadata().catch(() => ({ info: {} }));
      const inf = md.info || {};
      meta.pages = doc.numPages;
      const prod = [inf.Producer, inf.Creator].filter(Boolean).join(" · "); if (prod) meta.producer = clip(prod, 160);
      if (inf.Author) meta.author = clip(inf.Author, 120);
      if (inf.Title) meta.title = clip(inf.Title, 200);
      let txt = "";
      for (let p = 1; p <= Math.min(doc.numPages, 3); p++) { const pg = await doc.getPage(p); const tc = await pg.getTextContent(); txt += tc.items.map(it => it.str).join(" ") + "\n"; }
      if (txt.trim()) meta.text = clip(txt);
      if (doc.destroy) doc.destroy();
    } else if (["docx", "xlsx", "pptx", "xlsm"].includes(ext) && window.JSZip) {
      const z = await window.JSZip.loadAsync(blob);
      const core = z.file("docProps/core.xml") ? await z.file("docProps/core.xml").async("string") : "";
      const app = z.file("docProps/app.xml") ? await z.file("docProps/app.xml").async("string") : "";
      const a = tagVal(core, "dc:creator"); if (a) meta.author = a;
      const lm = tagVal(core, "cp:lastModifiedBy"); if (lm) meta.lastModifiedBy = lm;
      const ttl = tagVal(core, "dc:title"); if (ttl) meta.title = ttl;
      const ap = tagVal(app, "Application"); if (ap) meta.application = ap;
      let txt = "";
      if (ext === "docx") { const d = z.file("word/document.xml"); if (d) txt = xmlText(await d.async("string")); const pg = tagVal(app, "Pages"); if (pg) meta.pages = +pg; }
      else if (ext === "pptx") { const sl = z.file(/^ppt\/slides\/slide\d+\.xml$/).sort((x, y) => parseInt(x.name.match(/\d+/)[0], 10) - parseInt(y.name.match(/\d+/)[0], 10)); meta.slides = sl.length; for (const s of sl.slice(0, 6)) txt += xmlText(await s.async("string")) + "\n"; }
      else { const sh = z.file(/^xl\/worksheets\/sheet\d+\.xml$/); meta.sheets = sh.length; const ss = z.file("xl/sharedStrings.xml"); if (ss) txt = xmlText((await ss.async("string")).replace(/<\/si>/g, " | </si>")); }
      if (txt.trim()) meta.text = clip(txt);
    } else if (ext === "kml" || ext === "kmz" || ext === "geojson" || ext === "gpx") {
      let t = "";
      if (ext === "kmz" && window.JSZip) { const z = await window.JSZip.loadAsync(blob); const k = z.file(/\.kml$/i)[0]; if (k) t = await k.async("string"); }
      else if (blob.size < 50 * 1048576) t = await blob.text();
      if (ext === "geojson") { try { const j = JSON.parse(t); meta.features = Array.isArray(j.features) ? j.features.length : 1; } catch { meta.note = "GeoJSON không đọc được"; } }
      else if (t) { meta.placemarks = (t.match(/<Placemark\b/gi) || []).length || (t.match(/<trkpt\b/gi) || []).length; const nm = tagVal(t, "name"); if (nm) meta.title = clip(nm, 160); }
    } else if (ext === "zip" && window.JSZip) {
      const z = await window.JSZip.loadAsync(blob, { decodeFileName: b => new TextDecoder("utf-8").decode(b) });
      const kids = Object.values(z.files).filter(f => !f.dir);
      meta.entries = kids.length; meta.list = kids.slice(0, 30).map(f => f.name);
    } else if (kind === "text" || ext === "csv") {
      if (blob.size < 20 * 1048576) { const t = await blob.text(); meta.lines = t.split(/\n/).length; meta.text = clip(t); }
    }
  } catch (err) { meta.note = "Không đọc được nội dung: " + clip(err && err.message, 120); }
  return { meta, thumb, kind, ext };
}

/* Giải nén .zip trên trình duyệt (tối đa 3 cấp); giữ đường dẫn trong tệp nén */
export async function expandZips(list, onStep) {
  if (!window.JSZip) return list;
  let cur = list;
  for (let pass = 0; pass < 3; pass++) {
    let changed = false;
    const out = [];
    for (const e of cur) {
      if (extOf(e.path) !== "zip" || e.keepZip) { out.push(e); continue; }
      try {
        if (onStep) onStep(e.path);
        const z = await window.JSZip.loadAsync(e.blob, { decodeFileName: b => new TextDecoder("utf-8").decode(b) });
        const kids = Object.values(z.files).filter(f => !f.dir && !isJunk(f.name));
        const dir = e.path.includes("/") ? e.path.slice(0, e.path.lastIndexOf("/") + 1) : "";
        const base = baseName(e.path).replace(/\.zip$/i, "");
        const tops = new Set(kids.map(f => f.name.includes("/") ? f.name.split("/")[0] : ""));
        const sameTop = tops.size === 1 && [...tops][0].toLowerCase() === base.toLowerCase();
        const prefix = dir + (sameTop ? "" : base + "/");
        for (const f of kids) { out.push({ path: prefix + f.name, blob: new Blob([await f.async("uint8array")], { type: MIME[extOf(f.name)] || "" }), from: e.from || e.path }); await tick(); }
        changed = true;
      } catch { out.push({ ...e, keepZip: true, zipError: true }); }
    }
    cur = out;
    if (!changed) break;
  }
  return cur;
}

/* Kéo thả: đọc cả thư mục con */
export async function readDrop(dt) {
  const items = [...(dt.items || [])].filter(i => i.kind === "file");
  const roots = items.map(i => i.webkitGetAsEntry ? i.webkitGetAsEntry() : null);
  if (!roots.some(Boolean)) return [...dt.files].map(f => ({ path: f.name, blob: f }));
  const out = [];
  async function walk(en, prefix) {
    if (en.isFile) { const f = await new Promise((res, rej) => en.file(res, rej)); out.push({ path: prefix + f.name, blob: f }); }
    else if (en.isDirectory) {
      const r = en.createReader(); let batch;
      do { batch = await new Promise((res, rej) => r.readEntries(res, rej)); for (const x of batch) await walk(x, prefix + en.name + "/"); } while (batch.length);
    }
  }
  for (const r of roots) if (r) await walk(r, "");
  return out;
}
export const fromInput = files => [...files].map(f => ({ path: f.webkitRelativePath || f.name, blob: f }));

/* ---------- Xếp tệp vào 14 thư mục theo tên đường dẫn và đuôi tệp ---------- */
function hasKw(s, kw) {
  const k = norm(kw);
  if ((" " + s + " ").includes(" " + k + " ")) return true;
  const ks = k.replace(/ /g, "");
  return ks.length >= 5 && s.replace(/ /g, "").includes(ks);
}
/* Trả mã thư mục ("02"...) hoặc "" nếu không đoán được */
export function guessFolder(path) {
  const segs = path.split("/"), dirs = segs.slice(0, -1), file = segs[segs.length - 1];
  const F = S.meta.folders;
  for (let i = dirs.length - 1; i >= 0; i--) {
    const m = /^(\d{2})(?:[\s._-]|$)/.exec(dirs[i].trim());
    if (m && F.some(f => f.code === m[1])) return m[1];
  }
  const score = s => {
    let best = "", bs = 0;
    F.forEach(f => { const n = f.kw.filter(k => hasKw(s, k)).length + (hasKw(s, f.name) ? 2 : 0); if (n > bs) { bs = n; best = f.code; } });
    return best;
  };
  for (let i = dirs.length - 1; i >= 0; i--) { const c = score(norm(dirs[i])); if (c) return c; }
  const fn = norm(file.replace(/\.[^.]+$/, ""));
  const c = score(fn);
  if (c) return c;
  const ext = extOf(file), byExt = F.find(f => f.ext.includes(ext));
  return byExt ? byExt.code : "";
}
/* Mã sửa đổi đọc từ tên tệp: "Rev B", "_R02", "v3" */
export function guessRevision(name) {
  const b = baseName(name).replace(/\.[^.]+$/, "");
  let m = /(?:^|[\s._-])rev(?:ision)?[\s._-]?([a-z]|\d{1,2})(?=$|[\s._-])/i.exec(b);
  if (m) return "Rev " + m[1].toUpperCase();
  m = /(?:^|[\s._-])r(\d{1,2})(?=$|[\s._-])/i.exec(b);
  if (m) return "R" + m[1].padStart(2, "0");
  m = /(?:^|[\s._-])v(\d{1,2})(?=$|[\s._-])/i.exec(b);
  if (m) return "v" + m[1];
  return "";
}
/* Tóm tắt siêu dữ liệu một dòng để hiển thị */
const UNITS = { 0: "chưa khai báo đơn vị", 1: "inch", 2: "feet", 4: "mm", 5: "cm", 6: "m" };
export function metaLine(m) {
  if (!m) return "";
  const p = [];
  if (m.swver) p.push(m.swver);
  if (m.acadver) p.push(m.acadver);
  if (m.units != null) p.push("đơn vị " + (UNITS[m.units] || "mã " + m.units));
  if (m.layers && m.layers.length) p.push(m.layers.length + " lớp");
  if (m.levels && m.levels.length) p.push("cao độ " + m.levels.slice(0, 3).join("; "));
  if (m.scales && m.scales.length) p.push("TL " + m.scales.slice(0, 3).join(", "));
  if (m.pages) p.push(m.pages + " trang");
  if (m.slides) p.push(m.slides + " trang chiếu");
  if (m.sheets) p.push(m.sheets + " trang tính");
  if (m.w) p.push(`${m.w}×${m.h} px`);
  if (m.placemarks) p.push(m.placemarks + " điểm");
  if (m.features) p.push(m.features + " đối tượng");
  if (m.entries) p.push(m.entries + " tệp trong .zip");
  if (m.pdfver && !m.pages) p.push("PDF " + m.pdfver);
  if (m.note) p.push(m.note);
  return p.join(" · ");
}
