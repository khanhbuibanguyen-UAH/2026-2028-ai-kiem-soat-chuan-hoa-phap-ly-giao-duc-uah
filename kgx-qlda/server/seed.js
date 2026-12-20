"use strict";
/* Danh mục dùng chung: vai trò, bộ môn, giai đoạn, mẫu 14 thư mục, checklist cổng giai đoạn, ITP, bàn giao, văn bản pháp lý */

const ROLES = {
  admin: "Quản trị, Giám đốc",
  pm: "Quản lý dự án",
  lead: "Chủ trì bộ môn",
  qaqc: "Giám sát, QA/QC",
  owner: "Chủ đầu tư (chỉ xem)"
};
const PROJECT_ROLES = ["pm", "lead", "qaqc", "owner"];

/* Mã bộ môn trùng với mã trong ma trận lỗi E1–E11 (TV_DISC của app cũ); thêm TC cho thi công, sản xuất */
const DISCIPLINES = [
  ["KT", "Kiến trúc"], ["KC", "Kết cấu"], ["DI", "Điện, chiếu sáng"], ["CN", "Cấp thoát nước"],
  ["HV", "Điều hòa, thông gió"], ["PC", "Phòng cháy chữa cháy"], ["NT", "Nội thất"], ["QS", "Khối lượng, dự toán"],
  ["TC", "Thi công, sản xuất"]
];
const MATRIX_DISC = ["NT", "KT", "KC", "DI", "CN", "HV", "PC", "QS"];

const PHASES = [
  { k: "P0", name: "Chuẩn bị dự án", short: "Chuẩn bị", group: "design" },
  { k: "P1", name: "Thiết kế", short: "Thiết kế", group: "design" },
  { k: "P2", name: "Thi công xây dựng", short: "Thi công", group: "build" },
  { k: "P3", name: "Hoàn thiện nội thất", short: "Hoàn thiện", group: "fitout" },
  { k: "P4", name: "Nghiệm thu", short: "Nghiệm thu", group: "handover" },
  { k: "P5", name: "Bàn giao, đưa vào sử dụng", short: "Bàn giao", group: "handover" },
  { k: "P6", name: "Bảo hành", short: "Bảo hành", group: "handover" }
];
const PHASE_GROUPS = [
  ["design", "Thiết kế"], ["build", "Thi công"], ["fitout", "Hoàn thiện nội thất"], ["handover", "Bàn giao"]
];

