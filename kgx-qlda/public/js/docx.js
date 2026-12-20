/* Xuất Word (WordprocessingML qua JSZip). Hàm dx* chuyển từ app có sẵn trong kho (index.html); tiêu đề đổi sang KGX. */
import { S, vnd, fmtDate, fmtDT, phaseOf, discName } from "./core.js";
import { TV_ERR, TV_SW, TV_LV, TV_DISC, TV_FIDIC, TV_FIDIC_NOTE, TV_QA, TV_QC, tvCalc } from "./trace.js";

const dxEsc = s => String(s ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dxR = (t, o = {}) => `<w:r><w:rPr>${o.b ? "<w:b/>" : ""}${o.i ? "<w:i/>" : ""}${o.color ? `<w:color w:val="${o.color}"/>` : ""}<w:sz w:val="${o.sz || 26}"/><w:szCs w:val="${o.sz || 26}"/>${o.u ? '<w:u w:val="single"/>' : ""}</w:rPr><w:t xml:space="preserve">${dxEsc(t)}</w:t></w:r>`;
const dxRL = (t, o = {}) => String(t ?? "").split("\n").map((l, i) => (i ? "<w:r><w:br/></w:r>" : "") + dxR(l, o)).join("");
const dxP = (runs, o = {}) => `<w:p><w:pPr>${o.keep ? "<w:keepNext/>" : ""}<w:spacing w:before="${o.before ?? 0}" w:after="${o.after ?? 80}" w:line="${o.line || 264}" w:lineRule="auto"/>${o.ind ? `<w:ind w:left="${o.ind}"${o.hang ? ` w:hanging="${o.hang}"` : ""}/>` : ""}${o.al ? `<w:jc w:val="${o.al}"/>` : ""}</w:pPr>${runs}</w:p>`;
const dxPt = (t, o = {}) => dxP(dxRL(t, o), o);
const dxH = t => dxPt(t, { b: true, keep: true, before: 180, after: 60, color: "006600" });
const dxLi = (t, o = {}) => dxPt("– " + t, { sz: 24, ind: 360, hang: 240, ...o });
const dxCell = (d, w, o) => {
  const sz = d.sz || o.sz || 22, paras = d.xml || String(d.t ?? "").split("\n").map(l => dxP(dxR(l, { b: d.b, i: d.i, sz, color: d.color }), { al: d.al, before: 20, after: 20, line: 240 })).join("");
  return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${d.span ? `<w:gridSpan w:val="${d.span}"/>` : ""}${d.shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${d.shade}"/>` : ""}</w:tcPr>${paras}</w:tc>`;
};
const dxTbl = (widths, rows, o = {}) => {
  const line = '<w:{k} w:val="single" w:sz="4" w:space="0" w:color="666666"/>', none = '<w:{k} w:val="nil"/>';
  const bd = `<w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map(k => (o.noBorder ? none : line).replace("{k}", k).replace("{k}", k)).join("")}</w:tblBorders>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="${widths.reduce((a, b) => a + b, 0)}" w:type="dxa"/>${bd}<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="70" w:type="dxa"/><w:right w:w="70" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map(w => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>${rows.map((r, ri) => {
    let ci = 0; const head = o.head && ri === 0;
    return `<w:tr><w:trPr><w:cantSplit/>${head ? "<w:tblHeader/>" : ""}</w:trPr>${r.map(c => { let d = (c && typeof c === "object") ? c : { t: c }; const sp = d.span || 1, w = widths.slice(ci, ci + sp).reduce((a, b) => a + b, 0); ci += sp; if (head) d = { ...d, b: true, shade: d.shade || "EAF3EA" }; return dxCell(d, w, o); }).join("")}</w:tr>`;
  }).join("")}</w:tbl>` + dxP("", { after: 0, line: 120 });
};
let dxId = 0;
const dxImg = (rid, cx, cy) => { const id = ++dxId; return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Logo ${id}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="logo"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`; };

/* Logo KGX (SVG) chuyển sang PNG bằng canvas để chèn vào Word */
async function dxLogo() {
  const src = (S.info && S.info.logo) || "/assets/logo-kgx.svg";
  try {
    const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
    const ratio = (im.naturalWidth && im.naturalHeight) ? im.naturalWidth / im.naturalHeight : 1960 / 315;
    const W = 1200, H = Math.round(W / ratio);
    const c = document.createElement("canvas"); c.width = W; c.height = H;
    c.getContext("2d").drawImage(im, 0, 0, W, H);
    const blob = await new Promise(r => c.toBlob(r, "image/png"));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const cx = 1900000;
    return { ext: "png", bytes, cx, cy: Math.round(cx / ratio) };
  } catch { return null; }
}
function dxHeader(logo) {
  const I = S.info || {}, now = new Date();
  const left = (logo ? dxP(dxImg("rId3", logo.cx, logo.cy), { al: "center", after: 40 }) : "") +
    dxPt((I.company || "JPC Không Gian Xanh (KGX)").toUpperCase(), { al: "center", sz: 22, b: true, after: 0 }) +
    dxPt(I.address || "", { al: "center", sz: 18, after: 0 }) + dxPt(I.phones ? "Hotline: " + I.phones : "", { al: "center", sz: 18, after: 0 });
  const right = dxPt("CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM", { al: "center", sz: 22, b: true, after: 0 }) +
    dxPt("Độc lập – Tự do – Hạnh phúc", { al: "center", sz: 24, b: true, u: true, after: 200 }) +
    dxPt(`TP. Hồ Chí Minh, ngày ${now.getDate()} tháng ${now.getMonth() + 1} năm ${now.getFullYear()}`, { al: "center", sz: 24, i: true });
  return dxTbl([4300, 5055], [[{ xml: left }, { xml: right }]], { noBorder: true });
}
const DX_NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
async function dxPackage(body, logo, footer) {
  const z = new window.JSZip(), H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  z.file("[Content_Types].xml", `${H}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>`);
  z.file("_rels/.rels", `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/></Relationships>`);
  z.file("word/_rels/document.xml.rels", `${H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${REL}/footer" Target="footer1.xml"/>${logo ? `<Relationship Id="rId3" Type="${REL}/image" Target="media/logo.${logo.ext}"/>` : ""}</Relationships>`);
  z.file("word/styles.xml", `${H}<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="26"/><w:szCs w:val="26"/><w:lang w:val="vi-VN" w:eastAsia="vi-VN" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style><w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>`);
  z.file("word/footer1.xml", `${H}<w:ftr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:i/><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">${dxEsc(footer)} · Trang </w:t></w:r><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:t>1</w:t></w:r><w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`);
  if (logo) z.file("word/media/logo." + logo.ext, logo.bytes);
  z.file("word/document.xml", `${H}<w:document ${DX_NS}><w:body>${body}<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="850" w:bottom="1134" w:left="1701" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return z.generateAsync({ type: "blob", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", compression: "DEFLATE" });
}

/* Báo cáo kiểm soát liên ngành của một dự án.
   d = { project, files, issues, checks, checklists, acceptances, phaseLog, calc } */
export async function projectReport(d) {
  const logo = await dxLogo(); dxId = 0;
  const p = d.project, M = S.meta, I = S.info || {};
  const open = d.issues.filter(i => i.status !== "closed");
  const ph = phaseOf(p.phase);
  let x = dxHeader(logo);
  x += dxPt("BÁO CÁO KIỂM SOÁT LIÊN NGÀNH DỰ ÁN", { al: "center", b: true, sz: 30, before: 200, after: 20, color: "006600" });
  x += dxPt(`${p.code} – ${p.name}`, { al: "center", b: true, sz: 26, after: 20 });
  x += dxPt(`(Thiết kế, thi công xây dựng, hoàn thiện nội thất, bàn giao đưa vào sử dụng; số liệu đến ${fmtDT(new Date().toISOString())})`, { al: "center", i: true, sz: 22, after: 120 });

  x += dxH("1. Thông tin dự án") + dxTbl([2600, 6755], [
    ["Mã dự án", { t: p.code, b: true }], ["Tên dự án", p.name], ["Chủ đầu tư", p.client || ""], ["Địa chỉ", p.address || ""],
    ["Loại công trình", p.type || ""], ["Phạm vi", p.scope || ""], ["Hình thức hợp đồng", p.contract_form || ""],
    ["Giá trị hợp đồng", p.contract_value ? vnd(p.contract_value) : ""], ["Thời gian", [fmtDate(p.start_date), fmtDate(p.end_date)].filter(Boolean).join(" – ")],
    ["Giai đoạn hiện tại", `${p.phase} – ${ph.name}`], ["Quản lý dự án", (p.members || []).filter(m => m.project_role === "pm").map(m => m.name).join(", ")]
  ]);

  x += dxH("2. Mục đích, phạm vi và giới hạn") + dxPt("Báo cáo tổng hợp tình trạng kiểm soát liên ngành của dự án: hồ sơ theo 14 thư mục và trạng thái CDE, vấn đề liên ngành (xung đột, RFI, NCR, thay đổi), cổng kiểm soát giai đoạn, QA/QC và nghiệm thu, bàn giao; đối chiếu ma trận lỗi đối kháng E1–E11 và điều khoản FIDIC. Giá trị bằng tiền chỉ tính từ số liệu người dùng nhập. Hệ thống không kiểm tra va chạm hình học 3D; các mục kiểm tra tự động là gợi ý để người phụ trách kiểm tra lại.", { sz: 24 });

  const gate = d.checklists.filter(c => c.kind === "gate" && c.phase === p.phase);
  x += dxH("3. Giai đoạn và cổng kiểm soát") + dxPt(`Giai đoạn hiện tại: ${p.phase} – ${ph.name}. Cổng giai đoạn: ${gate.filter(c => c.done).length}/${gate.length} điều kiện đã xác nhận.`, { sz: 24 });
  if (gate.length) x += dxTbl([600, 6155, 1300, 1300], [["TT", "Điều kiện chuyển giai đoạn", "Tình trạng", "Mã lỗi"], ...gate.map((c, i) => [String(i + 1), c.text, c.done ? `Đạt (${fmtDate(c.done_at)})` : "Chưa đạt", c.errs || ""])], { head: true, sz: 20 });
  if ((p.gateMissing || []).length) x += dxPt("Còn thiếu: " + p.gateMissing.map(m => m.text).join("; ") + ".", { sz: 22, i: true });
  if (d.phaseLog.length) x += dxPt("Nhật ký chuyển giai đoạn:", { b: true, sz: 22, before: 60, after: 20 }) + d.phaseLog.slice(0, 12).map(l => dxLi(`${fmtDT(l.at)}: ${l.from_phase} → ${l.to_phase}, ${l.user_name || ""}${l.forced ? " (bỏ qua cổng chưa đạt)" : ""}${l.reason ? ". Lý do: " + l.reason : ""}`, { sz: 20 })).join("");

  const byF = p.folders.filter(f => !f.parent_id).map(f => {
    const ids = new Set(p.folders.filter(y => y.id === f.id || y.parent_id === f.id).map(y => y.id));
    const fl = d.files.filter(z => ids.has(z.folder_id));
    return [`${f.code} ${f.name}`, String(fl.length), String(fl.filter(z => z.cde_status === "published").length), String(fl.filter(z => z.cde_status === "shared").length), String(fl.filter(z => z.cde_status === "wip").length)];
  });
  x += dxH("4. Hồ sơ theo thư mục và trạng thái CDE") + dxTbl([4355, 1250, 1250, 1250, 1250], [["Thư mục", "Số tệp", "Phát hành", "Chia sẻ", "Đang làm"], ...byF], { head: true, sz: 20 });

  const pairs = {}; open.forEach(i => { if (i.disc_a && i.disc_b) { const k = [i.disc_a, i.disc_b].sort().join("×"); pairs[k] = (pairs[k] || 0) + 1; } });
  x += dxH("5. Ma trận liên ngành (vấn đề đang mở theo cặp bộ môn)");
  const pr = Object.entries(pairs).sort((a, b) => b[1] - a[1]);
  x += pr.length ? dxTbl([5200, 1500, 2655], [["Cặp bộ môn", "Đang mở", "Mã lỗi liên quan (E1–E11)"], ...pr.map(([k, n]) => { const [a, b] = k.split("×"); return [`${discName(a)} × ${discName(b)}`, String(n), TV_ERR.filter(e => e.cap.some(c => c.includes(a) && c.includes(b))).map(e => e.id).join(", ")]; })], { head: true, sz: 20 })
    : dxPt("Không có vấn đề liên ngành đang mở có ghi cặp bộ môn.", { sz: 24 });

  x += dxH("6. Vấn đề đang mở");
  x += open.length ? dxTbl([1700, 3000, 900, 1100, 1200, 1455], [["Mã", "Nội dung", "Lỗi", "Mức độ", "Người xử lý", "Hạn / Trạng thái"], ...open.slice(0, 120).map(i => [i.code, i.title + (i.disc_a ? ` (${i.disc_a}×${i.disc_b})` : ""), i.err || "", M.severity[i.severity] || i.severity, i.assignee_name || "", `${fmtDate(i.due_date) || "—"} / ${M.issueStatus[i.status]}`])], { head: true, sz: 18 })
    : dxPt("Không có vấn đề đang mở.", { sz: 24 });
  const sumBoq = d.issues.reduce((a, i) => a + (Number(i.boq_vnd) || 0), 0), sumDays = d.issues.reduce((a, i) => a + (Number(i.delay_days) || 0), 0);
  x += dxPt(`Tổng ảnh hưởng BOQ đã ghi trên các vấn đề: ${vnd(sumBoq)}; tổng số ngày chậm đã ghi: ${sumDays} ngày (cộng dồn, có thể trùng nhau trên đường găng).`, { sz: 22, i: true });

  x += dxH("7. Kết quả kiểm tra tự động trên hồ sơ");
  x += d.checks.length ? d.checks.map(c => dxLi(`${c.e ? c.e + " – " : ""}${c.lv === "warn" ? "Cảnh báo" : "Thông tin"}: ${c.msg}${c.files.length ? " Tệp: " + c.files.slice(0, 4).map(f => f.path).join("; ") + "." : ""}`, { sz: 22 })).join("")
    : dxPt("Không có gợi ý theo dữ liệu hệ thống đọc được.", { sz: 24 });

  if (d.calc) {
    const c = d.calc, r = tvCalc(c);
    x += dxH("8. Giá trị ảnh hưởng theo kịch bản (số liệu do người dùng nhập)") + dxTbl([4000, 2400, 2955], [["Chỉ tiêu", "Giá trị", "Ghi chú"],
      ["Phát sinh khối lượng (BOQ)", vnd(r.boq), `${r.ty.toFixed(2).replace(".", ",")}% giá trị hợp đồng`], ["Chi phí thời gian, nhân công", vnd(r.thoigian), `${c.ngay} ngày chậm`],
      ["Bồi thường chậm trễ (nếu lỗi thuộc nhà thầu)", vnd(r.phat), r.phatCapped ? "đã chạm mức trần" : "theo mức trong hợp đồng"], ["Chi phí QA, QC phát sinh", vnd(r.qaqc), `${c.qaN} lần kiểm tra lại`],
      ["Cơ hội kinh doanh bị mất", vnd(r.coHoi), "chủ đầu tư"], ["Nếu phát hiện ở giai đoạn thiết kế", vnd(r.som), `phát hiện muộn tốn gấp khoảng ${r.laN} lần`]], { head: true, sz: 20 });
  } else x += dxH("8. Giá trị ảnh hưởng theo kịch bản") + dxPt("Chưa lập kịch bản tính ảnh hưởng (trang Kiểm soát liên ngành, mục Tính ảnh hưởng).", { sz: 24 });

  const ncr = d.issues.filter(i => i.type === "ncr"), itp = d.checklists.filter(c => c.kind === "itp");
  x += dxH("9. QA/QC và nghiệm thu") + dxPt(`NCR: ${ncr.length} phiếu, còn mở ${ncr.filter(i => i.status !== "closed").length}. ITP: ${itp.filter(c => c.done).length}/${itp.length} mục đã kiểm tra.`, { sz: 24 });
  if (d.acceptances.length) x += dxTbl([1300, 3800, 1700, 1255, 1300], [["Ngày", "Hạng mục", "Vị trí", "Giai đoạn", "Kết quả"], ...d.acceptances.slice(0, 80).map(a => [fmtDate(a.date), a.item, a.location || "", a.phase || "", M.acceptResult[a.result] || a.result])], { head: true, sz: 20 });

  const ho = d.checklists.filter(c => c.kind === "handover");
  x += dxH("10. Bàn giao, đưa công trình vào sử dụng") + dxPt(`Hồ sơ bàn giao: ${ho.filter(c => c.done).length}/${ho.length} mục đã đủ.`, { sz: 24 });
  if (ho.length) x += dxTbl([1600, 6055, 1700], [["Nhóm", "Hồ sơ, công việc", "Tình trạng"], ...ho.map(c => [c.grp || "", c.text, c.done ? "Đã đủ" : "Chưa đủ"])], { head: true, sz: 20 });

  x += dxH("11. Ma trận lỗi đối kháng × phần mềm") + dxTbl([2655, 1675, 1675, 1675, 1675], [["Loại lỗi", ...TV_SW.map(s => s[1])], ...TV_ERR.map(e => [`${e.id}. ${e.ten}`, ...TV_SW.map(([k]) => `${TV_LV[e.sw[k][0]][1]}: ${e.sw[k][1]}`)])], { head: true, sz: 16 });
  x += dxPt("Cặp bộ môn của từng loại lỗi: " + TV_DISC.flatMap(([a, la], i) => TV_DISC.slice(i + 1).map(([b, lb]) => { const ids = TV_ERR.filter(e => e.cap.some(c => c.includes(a) && c.includes(b))).map(e => e.id); return ids.length ? `${la} × ${lb}: ${ids.join(", ")}` : ""; })).filter(Boolean).join("; ") + ".", { sz: 20, i: true });

  x += dxH("12. Đối chiếu hợp đồng FIDIC và văn bản pháp lý") + dxTbl([900, 3200, 2600, 2655], [["Điều", "Nội dung", "Liên quan đến lỗi hồ sơ", "Ảnh hưởng"], ...TV_FIDIC], { head: true, sz: 18 }) + dxPt(TV_FIDIC_NOTE, { sz: 20, i: true });
  x += dxTbl([2700, 3600, 3055], [["Văn bản", "Nội dung", "Tình trạng (12/2026)"], ...M.legal.map(l => [l.so, l.ten, `${M.legalStatus[l.tt]}. ${l.hl}`])], { head: true, sz: 18 });

  x += dxH("13. Quy trình QA, QC đề xuất") + dxPt("QA (phòng ngừa):", { b: true, sz: 24, after: 20 }) + TV_QA.map(t => dxLi(t, { sz: 22 })).join("") + dxPt("QC (phát hiện):", { b: true, sz: 24, after: 20, before: 60 }) + TV_QC.map(t => dxLi(t, { sz: 22 })).join("");

  x += dxH("Phụ lục. Chi tiết từng loại lỗi") + TV_ERR.map(e => dxPt(`${e.id}. ${e.ten}`, { b: true, sz: 22, keep: true, before: 80, after: 30 }) + [["Điểm mù", e.diem], ["Hệ quả khi thi công", e.hq], ["Ảnh hưởng BOQ", e.boq], ["QA", e.qa], ["QC", e.qc], ["FIDIC", e.fidic], ["Kiểm soát", e.ks]].map(([k, v]) => dxP(dxR(k + ": ", { b: true, sz: 20 }) + dxR(v, { sz: 20 }), { ind: 360, after: 30 })).join("")).join("");

  x += dxH("Giới hạn") + ["Hệ thống đọc tên tệp, đơn vị, lớp, chữ ghi chú, cao độ và tỷ lệ trên bản vẽ DXF, phiên bản tệp DWG, SketchUp, Revit, IFC; không kiểm tra va chạm hình học 3D và không đánh giá chất lượng thiết kế.", "Số điều FIDIC theo bản 2017 và cần đối chiếu hợp đồng cụ thể; tình trạng văn bản pháp lý ghi theo thời điểm soạn, phải đối chiếu văn bản gốc trước khi trích dẫn.", "Giá trị bằng tiền là kết quả tính từ số liệu nhập, không phải số liệu thị trường."].map(t => dxLi(t, { sz: 22 })).join("");
  x += dxP("", { after: 120 }) + dxTbl([4677, 4678], [[
    { xml: dxPt("NGƯỜI LẬP", { al: "center", b: true, after: 0 }) + dxPt("(Ký, ghi rõ họ tên)", { al: "center", i: true, sz: 22, after: 900 }) + dxPt(S.me ? S.me.name : "", { al: "center", b: true }) },
    { xml: dxPt((I.owner_title || "GIÁM ĐỐC").toUpperCase(), { al: "center", b: true, after: 0 }) + dxPt("(Ký, ghi rõ họ tên, đóng dấu)", { al: "center", i: true, sz: 22, after: 900 }) + dxPt(I.owner_name || "", { al: "center", b: true }) }
  ]], { noBorder: true });
  return dxPackage(x, logo, `${I.company || "KGX"} · Báo cáo kiểm soát liên ngành ${p.code}`);
}
