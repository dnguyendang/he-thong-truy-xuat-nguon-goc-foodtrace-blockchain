-- Dữ liệu mẫu: doanh nghiệp và danh mục sản phẩm.
-- Tài khoản, lô hàng và giao dịch mẫu được tạo bởi backend/services/seedService.js
-- để mỗi sự kiện đều được ghi lên Blockchain.

INSERT INTO enterprises (code, name, tax_code, type, address, province, latitude, longitude, phone, description, can_produce, wallet_index) VALUES
('A1', 'Trang trại rau sạch Vĩnh Phúc', '2601000001', 'FARM', 'Tam Đảo, Vĩnh Phúc', 'Vĩnh Phúc', 21.4000, 105.6200, '0243 100 0001', 'Trồng rau an toàn theo tiêu chuẩn VietGAP', TRUE, 1),
('A2', 'Trang trại chăn nuôi Hưng Yên', '0901000002', 'FARM', 'Khoái Châu, Hưng Yên', 'Hưng Yên', 20.8400, 105.9800, '0221 100 0002', 'Chăn nuôi lợn theo quy trình khép kín', TRUE, 2),
('A3', 'Công ty thực phẩm Gia Lâm', '0101000003', 'PROCESSOR', 'Gia Lâm, Hà Nội', 'Hà Nội', 21.0200, 105.9400, '0243 100 0003', 'Giết mổ, sơ chế và phân phối thịt lợn', FALSE, 3),
('A4', 'Trang trại thủy sản Thái Bình', '1701000004', 'FARM', 'Tiền Hải, Thái Bình', 'Thái Bình', 20.4100, 106.5000, '0225 100 0004', 'Nuôi trồng và khai thác cá nước ngọt', TRUE, 4),
('A5', 'Cơ sở chế biến giò Ước Lễ', '0101000005', 'PROCESSOR', 'Ước Lễ, Thanh Oai, Hà Nội', 'Hà Nội', 20.8500, 105.7600, '0243 100 0005', 'Sản xuất giò lụa truyền thống', FALSE, 5),
('A6', 'Cơ sở nước mắm Cát Hải', '0201000006', 'FARM', 'Cát Hải, Hải Phòng', 'Hải Phòng', 20.8200, 106.8900, '0225 100 0006', 'Ủ chượp nước mắm truyền thống', TRUE, 6),
('A7', 'Hợp tác xã lúa gạo Hải Dương', '0801000007', 'FARM', 'Cẩm Giàng, Hải Dương', 'Hải Dương', 20.9500, 106.2000, '0222 100 0007', 'Sản xuất gạo sạch', TRUE, 7),
('B1', 'Công ty suất ăn Hoàng Mai', '0102000001', 'PROCESSOR', 'Hoàng Mai, Hà Nội', 'Hà Nội', 20.9700, 105.8600, '0243 200 0001', 'Chế biến suất ăn bán trú cho trường học', FALSE, 8),
('C1', 'Trường Tiểu học Long Biên', '0103000001', 'SCHOOL', 'Long Biên, Hà Nội', 'Hà Nội', 21.0700, 105.8800, '0243 300 0001', 'Trường tiểu học bán trú', FALSE, 9),
('C2', 'Trường THCS Đông Anh', '0103000002', 'SCHOOL', 'Đông Anh, Hà Nội', 'Hà Nội', 21.1400, 105.8300, '0243 300 0002', 'Trường trung học cơ sở bán trú', FALSE, 10),
('D1', 'Công ty phân phối thực phẩm Bắc Ninh', '2304000001', 'SUPPLIER', 'Từ Sơn, Bắc Ninh', 'Bắc Ninh', 21.1200, 105.9600, '0243 400 0001', 'Phân phối nông sản và thủy sản', FALSE, 11);

INSERT INTO products (code, name, category, unit, description, image_url, shelf_life_days) VALUES
('SP01', 'Rau cải xanh', 'Rau củ', 'kg', 'Rau cải xanh tươi thu hoạch trong ngày', '/uploads/products/vegetable.svg', 6),
('SP02', 'Lợn hơi', 'Thịt', 'kg', 'Lợn xuất chuồng đã kiểm dịch', '/uploads/products/pig.svg', 10),
('SP03', 'Thịt lợn', 'Thịt', 'kg', 'Thịt lợn sơ chế, bảo quản lạnh', '/uploads/products/pork.svg', 7),
('SP04', 'Cá rô phi', 'Thủy sản', 'kg', 'Cá rô phi tươi', '/uploads/products/fish.svg', 5),
('SP05', 'Nước mắm', 'Gia vị', 'lít', 'Nước mắm truyền thống ủ chượp 12 tháng', '/uploads/products/fishsauce.svg', 365),
('SP06', 'Giò lụa', 'Thực phẩm chế biến', 'kg', 'Giò lụa làm từ thịt lợn và nước mắm', '/uploads/products/gio.svg', 7),
('SP07', 'Gạo', 'Ngũ cốc', 'kg', 'Gạo trắng đã xay xát', '/uploads/products/rice.svg', 180),
('SP08', 'Suất ăn học sinh', 'Suất ăn', 'suất', 'Suất ăn bán trú đủ dinh dưỡng', '/uploads/products/meal.svg', 1),
('SP09', 'Cà chua', 'Rau củ', 'kg', 'Cà chua chín cây', '/uploads/products/tomato.svg', 10),
('SP10', 'Trứng gà', 'Trứng', 'quả', 'Trứng gà tươi', '/uploads/products/egg.svg', 21);

INSERT INTO settings (key, value) VALUES
('system_name', 'FOODTRACE'),
('public_base_url', ''),
('expiry_warning_days', '3');