/* up: ai được tải lên. "PM" chỉ quản lý dự án; "QAQC" giám sát; "*" mọi chủ trì và giám sát; còn lại là danh sách mã bộ môn */
const FOLDERS = [
  { code: "00", name: "Pháp lý & Hợp đồng", icon: "law", disc: "", up: "PM",
    kw: ["phap ly", "hop dong", "giay phep", "gpxd", "contract", "legal", "fidic", "phu luc", "quyet dinh", "tham dinh"], ext: [] },
  { code: "01", name: "Khảo sát hiện trạng", icon: "survey", disc: "KT", up: "KT,KC",
    kw: ["hien trang", "khao sat", "do dac", "do ve", "survey", "existing", "scan", "dia chat", "dia hinh", "ban do"], ext: ["kml", "kmz", "geojson", "shp", "e57", "las"] },
  { code: "02", name: "Kiến trúc", icon: "arch", disc: "KT", up: "KT",
    kw: ["kien truc", "kt", "arch", "ar", "mat dung", "mat bang kien truc"], ext: [] },
  { code: "03", name: "Kết cấu", icon: "struct", disc: "KC", up: "KC",
    kw: ["ket cau", "kc", "struct", "structural", "st", "dam", "cot", "mong", "san btct"], ext: [] },
  { code: "04", name: "Điện & Chiếu sáng", icon: "elec", disc: "DI", up: "DI",
    kw: ["dien", "chieu sang", "elec", "electrical", "light", "lighting", "den", "dien nhe", "camera"], ext: [] },
  { code: "05", name: "Cấp thoát nước", icon: "water", disc: "CN", up: "CN",
    kw: ["cap nuoc", "thoat nuoc", "cap thoat nuoc", "ctn", "plumb", "plumbing", "nuoc", "ve sinh"], ext: [] },
  { code: "06", name: "Điều hòa & Thông gió", icon: "hvac", disc: "HV", up: "HV",
    kw: ["hvac", "acmv", "dieu hoa", "thong gio", "ong gio", "mech", "mechanical", "may lanh"], ext: [] },
  { code: "07", name: "PCCC", icon: "fire", disc: "PC", up: "PC",
    kw: ["pccc", "fire", "chua chay", "bao chay", "sprinkler", "fp", "thoat nan"], ext: [] },
  { code: "08", name: "Nội thất", icon: "interior", disc: "NT", up: "NT",
    kw: ["noi that", "nt", "interior", "id", "furniture", "do go", "phoi canh", "render", "moodboard", "vat lieu"], ext: ["skp", "max", "3dm"] },
  { code: "09", name: "Phối hợp liên ngành", icon: "coord", disc: "", up: "*",
    kw: ["phoi hop", "clash", "rfi", "bcf", "coordination", "tong hop", "navis", "lien nganh", "va cham"], ext: ["nwd", "nwc", "bcfzip", "bcf"] },
  { code: "10", name: "Khối lượng & Dự toán (BOQ)", icon: "boq", disc: "QS", up: "QS",
    kw: ["boq", "khoi luong", "du toan", "bao gia", "qs", "bang gia", "quyet toan", "thanh toan"], ext: [] },
  { code: "11", name: "Thi công & Sản xuất", icon: "build", disc: "TC", up: "TC,NT",
    kw: ["thi cong", "shop", "shopdrawing", "san xuat", "xuong", "bien phap", "tien do", "nhat ky", "cong truong"], ext: ["mpp"] },
  { code: "12", name: "QA/QC & Nghiệm thu", icon: "qc", disc: "", up: "QAQC",
    kw: ["nghiem thu", "ncr", "itp", "qa", "qc", "kiem tra", "bien ban", "thi nghiem", "kiem dinh", "punch"], ext: [] },
  { code: "13", name: "Bàn giao & Vận hành", icon: "handover", disc: "", up: "*",
    kw: ["ban giao", "hoan cong", "as built", "asbuilt", "van hanh", "bao tri", "o&m", "om", "bao hanh", "handover"], ext: [] }
];

const KIND_BY_EXT = {
  dwg: "cad", dxf: "cad", dwt: "cad", dwf: "cad", dwfx: "cad", rvt: "bim", rfa: "bim", rte: "bim", ifc: "bim", nwd: "bim", nwc: "bim", nwf: "bim", bcf: "bim", bcfzip: "bim", pln: "bim",
  skp: "model", "3dm": "model", max: "model", blend: "model", fbx: "model", obj: "model", "3ds": "model", c4d: "model", glb: "model", gltf: "model", stl: "model",
  pdf: "pdf",
  jpg: "image", jpeg: "image", png: "image", webp: "image", gif: "image", bmp: "image", tif: "image", tiff: "image", heic: "image", avif: "image", svg: "image",
  psd: "design", ai: "design", indd: "design",
  docx: "word", doc: "word", rtf: "word", odt: "word",
  xlsx: "excel", xls: "excel", xlsm: "excel", csv: "excel", ods: "excel",
  pptx: "ppt", ppt: "ppt", odp: "ppt",
  txt: "text", md: "text",
  mpp: "schedule", xer: "schedule",
  kml: "map", kmz: "map", geojson: "map", shp: "map", gpx: "map", e57: "map", las: "map",
  mp4: "video", mov: "video", avi: "video", mkv: "video",
  zip: "zip", rar: "archive", "7z": "archive"
};
const KIND_LABEL = {
  cad: "AutoCAD", bim: "BIM, Revit, IFC, Navisworks", model: "Mô hình 3D", pdf: "PDF", image: "Ảnh", design: "Tệp thiết kế đồ họa",
  word: "Word", excel: "Excel", ppt: "PowerPoint", text: "Văn bản", schedule: "Tiến độ", map: "Bản đồ, quét 3D", video: "Video",
  zip: "Nén .zip", archive: "Nén khác", other: "Khác"
};
/* Kiểu MIME được phép xem trực tiếp trên trình duyệt (còn lại luôn tải về) */
const INLINE_MIME = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif" };

