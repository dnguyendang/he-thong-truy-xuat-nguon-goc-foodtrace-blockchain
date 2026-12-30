# FOODTRACE – Hệ thống truy xuất nguồn gốc thực phẩm ứng dụng Blockchain

Bài tập lớn: **Xây dựng hệ thống truy xuất nguồn gốc thực phẩm đa cấp ứng dụng công nghệ Blockchain**.

Mỗi lô hàng có một mã QR. Khi quét, người dùng xem được thông tin sản phẩm, cây nguồn gốc nhiều cấp của các nguyên liệu, hành trình trên bản đồ Việt Nam, lịch sử sự kiện và kết quả kiểm chứng Blockchain.

## Chạy chương trình

Yêu cầu: Node.js 20 trở lên. Mọi thành phần chạy cục bộ và miễn phí.

```bash
npm run setup   # chỉ cần chạy lần đầu
npm start
```

Mở trình duyệt tại http://localhost:5173. Nhấn `Ctrl+C` để dừng.

`npm start` tự khởi động:

| Thành phần | Địa chỉ |
| --- | --- |
| Giao diện React + Vite | http://localhost:5173 |
| API Node.js + Express | http://localhost:5000 |
| PostgreSQL (bản đi kèm dự án) | 127.0.0.1:5433 |
| Hardhat Ethereum local | http://127.0.0.1:8545 |

Các lệnh khác:

```bash
npm test    # kiểm thử smart contract và logic backend
npm run reset   # xóa dữ liệu (khi đã dừng chương trình) để tạo lại dữ liệu mẫu
```

## Tài khoản mẫu

Mật khẩu chung: `123456`. Trang đăng nhập có sẵn danh sách để bấm chọn nhanh.

| Tài khoản | Đơn vị |
| --- | --- |
| admin | Quản trị viên |
| a1 | Trang trại rau |
| a2 | Trang trại chăn nuôi |
| a3 | Công ty sơ chế thịt |
| a4 | Trang trại thủy sản |
| a5 | Cơ sở chế biến giò |
| a6 | Cơ sở nước mắm |
| a7 | Hợp tác xã lúa gạo |
| b1 | Công ty suất ăn |
| c1, c2 | Trường học |
| d1 | Công ty phân phối |
| a8 – a21 | Các trang trại, hợp tác xã trên cả nước |
| p1 – p9 | Nhà máy, cơ sở chế biến |
| b2 – b4 | Công ty suất ăn miền Trung, miền Nam, Hải Phòng |
| c3 – c8 | Các trường học |
| d2 – d7 | Tổng kho, phân phối và siêu thị |

Lô mẫu chính: **B111** (Suất ăn học sinh) → http://localhost:5173/trace/B111

Chuỗi dài nhiều mắt xích: **B116** (bún chả cá tra sốt tiêu, từ Gia Lai và Cần Thơ ra Hà Nội) → http://localhost:5173/trace/B116 ; **B403** (mì xào thập cẩm, từ miền Nam và Đà Lạt qua các kho miền Trung tới Hải Phòng) → http://localhost:5173/trace/B403

Toàn bộ mã QR để quét thử: http://localhost:5173/qr

## Chức năng

- **Quản trị viên:** tổng quan, doanh nghiệp, tài khoản, danh mục sản phẩm, bản đồ doanh nghiệp, truy vết xuôi và thu hồi, lịch sử Blockchain, cấu hình.
- **Doanh nghiệp:** khai báo sản xuất, kho theo từng lô, tạo lô mới từ nhiều nguyên liệu, xuất hàng, nhận hàng (nhận đủ, nhận thiếu kèm biên bản, từ chối), lịch sử, truy xuất, QR Code, điều chỉnh thông tin, thu hồi.
- **Người tiêu dùng:** tra cứu bằng mã lô hoặc quét QR mà không cần đăng nhập.

## Blockchain

Smart contract `blockchain/contracts/FoodTraceability.sol` lưu trong storage:

- thông tin định danh lô và hash dữ liệu chi tiết;
- quan hệ lô đầu vào – lô đầu ra cùng số lượng sử dụng;
- tồn kho theo từng lô của từng doanh nghiệp;
- trạng thái phiếu xuất `PENDING → ACCEPTED | REJECTED`.

Hợp đồng tự kiểm tra quyền, tồn kho và trạng thái. Mỗi doanh nghiệp ký giao dịch bằng ví riêng do backend quản lý trên mạng thử nghiệm.

Vì Hardhat node chỉ lưu trong bộ nhớ, backend ghi lại nhật ký lệnh gọi và phát lại khi khởi động, nên dữ liệu và mã giao dịch được giữ nguyên giữa các lần chạy.

## Cấu trúc thư mục

```
FOODTRACE/
├── frontend/     React, Tailwind CSS, Leaflet, Recharts
├── backend/      Express, JWT, bcrypt, ethers.js, qrcode
├── blockchain/   Solidity, Hardhat, kiểm thử hợp đồng
├── database/     schema.sql, seed.sql
├── scripts/      khởi động và đặt lại
└── uploads/      hình ảnh sản phẩm
```

## Kịch bản trình diễn gợi ý

1. Đăng nhập `a1`, khai báo sản xuất 100 kg rau cải xanh, rồi xuất cho `B1`.
2. Đăng nhập `b1`, nhận hàng.
3. Đăng nhập `a2`, khai báo lợn hơi và xuất cho `A3`.
4. Đăng nhập `a3`, nhận hàng, tạo lô thịt lợn và xuất một phần cho `B1`.
5. Đăng nhập `b1`, nhận thịt, tạo lô suất ăn từ rau và thịt, xuất cho `C1`.
6. Đăng nhập `c1`, nhận hàng và mở QR của lô suất ăn.
7. Xem cây nguồn gốc, bản đồ hành trình và bấm **Kiểm tra dữ liệu Blockchain**.
8. Đăng nhập `admin` → **Lịch sử Blockchain** → **Mô phỏng / hoàn tác sửa lén CSDL** để thấy hệ thống phát hiện sai lệch. Bấm lại để khôi phục.

## Lưu ý

- Quét QR bằng điện thoại: điện thoại và máy tính dùng chung Wi-Fi. Địa chỉ QR có thể đổi trong **Cấu hình hệ thống**.
- Bản đồ chi tiết dùng OpenStreetMap và cần Internet. Nút **Bản đồ ngoại tuyến** dùng dữ liệu GeoJSON Việt Nam lưu sẵn trong dự án.
- Dữ liệu mẫu có hạn sử dụng tính từ ngày khởi tạo. Trước buổi bảo vệ nên chạy `npm run reset`.
- Muốn dùng PostgreSQL đã cài sẵn, xem `backend/.env.example`.
