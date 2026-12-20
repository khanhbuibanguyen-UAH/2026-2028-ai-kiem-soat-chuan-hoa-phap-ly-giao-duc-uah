/* Kiểm soát liên ngành: ma trận lỗi đối kháng E1–E11 × phần mềm, FIDIC, QA/QC, máy tính ảnh hưởng, kiểm tra tự động trên hồ sơ.
   Chuyển từ app truy vết của kho (index.html), chỉnh lời văn cho dự án thực tế. */
import { noAccent } from "./core.js";

export const TV_DISC = [["NT", "Nội thất"], ["KT", "Kiến trúc"], ["KC", "Kết cấu"], ["DI", "Điện, chiếu sáng"], ["CN", "Cấp thoát nước"], ["HV", "Điều hòa, thông gió"], ["PC", "Phòng cháy chữa cháy"], ["QS", "Khối lượng, dự toán"]];
export const TV_SW = [["revit", "Revit, BIM"], ["cad", "AutoCAD 2D"], ["skp", "SketchUp"], ["conv", "Chuyển đổi giữa phần mềm"]];
export const TV_LV = { auto: ["ok", "Có công cụ"], manual: ["warn", "Thủ công"], blind: ["crit", "Điểm mù"] };
export const TV_ERR = [
  { id: "E1", ten: "Va chạm đồ nội thất, trần, vách với kết cấu (dầm, cột, vách chịu lực)", cap: [["NT", "KC"], ["KT", "KC"]],
    sw: { revit: ["auto", "Interference Check trong Revit, hoặc Clash Detective (Navisworks Manage) khi liên kết mô hình kết cấu"], cad: ["manual", "Chồng bản vẽ (xref) kiến trúc, kết cấu, nội thất rồi kiểm tra bằng mắt"], skp: ["blind", "Không có công cụ kiểm tra va chạm tích hợp; mô hình thường bỏ dầm, cột; có thể quản lý va chạm qua Trimble Connect"], conv: ["blind", "Xuất SketchUp sang CAD hoặc IFC thường không kèm khối kết cấu"] },
    diem: "Bản vẽ nội thất dựng trên nền kiến trúc, không có lớp kết cấu; phối cảnh bỏ qua dầm, cột nên đồ gỗ, trần, vách được vẽ xuyên qua kết cấu.",
    hq: "Đồ gỗ đã sản xuất không lắp được, phải cắt sửa hoặc làm lại; trần, vách phải đổi vị trí; hạng mục hoàn thiện chậm và kéo theo các hạng mục sau.",
    boq: "Phát sinh khối lượng tháo dỡ và làm lại; đồ gỗ sản xuất theo kích thước sai phải tính lại; khối lượng ban đầu trong BOQ không còn đúng.",
    qa: "Thiếu bước phối hợp liên môn và kiểm tra va chạm trước khi phát hành bản vẽ.", qc: "Nghiệm thu phát hiện sai vị trí, lập phiếu không phù hợp (NCR), yêu cầu sửa chữa.",
    fidic: "1.9 (Red Book: bản vẽ chậm hoặc sai do bên giao), 13 (thay đổi), 8.5 (gia hạn), 20.2 (khiếu nại). Nếu nhà thầu thiết kế (Yellow Book): 5.8 lỗi thiết kế, 7.5 khuyết tật và từ chối, chi phí do nhà thầu chịu.",
    ks: "Liên kết mô hình hoặc bản vẽ kết cấu vào hồ sơ nội thất; kiểm tra va chạm trước mỗi lần phát hành; ghi lỗi, người xử lý, hạn xử lý (BCF hoặc sổ vấn đề).", app: "Gợi ý khi dự án có hồ sơ nội thất mà chưa có hồ sơ kết cấu, hoặc các bản vẽ DXF không có lớp kết cấu." },
  { id: "E2", ten: "Va chạm trần, đèn, đồ trang trí với hệ MEP (ống gió, ống nước, máng cáp, đầu phun chữa cháy)", cap: [["NT", "HV"], ["NT", "CN"], ["NT", "DI"], ["NT", "PC"]],
    sw: { revit: ["auto", "Kiểm tra va chạm khi liên kết mô hình MEP (Interference Check, Navisworks)"], cad: ["manual", "Chồng mặt bằng trần với mặt bằng MEP"], skp: ["blind", "Thường không dựng hệ MEP"], conv: ["blind", "Hệ MEP không đi kèm khi trao đổi mô hình kiến trúc, nội thất"] },
    diem: "Mặt bằng trần ghi cao độ theo thẩm mỹ nhưng không kiểm tra khoảng cần cho ống gió, ống thoát có độ dốc, máng cáp; đèn, miệng gió, đầu báo khói, đầu phun đặt trùng vị trí trang trí.",
    hq: "Phải hạ cao độ trần, mất chiều cao thông thủy; đổi vị trí đèn, miệng gió; có thể không đạt khoảng cách bố trí đầu phun, đầu báo khi nghiệm thu PCCC.",
    boq: "Phát sinh tháo trần và làm lại, đổi chủng loại đèn, miệng gió; thay đổi khối lượng ống, phụ kiện.",
    qa: "Không có mặt bằng trần tổng hợp giữa nội thất và MEP.", qc: "Cao độ trần thực tế khác thiết kế; NCR; nghiệm thu PCCC có thể không đạt.",
    fidic: "1.5 (thứ tự ưu tiên tài liệu khi bản vẽ mâu thuẫn), 1.9, 13, 8.5, 20.2; Yellow Book: 5.8.",
    ks: "Lập mặt bằng trần tổng hợp; ghi cao độ đáy ống, đáy dầm; kiểm tra khoảng trống trên trần trước khi chốt cao độ.", app: "Gợi ý khi dự án chưa có hồ sơ MEP hoặc bản vẽ DXF không có lớp MEP; liệt kê cao độ đọc được trên từng bản vẽ." },
  { id: "E3", ten: "Sai lệch cao độ giữa mặt bằng trần, mặt cắt, chi tiết", cap: [["NT", "KT"], ["NT", "KC"]],
    sw: { revit: ["auto", "Cao độ lấy từ một mô hình nên các bản vẽ cùng nguồn; vẫn sai nếu ghi chú nhập tay"], cad: ["manual", "Mỗi bản vẽ ghi cao độ riêng, dễ lệch khi sửa một bản"], skp: ["blind", "Cao độ trong mô hình không liên kết với ghi chú bản vẽ"], conv: ["manual", "Cao độ gốc (±0.000) có thể lệch khi chèn tệp"] },
    diem: "Sửa cao độ ở một bản vẽ mà không cập nhật bản khác; cao độ hoàn thiện chưa tính lớp hoàn thiện sàn, trần.",
    hq: "Thi công theo các bản vẽ khác nhau; cửa, tủ, trần lệch nhau; phải chờ làm rõ (RFI).",
    boq: "Chiều cao vách, ốp, rèm, tủ tính sai; khối lượng chênh lệch.",
    qa: "Không có bảng cao độ chuẩn dùng chung cho toàn hồ sơ.", qc: "Đo kiểm cao độ khi nghiệm thu không khớp bản vẽ.",
    fidic: "1.5, 1.9 (chậm làm rõ), 4.7 (định vị theo dữ liệu tham chiếu), 13, 20.2.",
    ks: "Dùng một bảng cao độ chuẩn; kiểm tra chéo mặt bằng trần, mặt cắt, chi tiết trước khi phát hành.", app: "Liệt kê cao độ ghi trên từng bản vẽ DXF; cảnh báo khi mặt bằng trần và mặt cắt không có cao độ trùng nhau." },
  { id: "E4", ten: "Sai đơn vị, tỷ lệ (mm, cm, m; tỷ lệ in)", cap: [["NT", "KT"], ["NT", "QS"]],
    sw: { revit: ["auto", "Đơn vị dự án thống nhất trong mô hình"], cad: ["manual", "Đơn vị ($INSUNITS) có thể khác nhau giữa các tệp; tỷ lệ ghi tay"], skp: ["manual", "Đơn vị đặt trong Model Info; dễ lệch khi xuất, nhập"], conv: ["blind", "Chèn, xuất giữa phần mềm có thể phóng to hoặc thu nhỏ 10, 100, 1000 lần"] },
    diem: "Bản vẽ ghi tỷ lệ khác tỷ lệ in; các tệp DXF dùng đơn vị khác nhau; đo trên bản in sai tỷ lệ.",
    hq: "Đồ gỗ, vật liệu đặt hàng sai kích thước, phải sản xuất lại.",
    boq: "Khối lượng diện tích, chiều dài sai theo hệ số đơn vị hoặc tỷ lệ.",
    qa: "Không có quy định đơn vị, tỷ lệ chung cho hồ sơ.", qc: "Kích thước mẫu, sản phẩm khi giao hàng không khớp.",
    fidic: "1.5, 7.5 (khuyết tật, từ chối), 12 (đo lường và định giá), 13.",
    ks: "Quy định đơn vị (mm) và danh mục tỷ lệ cho từng loại bản vẽ; kiểm tra đơn vị tệp trước khi chèn.", app: "Đọc đơn vị ($INSUNITS) của từng tệp DXF và tỷ lệ ghi trên bản vẽ; cảnh báo khi đơn vị khác nhau." },
  { id: "E5", ten: "Lệch phiên bản giữa bản vẽ, mô hình 3D và phối cảnh", cap: [["NT", "KT"], ["NT", "QS"]],
    sw: { revit: ["auto", "Bản vẽ sinh từ mô hình; vẫn lệch nếu phối cảnh dựng ở phần mềm khác"], cad: ["manual", "Quản lý phiên bản bằng tên tệp, khung tên"], skp: ["manual", "Phối cảnh dễ xuất từ phương án cũ"], conv: ["blind", "Tệp trao đổi không mang trạng thái phiên bản"] },
    diem: "Phối cảnh, kể cả phối cảnh AI, dựng theo phương án cũ; nhiều tệp cùng tên khác phiên bản, không rõ bản hiện hành.",
    hq: "Báo giá, đặt hàng theo phương án cũ; tranh chấp \"làm đúng như phối cảnh\".",
    boq: "BOQ lập theo bản không hiện hành; phát sinh chênh lệch khi đối chiếu.",
    qa: "Thiếu quản lý phiên bản (mã sửa đổi, ngày phát hành, trạng thái).", qc: "Nghiệm thu theo bản vẽ khác bản thi công.",
    fidic: "1.5, 1.9, 13 (thay đổi), 20.2; với tài liệu do nhà thầu lập: 5.2 (tài liệu của nhà thầu).",
    ks: "Ghi mã sửa đổi và trạng thái CDE (Đang làm, Chia sẻ, Phát hành, Lưu trữ); chỉ một bản Phát hành cho mỗi bản vẽ; đối chiếu phối cảnh với bản vẽ trước khi trình.", app: "Phát hiện tệp cùng tên khác mã sửa đổi đang cùng ở trạng thái Chia sẻ hoặc Phát hành." },
  { id: "E6", ten: "Thiếu hoặc sai thông tin vật liệu, mã hiệu, bảng thống kê", cap: [["NT", "QS"]],
    sw: { revit: ["auto", "Bảng thống kê sinh từ mô hình nếu khai báo đủ thuộc tính"], cad: ["manual", "Thống kê đếm tay"], skp: ["manual", "Thống kê thủ công, hoặc từ thành phần nếu được đặt tên, gán thuộc tính đầy đủ"], conv: ["blind", "Thuộc tính vật liệu thường mất khi chuyển đổi"] },
    diem: "Phối cảnh thể hiện vật liệu nhưng bảng thống kê không ghi mã, quy cách; đếm tay bỏ sót.",
    hq: "Đặt mua sai vật tư, thiếu hàng, chờ hàng.",
    boq: "BOQ thiếu hạng mục hoặc sai quy cách, đơn giá; phát sinh sau khi ký hợp đồng.",
    qa: "Không có danh mục mã vật liệu dùng chung.", qc: "Vật liệu đến công trường không khớp mẫu đã duyệt.",
    fidic: "12 (đo lường và định giá theo BOQ), 13, 7 (vật tư và tay nghề), 20.2.",
    ks: "Lập bảng mã vật liệu chung; sinh bảng thống kê từ mô hình hoặc đối chiếu chéo với mặt bằng bố trí.", app: "Cảnh báo khi đã có hồ sơ nội thất mà thư mục Khối lượng & Dự toán chưa có bảng tính." },
  { id: "E7", ten: "Vi phạm khoảng hở vận hành, bảo trì, thoát nạn, PCCC", cap: [["NT", "PC"], ["NT", "DI"], ["NT", "CN"]],
    sw: { revit: ["manual", "Kiểm tra được nếu dựng vùng trống vận hành (clearance) trong mô hình"], cad: ["manual", "Kiểm tra bằng mắt trên mặt bằng"], skp: ["blind", "Không kiểm tra quy chuẩn"], conv: ["blind", "Vùng trống ảo không đi kèm khi trao đổi"] },
    diem: "Cửa mở vướng tủ; lối thoát nạn bị đồ đạc thu hẹp; tủ điện, van, hộp kỹ thuật bị ốp kín không có cửa thăm.",
    hq: "Không được nghiệm thu PCCC hoặc vận hành; phải tháo dỡ, làm lại; chậm đưa vào sử dụng.",
    boq: "Phát sinh cửa thăm, đổi kích thước đồ đạc, đổi vật liệu chống cháy.",
    qa: "Không có danh mục kiểm tra khoảng hở và yêu cầu PCCC trong quy trình thiết kế.", qc: "Nghiệm thu PCCC, vận hành không đạt.",
    fidic: "1.13 (tuân thủ pháp luật), 7.5, 8.5, 20.2.",
    ks: "Dựng vùng trống vận hành, thoát nạn trong mô hình; kiểm tra theo quy chuẩn PCCC hiện hành.", app: "Không kiểm tra tự động; nằm trong checklist cổng giai đoạn Thiết kế và Hoàn thiện nội thất." },
  { id: "E8", ten: "Lỗi chuyển đổi, phiên bản giữa phần mềm (SketchUp, AutoCAD, Revit, IFC)", cap: [["NT", "KT"], ["NT", "QS"]],
    sw: { revit: ["manual", "Nhập SketchUp, CAD vào Revit mất thuộc tính, không thành đối tượng BIM; Revit không mở được tệp lưu bằng phiên bản mới hơn"], cad: ["manual", "Xuất 3D sang 2D mất lớp, đối tượng bị phá khối"], skp: ["manual", "Xuất DWG, IFC có thể mất đơn vị, lớp"], conv: ["blind", "Không có bước kiểm tra mô hình nhận được"] },
    diem: "Mô hình đẹp nhưng không có thuộc tính; khối lượng trích ra sai; các bên dùng phiên bản phần mềm khác nhau.",
    hq: "Mất thời gian dựng lại; sai khối lượng; chậm trao đổi giữa các bên.",
    boq: "Khối lượng trích từ mô hình chuyển đổi không tin cậy, phải đo lại.",
    qa: "Không có kế hoạch thực hiện BIM (BEP) quy định định dạng, phiên bản, mức độ chi tiết.", qc: "Không kiểm tra thuộc tính, đơn vị, lớp của mô hình nhận được trước khi dùng.",
    fidic: "1.5, 5.2 (tài liệu của nhà thầu), 13, 20.2; điều kiện riêng về BIM nếu có.",
    ks: "Thống nhất định dạng trao đổi (IFC, DWG), phiên bản phần mềm, mức độ chi tiết ngay từ đầu.", app: "Đọc phiên bản tệp DWG, DXF, SketchUp, Revit, IFC; cảnh báo khi phiên bản khác nhau." },
  { id: "E9", ten: "Phối cảnh (kể cả phối cảnh AI) không khớp bản vẽ kỹ thuật", cap: [["NT", "KT"], ["NT", "DI"], ["NT", "QS"]],
    sw: { revit: ["manual", "Phối cảnh dựng từ mô hình thì truy được về bản vẽ"], cad: ["blind", "Bản vẽ 2D không đối chiếu được với ảnh"], skp: ["manual", "Phối cảnh truy được về mô hình nếu mô hình được lưu"], conv: ["blind", "Ảnh tạo bằng AI không có mô hình nguồn"] },
    diem: "Ảnh tạo bằng AI thể hiện vật liệu, ánh sáng, kích thước không có trong bản vẽ; không truy được ảnh về mặt bằng, mặt cắt.",
    hq: "Chủ đầu tư duyệt theo ảnh; thi công không đạt như ảnh, phát sinh tranh chấp, làm lại.",
    boq: "Vật liệu, đèn trong ảnh không có trong BOQ; phát sinh khi chủ đầu tư yêu cầu \"như phối cảnh\".",
    qa: "Không có quy định ghi căn cứ cho phối cảnh (bản vẽ nguồn, phần mềm, prompt).", qc: "Mẫu vật liệu, ánh sáng thực tế khác phối cảnh đã duyệt.",
    fidic: "1.5 (tài liệu nào được ưu tiên), 13, 20.2.",
    ks: "Mỗi phối cảnh ghi căn cứ bản vẽ, phần mềm và prompt nếu dùng AI; ghi rõ phối cảnh chỉ minh họa, bản vẽ kỹ thuật được ưu tiên.", app: "Gợi ý khi thư mục Nội thất có nhiều ảnh phối cảnh mà không có mô hình 3D nguồn." },
  { id: "E10", ten: "Mâu thuẫn giữa thuyết minh, báo cáo thuyết trình và bản vẽ (diện tích, số lượng, cao độ)", cap: [["NT", "QS"], ["NT", "KT"]],
    sw: { revit: ["manual", "Số liệu trong mô hình đúng nhưng thuyết minh, slide nhập tay"], cad: ["manual", "Đối chiếu thủ công"], skp: ["manual", "Đối chiếu thủ công"], conv: ["blind", "Thuyết minh, slide không liên kết với mô hình"] },
    diem: "Số liệu trong thuyết minh, slide không cập nhật theo bản vẽ cuối.",
    hq: "Hồ sơ mời thầu mâu thuẫn; nhà thầu chào giá theo tài liệu có lợi; phát sinh làm rõ.",
    boq: "Khối lượng theo thuyết minh khác bản vẽ; tranh chấp khối lượng.",
    qa: "Không rà soát chéo tài liệu trước khi phát hành.", qc: "Phát hiện muộn khi đối chiếu hồ sơ thanh toán.",
    fidic: "1.5 (thứ tự ưu tiên tài liệu); Yellow Book 1.9 (lỗi trong Yêu cầu của Chủ đầu tư); 13; 20.2.",
    ks: "Lập bảng số liệu chuẩn (diện tích, số phòng, cao độ) và đối chiếu khi phát hành.", app: "Chưa so sánh tự động số liệu giữa thuyết minh và bản vẽ." },
  { id: "E11", ten: "Sai số liệu hiện trạng (đo đạc)", cap: [["NT", "KT"], ["NT", "KC"]],
    sw: { revit: ["manual", "Đúng bằng dữ liệu đo đưa vào"], cad: ["manual", "Đúng bằng dữ liệu đo đưa vào"], skp: ["manual", "Đúng bằng dữ liệu đo đưa vào"], conv: ["blind", "Sai số tích lũy khi vẽ lại từ hồ sơ cũ"] },
    diem: "Bản vẽ hiện trạng vẽ lại từ hồ sơ cũ, không đo kiểm; sai lệch cột, tường, cao độ sàn.",
    hq: "Bố trí, đồ gỗ đo theo bản vẽ phải điều chỉnh tại công trường.",
    boq: "Khối lượng thay đổi trên diện rộng.",
    qa: "Không có biên bản đo kiểm hiện trạng.", qc: "Không đo lại trước khi sản xuất đồ gỗ.",
    fidic: "4.7 (định vị, dữ liệu tham chiếu), 4.10 (sử dụng dữ liệu công trường), 4.12 (điều kiện vật chất không lường trước), 20.2.",
    ks: "Đo kiểm hiện trạng, quét 3D nếu có; đo lại hiện trường trước khi sản xuất.", app: "Cảnh báo khi dự án đã qua giai đoạn chuẩn bị mà thư mục Khảo sát hiện trạng chưa có tệp." }
];
export const TV_FIDIC = [
  ["1.5", "Thứ tự ưu tiên tài liệu (Priority of Documents)", "Bản vẽ, chỉ dẫn kỹ thuật, BOQ, thuyết minh mâu thuẫn nhau", "Xác định tài liệu nào thắng; ảnh hưởng BOQ và khối lượng thanh toán"],
  ["1.9", "Red Book: Bản vẽ hoặc chỉ dẫn chậm (Delayed Drawings or Instructions). Yellow Book: Lỗi trong Yêu cầu của Chủ đầu tư", "Bản vẽ phối hợp phát hành chậm hoặc sai", "Căn cứ gia hạn và chi phí cho nhà thầu"],
  ["1.13", "Tuân thủ pháp luật (Compliance with Laws)", "Thiết kế vi phạm quy chuẩn PCCC, thoát nạn", "Làm lại để đạt nghiệm thu"],
  ["4.7", "Định vị (Setting Out)", "Cao độ, mốc tham chiếu sai", "Gia hạn và chi phí nếu lỗi dữ liệu tham chiếu"],
  ["4.9", "Hệ thống quản lý chất lượng và kiểm tra tuân thủ (QM, CVS)", "Thiếu quy trình phối hợp, kiểm tra va chạm", "QA: quy trình phòng ngừa lỗi"],
  ["4.10, 4.12", "Sử dụng dữ liệu công trường; điều kiện vật chất không lường trước", "Hiện trạng sai so với hồ sơ", "Gia hạn, chi phí tùy rủi ro được phân bổ"],
  ["5.2, 5.8", "Yellow Book: Tài liệu của nhà thầu; Lỗi thiết kế (Design Error)", "Nhà thầu thiết kế và để lọt lỗi phối hợp", "Nhà thầu sửa bằng chi phí của mình"],
  ["7.3, 7.5, 7.6", "Kiểm tra; Khuyết tật và từ chối; Công việc sửa chữa", "Sản phẩm sai kích thước, sai vị trí", "QC: từ chối, sửa chữa, kiểm tra lại"],
  ["8.5, 8.8", "Gia hạn thời gian hoàn thành; Bồi thường chậm trễ (Delay Damages)", "Làm lại trên đường găng", "Thời gian và tiền bồi thường theo mức trong Dữ liệu hợp đồng, có mức trần"],
  ["12", "Đo lường và định giá (Measurement and Valuation)", "Khối lượng thực tế khác BOQ", "BOQ: thanh toán theo khối lượng đo"],
  ["13", "Thay đổi và điều chỉnh (13.3 Thủ tục thay đổi)", "Sửa thiết kế sau khi ký hợp đồng", "Định giá phát sinh, điều chỉnh thời gian"],
  ["20.2", "Khiếu nại thanh toán và/hoặc gia hạn", "Bên chịu ảnh hưởng muốn đòi thời gian, chi phí", "Thông báo trong 28 ngày kể từ khi biết sự việc; khiếu nại chi tiết trong 84 ngày"],
  ["21", "Tranh chấp và trọng tài", "Không thống nhất về trách nhiệm lỗi", "Chi phí, thời gian giải quyết tranh chấp"]
];
export const TV_FIDIC_NOTE = "Số điều theo bộ FIDIC 2017 (Red Book cho công trình do Chủ đầu tư thiết kế; Yellow Book cho nhà thầu thiết kế và thi công). Các điều 1.9, 4.7, 4.9, 8.5, 13.3, 20.2 (28 và 84 ngày), 5.8, 7.5 được đối chiếu qua bình luận của các hãng luật và mục lục sách; các điều còn lại theo hiểu biết chung về bản 2017, chưa đối chiếu nguyên văn. FIDIC 1999 đánh số khác (ví dụ khiếu nại ở 20.1 với 28 và 42 ngày, gia hạn ở 8.4, bồi thường chậm ở 8.7). Điều kiện riêng của từng hợp đồng có thể sửa đổi; phải đọc hợp đồng cụ thể.";
export const TV_QA = [
  "Bảng cao độ chuẩn, đơn vị (mm) và danh mục tỷ lệ dùng chung cho toàn hồ sơ.",
  "Liên kết nền kiến trúc, kết cấu, MEP vào bản vẽ nội thất trước khi bố trí.",
  "Kiểm tra va chạm trước mỗi lần phát hành (Revit, Navisworks; hoặc chồng bản vẽ với AutoCAD).",
  "Quản lý phiên bản: mã sửa đổi, ngày phát hành, trạng thái CDE trên khung tên; chỉ một bản Phát hành cho mỗi bản vẽ.",
  "Bảng thống kê sinh từ mô hình hoặc đối chiếu chéo với mặt bằng bố trí; bảng mã vật liệu dùng chung.",
  "Mỗi phối cảnh ghi căn cứ bản vẽ, phần mềm và prompt nếu dùng AI.",
  "Thống nhất định dạng trao đổi và phiên bản phần mềm ngay từ đầu (kế hoạch thực hiện BIM)."
];
export const TV_QC = [
  "Đối chiếu mặt bằng trần, mặt cắt, chi tiết về cao độ.",
  "Đối chiếu bảng thống kê với mặt bằng bố trí về số lượng, mã vật liệu.",
  "Đối chiếu phối cảnh với bản vẽ kỹ thuật về vật liệu, kích thước, ánh sáng.",
  "Đối chiếu thuyết minh, slide với bản vẽ về diện tích, số lượng, cao độ.",
  "Kiểm tra khoảng hở vận hành, thoát nạn, cửa thăm thiết bị.",
  "Ghi mọi lỗi vào sổ vấn đề (mã lỗi, người xử lý, hạn, trạng thái) và kiểm tra lại sau khi sửa."
];
export const errById = id => TV_ERR.find(e => e.id === id);