const ISSUE_TYPES = { clash: ["XD", "Xung đột liên ngành"], rfi: ["RFI", "Yêu cầu làm rõ (RFI)"], ncr: ["NCR", "Không phù hợp (NCR)"], change: ["TD", "Thay đổi, phát sinh"] };
const SEVERITY = { low: "Thấp", medium: "Trung bình", high: "Cao", critical: "Nghiêm trọng" };
const ISSUE_STATUS = { open: "Mở", progress: "Đang xử lý", review: "Chờ xác nhận", closed: "Đã đóng" };
const CDE_STATUS = { wip: "Đang làm", shared: "Chia sẻ", published: "Phát hành", archived: "Lưu trữ" };
const ACCEPT_RESULT = { pass: "Đạt", conditional: "Đạt có điều kiện", fail: "Không đạt" };
const PROJECT_TYPES = ["Nhà phố", "Biệt thự", "Căn hộ", "Văn phòng", "Khách sạn", "Resort", "Nhà hàng, cà phê", "Showroom, thương mại", "Công trình công cộng", "Khác"];
const SCOPES = ["Thiết kế", "Thi công", "Thiết kế và thi công (trọn gói)", "Quản lý dự án, giám sát"];
const CONTRACT_FORMS = ["Hợp đồng theo Nghị định 210/2026/NĐ-CP", "FIDIC Red Book 2017 (chủ đầu tư thiết kế)", "FIDIC Yellow Book 2017 (nhà thầu thiết kế, thi công)", "FIDIC Silver Book 2017 (EPC/chìa khóa trao tay)", "Khác"];

