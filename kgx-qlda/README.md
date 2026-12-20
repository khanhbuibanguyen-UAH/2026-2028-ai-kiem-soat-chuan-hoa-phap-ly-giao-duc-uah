# KGX – Quản lý dự án, kiểm soát liên ngành

Ứng dụng web quản lý dự án của JPC Không Gian Xanh (KGX). Ứng dụng kiểm soát liên ngành, đa ngành từ thiết kế, thi công xây dựng, hoàn thiện nội thất đến nghiệm thu, bàn giao, đưa công trình vào sử dụng. Giao diện theo bộ nhận diện của khonggianxanh.com: phông Montserrat, màu xanh `#006600`, logo KGX.

- Chủ web: JPC Không Gian Xanh (KGX), CEO TS. Bùi Bá Nguyên Khanh
- Hotline: 0966 100 200 – 0937 366 888
- Địa chỉ: Số 15B Nguyễn Lương Bằng, Phường Tân Mỹ, TP. Hồ Chí Minh

Thông tin công ty, logo và giới hạn dung lượng sửa được trong trang **Quản trị → Công ty, logo**, không cần sửa mã.

## 1. Chức năng

| Trang | Nội dung |
|---|---|
| Trang chủ | Số liệu tổng hợp; 14 biểu tượng thư mục hồ sơ; 4 phân hệ (Thiết kế, Thi công, Hoàn thiện nội thất, Bàn giao); việc đến hạn; hoạt động gần đây |
| Dự án | Danh mục dự án lọc theo phân hệ. Mỗi dự án có 7 thẻ: Thư mục hồ sơ, Kiểm soát liên ngành, Giai đoạn & cổng, QA/QC & Nghiệm thu, Bàn giao, Thành viên, Nhật ký |
| Nhập hồ sơ | Kéo thả tệp, cả thư mục hoặc tệp .zip. Trình duyệt đọc thông tin tệp, tự xếp tệp vào 14 thư mục và cảnh báo tệp trùng (SHA-256). Người dùng xem lại rồi mới tải lên |
| Kiểm soát liên ngành | Ma trận lỗi đối kháng E1–E11 × phần mềm (Revit/BIM, AutoCAD, SketchUp, chuyển đổi); bản đồ vấn đề theo cặp bộ môn; sổ vấn đề (xung đột, RFI, NCR, thay đổi); kiểm tra tự động trên hồ sơ; máy tính ảnh hưởng BOQ, QA/QC; bảng FIDIC |
| Giai đoạn | 7 giai đoạn P0 Chuẩn bị → P1 Thiết kế → P2 Thi công → P3 Hoàn thiện nội thất → P4 Nghiệm thu → P5 Bàn giao → P6 Bảo hành. Mỗi cổng có checklist bắt buộc kèm minh chứng là tệp |
| QA/QC, Bàn giao | Phiếu không phù hợp (NCR), kế hoạch kiểm tra, thử nghiệm (ITP) hoàn thiện nội thất, biên bản nghiệm thu; hồ sơ hoàn công, vận hành và bảo trì (O&M), nghiệm thu PCCC, bảo hành, đào tạo |
| Pháp lý | Văn bản pháp lý liên quan, kèm tình trạng kiểm chứng và nguồn tra cứu |
| Báo cáo | Báo cáo Word "Kiểm soát liên ngành dự án"; CSV sổ vấn đề, danh mục hồ sơ, tổng hợp dự án; tải trọn bộ hồ sơ dạng .zip theo cây thư mục |
| Quản trị | Người dùng và vai trò, thông tin công ty, logo, nhật ký hệ thống, sao lưu |

**Định dạng tệp nhận:** mọi định dạng. Một số định dạng được đọc thêm thông tin ngay trên trình duyệt:

| Định dạng | Thông tin đọc được |
|---|---|
| AutoCAD .dxf | Đơn vị, lớp, cao độ, tỷ lệ ghi trên bản vẽ |
| AutoCAD .dwg, Revit .rvt, SketchUp .skp, IFC | Phiên bản phần mềm |
| PDF | Số trang, tác giả, chữ trích |
| Word, Excel, PowerPoint | Tác giả, số trang, trang tính, trang chiếu, chữ trích |
| Ảnh | Kích thước, ảnh thu nhỏ |
| Bản đồ .kml, .kmz, .geojson, .gpx | Số điểm, đối tượng |
| .zip | Giải nén và xếp từng tệp bên trong |