/* ---------- Máy tính ảnh hưởng (số liệu mặc định là ví dụ giả định) ---------- */
export const TV_CALC_DEF = { gthd: 6000000000, items: [["Tháo và làm lại trần thạch cao sảnh", 120, "m²", 450000, 60000], ["Sửa đồ gỗ ốp tường", 18, "m", 3500000, 250000], ["", 0, "", 0, 0]], hh: 10, ngay: 12, nguoi: 10, dgnc: 450000, gt: 6000000, phat: 0.05, tran: 10, dt: 80000000, qaN: 3, qaC: 5000000, gio: 16, dgGio: 300000, ai: "red" };
export function tvCalc(c) {
  const items = c.items.filter(r => r[1] > 0), rework = items.reduce((a, r) => a + r[1] * r[3], 0), demo = items.reduce((a, r) => a + r[1] * r[4], 0);
  const boq = (rework + demo) * (1 + c.hh / 100), thoigian = c.ngay * (c.nguoi * c.dgnc + c.gt), phatRaw = c.ngay * c.phat / 100 * c.gthd, phatCap = c.tran / 100 * c.gthd, phat = Math.min(phatRaw, phatCap);
  const coHoi = c.ngay * c.dt, qaqc = c.qaN * c.qaC, som = c.gio * c.dgGio, nhaThau = c.ai === "yellow" ? boq + thoigian + phat + qaqc : 0, cdt = c.ai === "yellow" ? coHoi : boq + thoigian + qaqc + coHoi;
  return { rework, demo, boq, thoigian, phat, phatCapped: phatRaw > phatCap, coHoi, qaqc, som, nhaThau, cdt, ty: c.gthd ? (boq / c.gthd * 100) : 0, laN: som ? Math.round((boq + thoigian + qaqc) / som) : 0 };
}