/* Checklist cổng giai đoạn: điều kiện để chuyển sang giai đoạn sau. e: mã lỗi E1–E11 liên quan; f: thư mục minh chứng */
const GATES = {
  P0: [
    { t: "Hợp đồng hoặc thỏa thuận đã ký, phạm vi công việc và sản phẩm bàn giao rõ ràng", f: "00" },
    { t: "Nhiệm vụ thiết kế, yêu cầu của chủ đầu tư được chủ đầu tư xác nhận", f: "00" },
    { t: "Khảo sát, đo đạc hiện trạng có biên bản; ảnh và bản vẽ hiện trạng đã lưu", e: "E11", f: "01" },
    { t: "Danh sách thành viên, chủ trì từng bộ môn và ma trận trách nhiệm đã lập" },
    { t: "Quy định chung của hồ sơ: đơn vị (mm), cao độ chuẩn ±0.000, danh mục tỷ lệ, quy tắc đặt tên tệp và mã sửa đổi", e: "E3, E4, E5" },
    { t: "Kế hoạch thực hiện BIM hoặc quy định định dạng trao đổi (DWG, IFC), phiên bản phần mềm, mức độ chi tiết", e: "E8" }
  ],
  P1: [
    { t: "Hồ sơ kiến trúc, kết cấu, điện, cấp thoát nước, điều hòa, PCCC, nội thất đều có bản ở trạng thái Phát hành" },
    { t: "Đã chồng bản vẽ hoặc kiểm tra va chạm nội thất, trần, vách với kết cấu (dầm, cột, vách chịu lực)", e: "E1", f: "09" },
    { t: "Có mặt bằng trần tổng hợp nội thất × MEP, ghi cao độ đáy ống, đáy dầm", e: "E2", f: "09" },
    { t: "Bảng cao độ chuẩn đã đối chiếu với mặt bằng trần, mặt cắt, chi tiết", e: "E3" },
    { t: "Đơn vị và tỷ lệ thống nhất giữa các tệp bản vẽ", e: "E4" },
    { t: "Phối cảnh (kể cả phối cảnh AI) đã đối chiếu với bản vẽ kỹ thuật và ghi căn cứ", e: "E5, E9" },
    { t: "Bảng mã vật liệu, bảng thống kê đồ đạc khớp với mặt bằng bố trí", e: "E6", f: "08" },
    { t: "Đã kiểm tra khoảng hở vận hành, cửa thăm kỹ thuật, lối thoát nạn, yêu cầu PCCC", e: "E7", f: "07" },
    { t: "BOQ lập từ bản vẽ phát hành; số liệu thuyết minh khớp bản vẽ", e: "E10", f: "10" },
    { t: "Hồ sơ thiết kế được chủ đầu tư phê duyệt; thẩm định, thẩm duyệt theo quy định nếu thuộc diện", f: "00" }
  ],
  P2: [
    { t: "Giấy phép xây dựng hoặc căn cứ miễn giấy phép (nếu thuộc diện)", f: "00" },
    { t: "Biện pháp thi công, tiến độ và kế hoạch an toàn được duyệt", f: "11" },
    { t: "Bản vẽ thi công chi tiết (shop drawing) được duyệt trước khi thi công", f: "11" },
    { t: "Đã nghiệm thu công việc xây dựng, bộ phận, giai đoạn và có biên bản", f: "12" },
    { t: "Các NCR của giai đoạn thi công xây dựng đã đóng" },
    { t: "Nhật ký thi công được ghi đầy đủ", f: "11" }
  ],
  P3: [
    { t: "Mẫu vật liệu, mẫu hoàn thiện (sample, mock-up) được chủ đầu tư duyệt", e: "E6, E9", f: "08" },
    { t: "Đo lại kích thước thực tế tại công trường trước khi sản xuất đồ gỗ", e: "E1, E11", f: "11" },
    { t: "Shop drawing đồ gỗ, trần, vách được duyệt", f: "11" },
    { t: "Cao độ trần thực tế khớp mặt bằng trần tổng hợp", e: "E2, E3", f: "12" },
    { t: "Cửa thăm kỹ thuật, khoảng hở vận hành, lối thoát nạn được giữ đúng thiết kế", e: "E7", f: "12" },
    { t: "Thiết bị điện, chiếu sáng, miệng gió, đầu báo, đầu phun lắp hoàn chỉnh theo trần tổng hợp", e: "E2" },
    { t: "Vệ sinh công nghiệp, bảo vệ thành phẩm" }
  ],
  P4: [
    { t: "Thử nghiệm, chạy thử hệ thống điện, nước, điều hòa, PCCC có kết quả đạt", f: "12" },
    { t: "Văn bản nghiệm thu hoặc chấp thuận kết quả nghiệm thu về PCCC theo quy định (nếu thuộc diện)", e: "E7", f: "12" },
    { t: "Danh sách tồn tại (punch list) đã khắc phục", f: "12" },
    { t: "Không còn NCR đang mở" },
    { t: "Biên bản nghiệm thu hoàn thành hạng mục, công trình đưa vào sử dụng", f: "12" }
  ],
  P5: [
    { t: "Hồ sơ hoàn công (as-built) các bộ môn", f: "13" },
    { t: "Quy trình vận hành, bảo trì (O&M) và tài liệu thiết bị", f: "13" },
    { t: "Đào tạo vận hành cho chủ đầu tư, có biên bản", f: "13" },
    { t: "Biên bản bàn giao công trình, chìa khóa, thiết bị", f: "13" },
    { t: "Phiếu bảo hành vật tư, thiết bị; thời hạn bảo hành ghi rõ", f: "13" },
    { t: "Quyết toán khối lượng hoàn thành", f: "10" }
  ],
  P6: [
    { t: "Lịch kiểm tra bảo hành định kỳ đã lập" },
    { t: "Sổ theo dõi yêu cầu bảo hành, thời gian khắc phục" },
    { t: "Biên bản hết thời hạn bảo hành, hoàn trả bảo lãnh bảo hành", f: "13" }
  ]
};