Các định dạng còn lại (.rar, .7z, .nwd, .max, .3dm, .mpp, .mp4…) được lưu và tải về nguyên vẹn. PDF và ảnh xem được ngay trên trình duyệt.

**14 thư mục hồ sơ** (tự sinh khi tạo dự án):

| Mã | Thư mục |
|---|---|
| 00 | Pháp lý & Hợp đồng |
| 01 | Khảo sát hiện trạng |
| 02 | Kiến trúc |
| 03 | Kết cấu |
| 04 | Điện & Chiếu sáng |
| 05 | Cấp thoát nước |
| 06 | Điều hòa & Thông gió |
| 07 | PCCC |
| 08 | Nội thất |
| 09 | Phối hợp liên ngành (Clash, RFI, BCF) |
| 10 | Khối lượng & Dự toán (BOQ) |
| 11 | Thi công & Sản xuất |
| 12 | QA/QC & Nghiệm thu |
| 13 | Bàn giao & Vận hành |

Mỗi tệp có mã sửa đổi (Rev A, B…) và trạng thái theo môi trường dữ liệu chung ISO 19650: Đang làm → Chia sẻ → Phát hành → Lưu trữ.

## 2. Vai trò và quyền

Máy chủ kiểm tra quyền theo vai trò của người dùng trong từng dự án:

| Vai trò | Quyền |
|---|---|
| Quản trị, Giám đốc | Toàn quyền; quản lý người dùng, cài đặt, sao lưu; xem mọi dự án |
| Quản lý dự án | Tạo dự án. Trong dự án mình quản lý: sửa thông tin, thêm thành viên, chuyển giai đoạn, toàn quyền hồ sơ và vấn đề |
| Chủ trì bộ môn | Tải lên thư mục bộ môn mình, thư mục 09 Phối hợp và 13 Bàn giao; tạo vấn đề; cập nhật vấn đề được giao; bình luận |
| Giám sát, QA/QC | Đọc mọi hồ sơ dự án; lập NCR, biên bản nghiệm thu; tích checklist; tải lên thư mục 09, 12 và 13 |
| Chủ đầu tư (chỉ xem) | Chỉ xem tệp ở trạng thái Phát hành, tiến độ, nghiệm thu, bàn giao; xem RFI và thay đổi; được bình luận |

Một số giai đoạn không chuyển được khi còn việc mở:

- cổng của giai đoạn hiện tại còn mục bắt buộc chưa đạt;
- còn xung đột mức cao hoặc nghiêm trọng (giai đoạn P1–P3);
- còn NCR đang mở (giai đoạn P3–P5).

Muốn chuyển khi chưa đủ điều kiện, người có quyền phải ghi lý do; lý do được lưu vào nhật ký.

## 3. Cài đặt trên VPS bằng Docker

Yêu cầu: VPS Ubuntu 22.04 hoặc 24.04, tối thiểu 2 GB RAM. Dung lượng ổ đĩa tùy khối lượng hồ sơ (bản vẽ, mô hình thường cần hàng chục đến hàng trăm GB). Cần một tên miền (ví dụ `qlda.khonggianxanh.com`) trỏ bản ghi A về IP của VPS.

