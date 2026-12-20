# Kiểm soát liêm chính học thuật đồ án

Ứng dụng web rà soát liêm chính học thuật và việc sử dụng trí tuệ nhân tạo (AI) trong đồ án, bài tập của sinh viên Khoa Kiến trúc Nội thất, Trường Đại học Kiến trúc Thành phố Hồ Chí Minh (UAH), cơ sở 196 Pasteur.

Quản trị ứng dụng: TS. Bùi Bá Nguyên Khanh, Bộ môn Kiến trúc Nội thất.

Ứng dụng là **một tệp HTML độc lập** (`index.html`). Mọi xử lý diễn ra trên trình duyệt của người dùng; hồ sơ sinh viên không được tải lên máy chủ nào.

## Mở ứng dụng

1. Tải tệp `index.html` về máy và mở bằng trình duyệt bản mới (Chrome, Edge, Firefox hoặc Safari).
2. Máy cần kết nối Internet để tải các thư viện và phông chữ dùng chung:
   - JSZip 3.10.1 (đọc tệp .zip, tạo thư mục mẫu, xuất Word và .zip) và pdf.js 3.11.174 (đọc văn bản trong PDF), từ cdnjs.cloudflare.com;
   - phông chữ Be Vietnam Pro, Noto Serif, JetBrains Mono từ Google Fonts.

   Khi không có mạng, ứng dụng vẫn mở được nhưng không đọc được tệp .zip, PDF và không xuất được tệp Word.
3. Để giảng viên dùng chung một đường dẫn, có thể:
   - đặt tệp lên máy chủ web của Khoa hoặc Trường, rồi thêm đường dẫn vào học phần trên LMS (lms.uah.edu.vn);
   - hoặc bật GitHub Pages cho kho này (Settings, Pages, chọn nhánh `main`, thư mục gốc). Kho hiện chưa bật GitHub Pages.

## Các trang chức năng

| Trang | Nội dung |
|---|---|
| Tổng quan | Các chỉ số chung và 14 biểu tượng chức năng, kèm chú giải |
| Nộp & cập nhật thư mục | Nhập một đồ án, cả lớp, hoặc nhiều lớp và học phần (thư mục, .zip, AutoCAD .dwg/.dxf, PDF, ảnh, Word, PowerPoint, mô hình 3D); bản khai báo sử dụng AI theo từng không gian; tải thư mục mẫu |
| Học phần & lớp | Thư mục học phần, lớp, sinh viên; nhận xét của giảng viên; xuất Word phiếu nhận xét, đánh giá từng sinh viên, cả lớp, hoặc .zip từng sinh viên |
| Đồ án TTN 2026 | Đồ án NT7: thư mục theo giai đoạn, điểm GĐ1, GĐ2, GĐ3, cổng giai đoạn, bậc điểm chữ, các tỷ lệ tra soát, bộ lọc, chấm hội đồng, đề nghị tham vấn, xuất CSV |
| Phân tích liêm chính | Tổng hợp, AI chưa khai báo (thông tin tham khảo), trùng lặp, nguồn dữ liệu, bản khai báo |
| Kết quả rà soát | Kết quả từng đồ án, phiếu phân tích đánh giá và tham vấn hội đồng (in được), truy vết nhất quán hồ sơ |
| Hồ sơ xử lý | Hồ sơ từng vụ việc: căn cứ đã xác minh, quy trình 5 bước, văn bản đề trình (dự thảo), xuất .zip |
| Truy vết liên ngành | Ma trận lỗi đối kháng giữa các chuyên môn và điểm mù của Revit, BIM, AutoCAD, SketchUp; bảng tính giá trị ảnh hưởng đến BOQ, QA, QC; đối chiếu điều khoản FIDIC; xuất báo cáo Word |
| Kho tham chiếu | Đồ án các khóa trước, tài liệu, tệp mẫu dùng để đối chiếu trùng lặp |
| Văn bản pháp lý | Văn bản làm căn cứ, mỗi văn bản ghi tình trạng kiểm chứng và nguồn tra cứu |
| Tầm nhìn thế giới | Sự kiện AI, tư liệu và hợp tác học thuật quốc tế |
| Ứng dụng AI, BIM | Liên kết các ứng dụng AI và BIM cho thiết kế nội thất, quy hoạch, quản lý dự án |
| Quản trị | Logo, ngưỡng cảnh báo, cấu hình NT7, bậc điểm chữ, tiêu chí đối chiếu từ đề bài, bảng mức xử lý, sao lưu dữ liệu |

## Cấu trúc thư mục nộp bài

- Một đồ án: `MSSV_HoVaTen/` chứa các tệp và `khaibao_ai.json`.
- Nhiều lớp, nhiều học phần: `HocPhan/Lop/MSSV_HoVaTen/`.
- Đồ án NT7 (tiền tốt nghiệp TTN 2026):

```
NT7/
└─ NT22/
   └─ 2251020001_NguyenVanAn/
      ├─ GD1_PhanTichDuLieu/
      ├─ GD2_NghienCuuYTuong/
      ├─ GD3_PhatTrienGiaiPhap/
      └─ KhaiBao_AI/khaibao_ai.json
```

Thư mục mẫu có sẵn tên thư mục từng sản phẩm, tải tại trang Nộp & cập nhật thư mục.

## Nguyên tắc đánh giá