/* Kế hoạch kiểm tra, thử nghiệm (ITP) mẫu cho hạng mục hoàn thiện nội thất */
const ITP = [
  ["Trần", "Trần thạch cao: khung xương, khoảng cách ty treo, cao độ, độ phẳng, cửa thăm"],
  ["Trần", "Vị trí đèn, miệng gió, đầu báo khói, đầu phun khớp mặt bằng trần tổng hợp"],
  ["Vách, ốp", "Vách ngăn: vị trí, độ thẳng đứng, chi tiết liên kết với kết cấu"],
  ["Vách, ốp", "Ốp gỗ, ốp đá: độ ẩm vật liệu, kích thước, mạch ghép, màu theo mẫu duyệt"],
  ["Sàn", "Sàn gỗ, sàn đá, gạch: độ phẳng, cao độ hoàn thiện, khe co giãn"],
  ["Sơn, phủ", "Sơn: số lớp, độ phủ, màu theo mẫu, bề mặt không loang"],
  ["Đồ gỗ", "Đồ gỗ sản xuất: kích thước so với đo thực tế, phụ kiện, bản lề, ray"],
  ["Đồ gỗ", "Lắp đặt đồ gỗ: cân chỉnh, khe hở, không vướng cửa và thiết bị"],
  ["Thiết bị", "Thiết bị vệ sinh: chống thấm, thử nước, độ dốc thoát sàn"],
  ["Thiết bị", "Điện chiếu sáng: vị trí, công tắc, ổ cắm, độ rọi theo thiết kế"],
  ["PCCC", "Lối thoát nạn, vật liệu hoàn thiện theo yêu cầu an toàn cháy, đèn thoát hiểm"]
];

/* Hồ sơ bàn giao, đưa công trình vào sử dụng */
const HANDOVER = [
  ["Hồ sơ", "Bản vẽ hoàn công kiến trúc, kết cấu, nội thất"],
  ["Hồ sơ", "Bản vẽ hoàn công điện, cấp thoát nước, điều hòa, PCCC"],
  ["Hồ sơ", "Chứng chỉ xuất xứ, chất lượng (CO, CQ) vật tư, thiết bị"],
  ["Hồ sơ", "Biên bản nghiệm thu các hạng mục, kết quả thử nghiệm"],
  ["Pháp lý", "Văn bản nghiệm thu hoặc chấp thuận kết quả nghiệm thu PCCC (nếu thuộc diện)"],
  ["Pháp lý", "Biên bản kiểm định thiết bị có yêu cầu nghiêm ngặt về an toàn (thang máy… nếu có)"],
  ["Vận hành", "Tài liệu hướng dẫn vận hành, bảo trì (O&M) từng hệ thống"],
  ["Vận hành", "Danh mục vật tư dự phòng, bảng mã vật liệu để thay thế"],
  ["Vận hành", "Đào tạo nhân sự vận hành của chủ đầu tư"],
  ["Bàn giao", "Bàn giao chìa khóa, thẻ, mật khẩu thiết bị"],
  ["Bàn giao", "Phiếu bảo hành và đầu mối liên hệ bảo hành"],
  ["Bàn giao", "Biên bản bàn giao đưa công trình vào sử dụng"]
];