**Bước 1. Cài Docker**

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER   # đăng xuất rồi đăng nhập lại
```

**Bước 2. Lấy mã nguồn**

```bash
sudo mkdir -p /opt && cd /opt
sudo git clone https://github.com/khanhbuibanguyen-uah/2026-2028-ai-kiem-soat-chuan-hoa-phap-ly-giao-duc-uah.git kgx-src
sudo ln -s /opt/kgx-src/kgx-qlda /opt/kgx-qlda
cd /opt/kgx-qlda
```

**Bước 3. Cấu hình**

```bash
cp .env.example .env
nano .env
```

Đặt `ADMIN_EMAIL` và `ADMIN_PASSWORD` (ít nhất 8 ký tự, có cả chữ và số) cho tài khoản quản trị đầu tiên.

Có thể để trống hai dòng này. Khi đó máy chủ in một **mã cài đặt** ra nhật ký. Mở trang web, chọn "Khởi tạo quản trị" và nhập mã đó.

**Bước 4. Chạy**

```bash
docker compose up -d --build
docker compose logs -f kgx      # xem nhật ký; Ctrl+C để thoát
```

Ứng dụng chạy ở `127.0.0.1:3000`, chỉ mở cho chính máy chủ. Bước 5 đưa ứng dụng ra Internet qua HTTPS.

Sau khi đăng nhập lần đầu, đổi mật khẩu (menu tài khoản → Đổi mật khẩu). Sau đó xóa `ADMIN_PASSWORD` khỏi `.env`.

**Bước 5. Tên miền và HTTPS**

Cách 1, Caddy (tự lấy và gia hạn chứng chỉ Let's Encrypt):

```bash
sudo apt install -y caddy
sudo tee /etc/caddy/Caddyfile >/dev/null <<'EOF'
qlda.khonggianxanh.com {
    encode gzip
    request_body {
        max_size 2GB
    }
    reverse_proxy 127.0.0.1:3000
}
EOF
sudo systemctl reload caddy
```

Cách 2, Nginx và Certbot:

```nginx
server {
    server_name qlda.khonggianxanh.com;
    client_max_body_size 2048m;          # bằng MAX_UPLOAD_MB
    proxy_request_buffering off;         # tải tệp lớn không đệm vào ổ đĩa Nginx
    proxy_read_timeout 3600s;
    proxy_send_timeout 3600s;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo certbot --nginx -d qlda.khonggianxanh.com
```

Mở tường lửa cho cổng 80 và 443, không mở cổng 3000:

```bash
sudo ufw allow OpenSSH && sudo ufw allow 80,443/tcp && sudo ufw enable
```

**Cập nhật phiên bản mới**

```bash
cd /opt/kgx-src && sudo git pull
cd /opt/kgx-qlda && docker compose up -d --build
```

Cơ sở dữ liệu tự nâng cấp khi khởi động. Nên sao lưu trước khi cập nhật.

## 4. Sao lưu và khôi phục

Toàn bộ dữ liệu nằm trong thư mục `data/` cạnh `docker-compose.yml`:

| Đường dẫn | Nội dung |
|---|---|
| `data/kgx.sqlite` | Cơ sở dữ liệu: người dùng, dự án, vấn đề, checklist, nhật ký |
| `data/files/` | Tệp hồ sơ, tên lưu là mã ngẫu nhiên |
| `data/brand/` | Logo tải lên |

**Sao lưu trọn bộ** (nên chạy hằng ngày bằng cron và chép sang nơi khác):

```bash
cd /opt/kgx-qlda
docker compose stop
tar czf /backup/kgx-qlda-$(date +%F).tar.gz data
docker compose start
```

Trang **Quản trị → Sao lưu** tải được bản chụp cơ sở dữ liệu (.sqlite) mà không cần dừng ứng dụng. Bản chụp này không gồm nội dung tệp hồ sơ.

**Khôi phục:**

```bash
docker compose down
rm -rf data && tar xzf /backup/kgx-qlda-YYYY-MM-DD.tar.gz
docker compose up -d
```

Tệp sao lưu chứa toàn bộ dữ liệu dự án và thông tin tài khoản (mật khẩu đã băm). Cần lưu ở nơi an toàn.

## 5. Chạy thử trên máy (không dùng Docker)

Cần Node.js 22.13 trở lên.

```bash
cd kgx-qlda
npm ci --omit=optional
ADMIN_EMAIL=admin@vidu.vn ADMIN_PASSWORD='MatKhau2026' npm start
# mở http://localhost:3000
npm test   # kiểm thử tự động
```

Biến môi trường: xem `.env.example`. Ví dụ `DATA_DIR` (thư mục dữ liệu, mặc định `./data`), `PORT`, `MAX_UPLOAD_MB`, `TRUST_PROXY`, `COOKIE_SECURE`.

## 6. Bảo mật

- Mật khẩu băm bằng scrypt. Đăng nhập sai 5 lần trong 15 phút thì bị khóa tạm theo IP và email.
- Phiên đăng nhập dùng cookie HttpOnly, SameSite=Lax. Cookie có cờ Secure khi chạy qua HTTPS.
- Mọi yêu cầu ghi dữ liệu phải có header riêng của ứng dụng, để chống giả mạo yêu cầu (CSRF).
- Content-Security-Policy chặn mã ngoài.
- Thư viện JSZip, pdf.js và phông Montserrat được phục vụ từ chính máy chủ, nên ứng dụng chạy được trong mạng nội bộ không có Internet.
- Tệp tải lên được lưu bằng tên ngẫu nhiên, ngoài thư mục web. Tệp tải về luôn kèm `Content-Disposition` và `nosniff`.
- Mọi thao tác quan trọng được ghi vào nhật ký hệ thống.
- Mã nguồn không chứa mật khẩu mặc định. Không đưa `.env` và `data/` lên GitHub; `.gitignore` đã loại trừ hai mục này.

## 7. Giới hạn

- Ứng dụng **không kiểm tra va chạm hình học 3D**. Kiểm tra tự động dựa trên tên tệp, trạng thái CDE, phiên bản phần mềm, và với DXF là đơn vị, lớp, cao độ, tỷ lệ. Kết quả là gợi ý để chủ trì bộ môn kiểm tra lại. Va chạm 3D vẫn cần Navisworks, Revit Interference Check hoặc công cụ tương đương.
- DWG, RVT, SKP chỉ đọc được phiên bản từ phần đầu tệp, không đọc được nội dung bản vẽ. Muốn kiểm tra đơn vị, lớp, cao độ, nên xuất thêm bản DXF.
- Mọi số tiền trong máy tính ảnh hưởng và trong báo cáo chỉ tính từ số liệu người dùng nhập. Số mặc định là ví dụ giả định, không phải đơn giá thị trường.
- Tải hồ sơ .zip được đóng gói trên trình duyệt, phù hợp bộ hồ sơ dưới khoảng 1,5 GB. Bộ lớn hơn nên tải theo thư mục hoặc chép thư mục `data/` trên máy chủ.

## 8. Văn bản pháp lý

Tình trạng dưới đây được tra cứu tháng 12/2026. Nội dung đầy đủ, kèm nguồn, ở trang **Pháp lý** trong ứng dụng.

| Văn bản | Tình trạng |
|---|---|
| Luật Xây dựng số 135/2025/QH15 (hiệu lực 01/7/2026) | Đã kiểm chứng trên Công báo |
| Nghị định 207/2026/NĐ-CP: quản lý chất lượng, thi công, bảo trì (thay NĐ 06/2021) | Đã kiểm chứng; cần đọc quy định chuyển tiếp |
| Nghị định 217/2026/NĐ-CP: quản lý hoạt động xây dựng (thay NĐ 175/2024) | Cần đối chiếu văn bản gốc |
| Nghị định 210/2026/NĐ-CP: hợp đồng xây dựng (thay NĐ 37/2015, NĐ 50/2021) | Cần đối chiếu văn bản gốc |
| Luật PCCC và CNCH số 55/2024/QH15 | Đã kiểm chứng |
| QCVN 06:2022/BXD và Sửa đổi 1:2023 | Đang áp dụng; cần kiểm tra bản thay thế |
| Quyết định 258/QĐ-TTg (lộ trình BIM) | Cần đối chiếu văn bản gốc |
| FIDIC 2017 | Theo hợp đồng cụ thể |

Trước khi dùng cho hồ sơ chính thức, cần đối chiếu văn bản gốc tại vbpl.vn, congbao.chinhphu.vn hoặc moc.gov.vn. Có thể sửa danh mục này trong `server/seed.js` (mảng `LEGAL`).

## 9. Cấu trúc mã

```
kgx-qlda/
  Dockerfile, docker-compose.yml, docker-entrypoint.sh, .env.example
  server/
    index.js          máy chủ Express: bảo mật, tệp tĩnh, API /api
    db.js             SQLite (node:sqlite), nâng cấp cơ sở dữ liệu theo phiên bản
    auth.js, perm.js  đăng nhập, phiên, phân quyền theo dự án
    seed.js           14 thư mục, giai đoạn, checklist, ITP, bàn giao, văn bản pháp lý
    routes/           projects, files, issues, qc (checklist, nghiệm thu), admin
  public/
    index.html, css/kgx.css, assets/ (logo KGX)
    js/app.js         khung trang, menu, trang chủ, pháp lý, liên hệ
    js/projects.js    dự án và các thẻ con
    js/import.js      nhập hồ sơ; js/analyze.js đọc tệp trên trình duyệt
    js/control.js     kiểm soát liên ngành; js/trace.js lỗi E1–E11, FIDIC, máy tính, kiểm tra tự động
    js/issues.js      sổ vấn đề; js/reports.js báo cáo; js/docx.js xuất Word; js/admin.js quản trị
  test/               kiểm thử API, phân quyền, tải lên, tải về
```