- Việc dùng AI để hoàn thiện đồ án **không bị cấm và không bị trừ điểm**. Với đồ án TTN 2026, ứng dụng đánh giá mức đầy đủ của khai báo theo từng không gian: nguồn lý thuyết, phần mềm sử dụng, prompt đầy đủ, ghi chú tính cá nhân.
- Tỷ lệ AI là ước tính, chỉ để đối chiếu với khai báo, không phải bằng chứng. Ứng dụng không xác minh được prompt hay nguồn lý thuyết có đúng sự thật hay không.
- Đồ án NT7: GĐ1 tối đa 2,5 điểm, GĐ2 3,0 điểm, GĐ3 4,5 điểm. Giai đoạn trước dưới một nửa điểm thì chưa đạt cổng (Tài liệu hướng dẫn NT7, mục 7). Mức tối thiểu để đề nghị tiếp tục là 5,0/10 do Khoa chọn. Bậc A, B, C, D lấy tham khảo theo Thông tư 08/2021/TT-BGDĐT, chưa được Khoa xác nhận, sửa được tại Quản trị.
- Đề nghị của ứng dụng chỉ có ba dạng: tiếp tục; tiếp tục có điều kiện (bổ sung, giải trình); dừng hoặc hội đồng xem xét. Trùng lặp ở mức cao chỉ được chuyển hội đồng xem xét.
- Mọi đề nghị, phiếu và văn bản do ứng dụng tạo đều là **bản tham vấn hoặc dự thảo**. Quyết định thuộc giảng viên, hội đồng, Khoa và cấp có thẩm quyền của Trường.

## Dữ liệu và bảo mật

- Hồ sơ rà soát lưu trong trình duyệt của máy đang dùng (IndexedDB, localStorage). Ứng dụng không tải dữ liệu lên máy chủ và không tự gửi văn bản.
- Sao lưu và nhập dữ liệu tại trang Quản trị. Sao lưu chung không gồm hồ sơ xử lý vi phạm; mỗi hồ sơ xử lý được xuất .zip riêng.
- **Kho mã này công khai.** Không đưa vào kho các tệp xuất có thông tin sinh viên (CSV, sao lưu .json, phiếu Word, hồ sơ xử lý .zip). Tệp `.gitignore` đã loại trừ các mẫu tên tệp xuất thường gặp của ứng dụng, nhưng vẫn cần kiểm tra trước mỗi lần đưa lên.

## Giới hạn

- Ứng dụng chỉ đọc tên tệp, tên thư mục, siêu dữ liệu, văn bản trích được và, với bản vẽ DXF, lớp, đơn vị, cao độ, tỷ lệ ghi trên bản vẽ. Ứng dụng không đánh giá chất lượng thiết kế và không kiểm tra va chạm hình học 3D.
- Phiên bản tệp SketchUp và Revit được đọc từ phần đầu tệp; cách đọc này mới được thử trên tệp giả lập.
- Văn bản pháp lý, điều khoản FIDIC và thông tin sự kiện có ghi tình trạng kiểm chứng; cần đối chiếu văn bản gốc trước khi trích dẫn trong văn bản chính thức.
- Giá trị bằng tiền trong bảng tính truy vết chỉ tính từ số liệu người dùng nhập; ứng dụng không có số liệu thị trường.

## Kiểm thử tự động

Thư mục `tests/` có bộ kiểm thử Playwright cho phần tính điểm Đồ án NT7 (cổng giai đoạn, tổng điểm, bậc chữ, mức tối thiểu 5,0, đề nghị tiếp tục, nhập điểm có dấu phẩy) và phần xuất Word (phiếu nhận xét một sinh viên, cả lớp, .zip, báo cáo truy vết liên ngành). Bộ kiểm thử chạy không cần Internet: JSZip được lấy từ `node_modules` thay cho cdnjs.

```
npm install
npx playwright install chromium
npm test
```

Có thể dùng Chrome sẵn trên máy thay cho Chromium của Playwright: `CHROME_PATH=/duong/dan/toi/chrome npm test`.

## Tệp trong kho

| Tệp | Nội dung |
|---|---|
| `index.html` | Toàn bộ ứng dụng |
| `mau/BaoCao_TruyVetLienNganh_mau.docx` | Báo cáo truy vết liên ngành mẫu, tạo từ hồ sơ thử; tên sinh viên trong báo cáo là dữ liệu giả |
| `tests/`, `playwright.config.js`, `package.json` | Bộ kiểm thử tự động (Playwright) cho tính điểm NT7 và xuất Word |
| `.gitignore` | Loại trừ khóa, tệp môi trường, gói cài đặt, kết quả build và tệp xuất có dữ liệu sinh viên |

Kho chưa có tệp giấy phép sử dụng.

---

## English summary

A single-file web app (`index.html`) for the Faculty of Interior Architecture, University of Architecture Ho Chi Minh City (UAH), to review academic integrity and AI use in student design projects. It imports project folders (CAD, PDF, images, Office files, 3D models, zip), checks AI-use declarations per space, duplication and undeclared sources, supports NT7 / TTN 2026 stage scoring and council advisory sheets, exports Word reports, keeps violation case files, lists legal references with their verification status, and traces cross-discipline drawing errors (BIM, Revit, AutoCAD, SketchUp) with their impact on BOQ, QA, QC and FIDIC contracts.

Open `index.html` in a current browser; an Internet connection is needed for JSZip, pdf.js and the web fonts. All processing happens in the browser and nothing is uploaded. Declared AI use is not penalised, and every recommendation the app makes is advisory: decisions belong to the lecturers, the council and the Faculty.