/* Văn bản pháp lý: tình trạng kiểm chứng tại thời điểm soạn (12/2026). Luôn đối chiếu văn bản gốc trước khi trích dẫn. */
const LEGAL = [
  { so: "Luật số 135/2025/QH15", ten: "Luật Xây dựng", hl: "Thông qua 10/12/2025; hiệu lực 01/7/2026 (một số khoản hiệu lực 01/01/2026)", tt: "con",
    ghi: "Thay thế Luật Xây dựng số 50/2014/QH13 và các luật sửa đổi. Đã đối chiếu Công báo Chính phủ (congbao.chinhphu.vn).", nguon: "https://congbao.chinhphu.vn/van-ban/luat-so-135-2025-qh15-468695.htm" },
  { so: "Nghị định số 207/2026/NĐ-CP", ten: "Quy định chi tiết về quản lý chất lượng, thi công xây dựng và bảo trì công trình xây dựng", hl: "Ban hành 15/6/2026; hiệu lực 01/7/2026", tt: "con",
    ghi: "Thay thế Nghị định số 06/2021/NĐ-CP. Đã đối chiếu thông cáo báo chí của Bộ Xây dựng; cần đọc quy định chuyển tiếp cho dự án đang triển khai.", nguon: "https://thuvienphapluat.vn/van-ban/Xay-dung-Do-thi/Nghi-dinh-207-2026-ND-CP-huong-dan-Luat-Xay-dung-quan-ly-chat-luong-thi-cong-xay-dung-701883.aspx" },
  { so: "Nghị định số 217/2026/NĐ-CP", ten: "Quy định chi tiết về quản lý hoạt động xây dựng", hl: "Ban hành 19/6/2026; hiệu lực 01/7/2026", tt: "can",
    ghi: "Thay thế Nghị định số 175/2024/NĐ-CP. Thông tin từ các trang pháp lý thứ cấp; một nguồn ghi ngày hiệu lực khác. Cần đối chiếu văn bản gốc.", nguon: "https://xaydung247.com/van-ban/nghi-dinh-217-2026-nd-cp/" },
  { so: "Nghị định số 210/2026/NĐ-CP", ten: "Quy định chi tiết về hợp đồng xây dựng", hl: "Ban hành 15/6/2026; hiệu lực 01/7/2026", tt: "can",
    ghi: "Thay thế Nghị định số 37/2015/NĐ-CP và Nghị định số 50/2021/NĐ-CP. Thông tin từ báo chuyên ngành và hãng luật; cần đối chiếu văn bản gốc trước khi áp dụng chi tiết (tạm ứng, điều chỉnh giá…).", nguon: "https://baodauthau.vn/nghi-dinh-moi-ve-hop-dong-xay-dung-sap-co-hieu-luc-rong-duong-thao-go-vuong-mac-thuc-tien-post201335.html" },
  { so: "Luật số 55/2024/QH15", ten: "Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ", hl: "Thông qua 29/11/2024; hiệu lực 01/7/2025", tt: "con",
    ghi: "Hướng dẫn bởi Nghị định số 105/2025/NĐ-CP. Có nguồn nêu luật được sửa đổi bởi Luật số 135/2025/QH15; cần kiểm tra văn bản hợp nhất.", nguon: "https://thuvienphapluat.vn/van-ban/Xay-dung-Do-thi/Luat-Phong-chay-chua-chay-cuu-nan-cuu-ho-2024-so-55-2024-QH15-621347.aspx" },
  { so: "QCVN 06:2022/BXD và Sửa đổi 1:2023", ten: "Quy chuẩn kỹ thuật quốc gia về an toàn cháy cho nhà và công trình", hl: "Đang áp dụng theo các văn bản trả lời của Bộ Xây dựng năm 2025", tt: "can",
    ghi: "Chưa thấy bản thay thế đã ban hành; các thông tin về \"QCVN 06:2025\" chỉ là dự thảo. Kiểm tra tại moc.gov.vn trước khi áp dụng.", nguon: "https://moc.gov.vn/vn/tin-tuc/1331/89605/tra-loi-kien-nghi-cong-dan-ve-qcvn-06-ve-an-toan-chay-cho-nha-va-cong-trinh.aspx" },
  { so: "Quyết định số 258/QĐ-TTg ngày 17/3/2023", ten: "Phê duyệt lộ trình áp dụng mô hình thông tin công trình (BIM) trong hoạt động xây dựng", hl: "Theo tóm tắt tra cứu", tt: "can",
    ghi: "Từ 2024 áp dụng cho công trình cấp I, cấp đặc biệt; từ 2026 bổ sung công trình cấp II (theo tóm tắt). Chưa đối chiếu văn bản gốc; cần xem lại theo Luật Xây dựng 2025.", nguon: "" },
  { so: "FIDIC 2017 (Red, Yellow, Silver Book)", ten: "Điều kiện hợp đồng quốc tế của FIDIC", hl: "Theo hợp đồng cụ thể", tt: "can",
    ghi: "Số điều theo bản 2017; FIDIC 1999 đánh số khác. Điều kiện riêng của từng hợp đồng có thể sửa đổi; phải đọc hợp đồng cụ thể.", nguon: "https://fidic.org" },
  { so: "Nghị định số 06/2021/NĐ-CP", ten: "Quản lý chất lượng, thi công xây dựng và bảo trì công trình", hl: "Hết hiệu lực từ 01/7/2026", tt: "het",
    ghi: "Được thay bởi Nghị định số 207/2026/NĐ-CP. Chỉ dùng cho việc đã thực hiện trước ngày 01/7/2026 theo quy định chuyển tiếp.", nguon: "" },
  { so: "Nghị định số 175/2024/NĐ-CP", ten: "Quản lý hoạt động xây dựng", hl: "Hết hiệu lực từ 01/7/2026", tt: "het", ghi: "Được thay bởi Nghị định số 217/2026/NĐ-CP.", nguon: "" },
  { so: "Nghị định số 37/2015/NĐ-CP (sửa đổi bởi 50/2021/NĐ-CP)", ten: "Hợp đồng xây dựng", hl: "Hết hiệu lực từ 01/7/2026", tt: "het",
    ghi: "Được thay bởi Nghị định số 210/2026/NĐ-CP. Hợp đồng đã ký trước đó thực hiện theo quy định chuyển tiếp.", nguon: "" }
];
const LEGAL_STATUS = { con: "Đã kiểm chứng, còn hiệu lực", can: "Cần đối chiếu văn bản gốc", het: "Hết hiệu lực" };