/* ---------- Kiểm tra tự động trên hồ sơ dự án ---------- */
export const TV_UNITS = { 0: "chưa khai báo", 1: "inch", 2: "feet", 4: "mm", 5: "cm", 6: "m" };
const DWG_VER = { AC1015: "AutoCAD 2000", AC1018: "AutoCAD 2004", AC1021: "AutoCAD 2007", AC1024: "AutoCAD 2010", AC1027: "AutoCAD 2013", AC1032: "AutoCAD 2018+" };
const noKey = s => noAccent(s).replace(/[^a-z0-9]+/g, "");
export function tvDisc(layer) {
  const tk = noAccent(layer).split(/[^a-z0-9]+/).filter(Boolean), t0 = tk[0] || "", any = re => tk.some(t => re.test(t));
  if (/^(s|kc)$/.test(t0) || any(/^(ketcau|struct|structural|beam|column|dam|cot)$/)) return "KC";
  if (/^(fp|pc|pccc)$/.test(t0) || any(/^(pccc|sprinkler|sprink|fire|baochay|chuachay)$/)) return "PC";
  if (/^(m|hv|hvac|dh)$/.test(t0) || any(/^(hvac|dieuhoa|duct|onggio|thonggio)$/)) return "HV";
  if (/^(e|di|dien|el)$/.test(t0) || any(/^(dien|chieusang|light|lighting|elec|electrical|den)$/)) return "DI";
  if (/^(p|cn|ctn|nuoc)$/.test(t0) || any(/^(nuoc|capnuoc|thoatnuoc|capthoatnuoc|plumb|plumbing)$/)) return "CN";
  if (/^(i|nt|id)$/.test(t0) || any(/^(noithat|furn|furniture|interior)$/)) return "NT";
  if (/^(a|kt)$/.test(t0) || any(/^(kientruc|arch|wall|tuong)$/)) return "KT";
  return "";
}
export function tvSw(f) {
  const m = f.meta || {};
  if (m.swver) return m.swver;
  if (m.acadver) { const k = String(m.acadver).match(/AC10\d\d/); return k && DWG_VER[k[0]] ? `${DWG_VER[k[0]]} (${k[0]})` : String(m.acadver); }
  return "";
}
/* files: tệp của dự án (từ API), folders: thư mục của dự án; project: thông tin dự án */
export function traceChecks(files, folders, project) {
  const out = [], codeOf = new Map();
  folders.forEach(d => { let x = d; for (let i = 0; i < 10 && x && x.parent_id; i++) x = folders.find(y => y.id === x.parent_id); codeOf.set(d.id, x ? x.code : ""); });
  const fc = f => codeOf.get(f.folder_id) || "";
  const live = files.filter(f => f.cde_status !== "archived");
  const pathOf = f => `${fc(f)}/${f.rel_path || f.name}`;
  const add = (e, lv, msg, fl) => out.push({ e, lv, msg, files: (fl || []).slice(0, 8).map(f => ({ id: f.id, name: f.name, path: pathOf(f) })) });
  const inF = code => live.filter(f => fc(f) === code);
  const cad = live.filter(f => f.kind === "cad" || f.kind === "bim" || f.kind === "model");
  const dxf = cad.filter(f => f.ext === "dxf"), parsed = dxf.filter(f => Array.isArray((f.meta || {}).layers));
  const ph = parseInt(String(project.phase || "P0").slice(1), 10) || 0;

  if (inF("08").length && !inF("03").length) add("E1", "warn", "Đã có hồ sơ nội thất nhưng thư mục Kết cấu chưa có tệp; chưa đối chiếu được va chạm đồ gỗ, trần, vách với dầm, cột.", inF("08").slice(0, 4));
  if (inF("08").length && !["04", "05", "06", "07"].some(c => inF(c).length)) add("E2", "warn", "Đã có hồ sơ nội thất nhưng các thư mục Điện, Cấp thoát nước, Điều hòa, PCCC chưa có tệp; trần và thiết bị chưa được phối hợp.", []);
  if (parsed.length) {
    const disc = new Set(parsed.flatMap(f => f.meta.layers.map(tvDisc)).filter(Boolean));
    if (!disc.has("KC")) add("E1", "info", "Các bản vẽ DXF không có lớp kết cấu (dầm, cột) để đối chiếu va chạm với nội thất.", parsed);
    if (!["HV", "CN", "DI", "PC"].some(d => disc.has(d))) add("E2", "info", "Các bản vẽ DXF không có lớp MEP (điều hòa, cấp thoát nước, điện, PCCC).", parsed);
    const un = new Map(); parsed.forEach(f => { if (f.meta.units != null) { const u = +f.meta.units; if (!un.has(u)) un.set(u, []); un.get(u).push(f); } });
    const real = [...un.keys()].filter(u => u !== 0);
    if (real.length > 1) add("E4", "warn", `Đơn vị bản vẽ không thống nhất: ${real.map(u => TV_UNITS[u] || "mã " + u).join(", ")}.`, real.flatMap(u => un.get(u)));
    if (un.has(0)) add("E4", "info", `${un.get(0).length} tệp DXF chưa khai báo đơn vị ($INSUNITS = 0).`, un.get(0));
    const scales = new Set(parsed.flatMap(f => f.meta.scales || []));
    if (scales.size > 4) add("E4", "info", `Bản vẽ ghi ${scales.size} tỷ lệ khác nhau (${[...scales].slice(0, 6).join(", ")}); kiểm tra tỷ lệ in.`, []);
    const tran = parsed.filter(f => /mbtran|matbangtran|tran(?!g)|ceiling|rcp/.test(noKey(f.name)) && (f.meta.levels || []).length);
    const cat = parsed.filter(f => /matcat|section/.test(noKey(f.name)) && (f.meta.levels || []).length);
    if (tran.length && cat.length) {
      const a = new Set(tran.flatMap(f => f.meta.levels)), b = new Set(cat.flatMap(f => f.meta.levels));
      if (![...a].some(x => b.has(x))) add("E3", "warn", `Cao độ ghi trên mặt bằng trần (${[...a].slice(0, 6).join("; ")}) và trên mặt cắt (${[...b].slice(0, 6).join("; ")}) không có giá trị trùng nhau; kiểm tra cao độ trần.`, tran.concat(cat));
    }
  }
  if (dxf.length && !parsed.length) add("", "info", "Các tệp DXF chưa có thông tin lớp, đơn vị; tải lên lại qua trang Nhập hồ sơ để trình duyệt đọc bản vẽ.", dxf.slice(0, 4));
  const fam = {};
  cad.forEach(f => { const v = tvSw(f); if (!v) return; const k = /^ifc/i.test(v) ? "IFC" : /revit/i.test(v) ? "Revit" : /sketchup/i.test(v) ? "SketchUp" : "AutoCAD"; (fam[k] = fam[k] || new Map()).set(v, (fam[k].get(v) || []).concat([f])); });
  Object.entries(fam).forEach(([k, m]) => { if (m.size > 1) add("E8", k === "Revit" ? "warn" : "info", `Tệp ${k} lưu bằng các phiên bản khác nhau: ${[...m.keys()].join("; ")}.${k === "Revit" ? " Revit không mở được tệp lưu bằng phiên bản mới hơn." : ""}`, [...m.values()].flat()); });
  const vtag = /(final|cuoi|moi|new|old|copy|bansao)$|(v|ver|rev|r|lan|ban)[a-z0-9]{1,2}$/;
  const normName = f => { const b = noKey(f.name.replace(/\.[^.]+$/, "")); return vtag.test(b) ? b.replace(/(final|cuoi|moi|new|old|copy|bansao)$/, "").replace(/(v|ver|rev|r|lan|ban)[a-z0-9]{1,2}$/, "") : b; };
  const grp = new Map();
  live.filter(f => ["cad", "bim", "model", "pdf"].includes(f.kind) && ["shared", "published"].includes(f.cde_status)).forEach(f => { const k = fc(f) + "|" + normName(f) + "." + f.ext; grp.set(k, (grp.get(k) || []).concat([f])); });
  [...grp.values()].filter(g => g.length > 1 && new Set(g.map(f => f.name + "|" + f.revision)).size > 1).slice(0, 6)
    .forEach(g => add("E5", "warn", `Có ${g.length} bản cùng bản vẽ đang ở trạng thái Chia sẻ/Phát hành: ${g.map(f => f.name + (f.revision ? ` (${f.revision})` : "")).join(", ")}; xác định bản hiện hành, chuyển bản cũ sang Lưu trữ.`, g));
  const imgs = inF("08").filter(f => f.kind === "image" && Math.max((f.meta || {}).w || 0, (f.meta || {}).h || 0) >= 600);
  const models = live.filter(f => f.kind === "model" || ["rvt", "ifc", "skp"].includes(f.ext));
  if (imgs.length >= 3 && !models.length) add("E9", "info", `Thư mục Nội thất có ${imgs.length} ảnh phối cảnh nhưng dự án không có mô hình 3D nguồn (.skp, .rvt, .ifc…); không truy được phối cảnh về bản vẽ.`, imgs.slice(0, 4));
  if (inF("08").length >= 3 && !inF("10").some(f => f.kind === "excel")) add("E6", "info", "Đã có hồ sơ nội thất nhưng thư mục Khối lượng & Dự toán chưa có bảng tính (BOQ, bảng thống kê vật liệu).", []);
  if (ph >= 1 && !inF("01").length) add("E11", "info", "Dự án đã qua giai đoạn chuẩn bị nhưng thư mục Khảo sát hiện trạng chưa có tệp; số liệu hiện trạng chưa có căn cứ đo kiểm.", []);
  const unrev = live.filter(f => ["cad", "bim", "pdf"].includes(f.kind) && f.cde_status === "published" && !f.revision);
  if (unrev.length) add("E5", "info", `${unrev.length} tệp đã Phát hành nhưng chưa ghi mã sửa đổi.`, unrev);
  return out;
}