const DEFAULT_SETTINGS = {
  company: "JPC Không Gian Xanh (KGX)",
  owner_name: "TS. Bùi Bá Nguyên Khanh",
  owner_title: "CEO",
  phones: "0966 100 200 – 0937 366 888",
  address: "Số 15B Nguyễn Lương Bằng, Phường Tân Mỹ, TP. Hồ Chí Minh",
  email: "",
  website: "https://khonggianxanh.com",
  slogan: "Quản lý dự án liên ngành & đồng bộ",
  max_upload_mb: ""
};

function meta() {
  return {
    roles: ROLES, projectRoles: PROJECT_ROLES, disciplines: DISCIPLINES, matrixDisc: MATRIX_DISC, phases: PHASES, phaseGroups: PHASE_GROUPS,
    folders: FOLDERS, kindByExt: KIND_BY_EXT, kindLabel: KIND_LABEL, issueTypes: ISSUE_TYPES, severity: SEVERITY, issueStatus: ISSUE_STATUS,
    cdeStatus: CDE_STATUS, acceptResult: ACCEPT_RESULT, projectTypes: PROJECT_TYPES, scopes: SCOPES, contractForms: CONTRACT_FORMS,
    legal: LEGAL, legalStatus: LEGAL_STATUS
  };
}

module.exports = {
  ROLES, PROJECT_ROLES, DISCIPLINES, MATRIX_DISC, PHASES, PHASE_GROUPS, FOLDERS, KIND_BY_EXT, KIND_LABEL, INLINE_MIME,
  ISSUE_TYPES, SEVERITY, ISSUE_STATUS, CDE_STATUS, ACCEPT_RESULT, PROJECT_TYPES, SCOPES, CONTRACT_FORMS,
  GATES, ITP, HANDOVER, LEGAL, LEGAL_STATUS, DEFAULT_SETTINGS, meta
};
