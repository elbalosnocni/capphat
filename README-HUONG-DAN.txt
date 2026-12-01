PHÁT QUÀ CÔNG NHÂN - V4 (đăng nhập theo quầy)
=============================================

THAY ĐỔI SO VỚI V3
- Sửa lỗi nghiêm trọng: Code.gs v3 thiếu các hàm rowToObj_, publicEmployee_, withPosition_, isDone_, norm_
  nên list / lookup / claim / undo đều báo lỗi. V4 đã khôi phục đầy đủ.
- Thêm đăng nhập từng quầy. Tên quầy ghi vào cột Quay_Phat lấy từ tài khoản (trình duyệt không tự đặt/giả mạo được).
- Thêm tab Users: mật khẩu mã hóa SHA-256 + salt riêng (1500 vòng), không lưu mật khẩu gốc.
- Khóa 10 phút sau 5 lần sai mật khẩu. Phiên đăng nhập 6 giờ. Có đổi mật khẩu, đăng xuất.
- Hoàn tác: chỉ quầy đã phát hoặc tài khoản admin.
- Toàn bộ API dùng POST + token; GET không còn trả danh sách nhân viên.
- Tối ưu: list trả luôn màu loại quà (1 request thay vì 2); phát/hoàn tác cập nhật tại chỗ, không tải lại cả danh sách;
  tự đồng bộ mỗi 30 giây; bảng lọc có debounce và chỉ vẽ tối đa 300 dòng khớp (danh sách ~2.600 người).

CẤU TRÚC TAB USERS (A:G)
A Username | B Mat_Khau_Moi | C Salt (ẩn) | D Password_Hash (ẩn) | E Quay_Phat | F Vai_Tro (quay/admin) | G Trang_Thai_TK (Hoạt động/Khóa)
- Thêm quầy: nhập Username, mật khẩu vào cột B, tên quầy ở E, vai trò ở F. Hệ thống tự mã hóa và xóa mật khẩu gốc ở B.
- Đổi/cấp lại mật khẩu: gõ mật khẩu mới vào cột B của dòng đó.
- Khóa tài khoản: đặt G = Khóa (phiên đang mở hết hiệu lực sau tối đa 6 giờ).

TRIỂN KHAI
1. Thay toàn bộ Code.gs trong Apps Script (giữ SPREADSHEET_ID), Lưu.
2. Chạy setupPhatQua() một lần, cấp quyền. Hàm tạo tab Users + tài khoản admin với mật khẩu ngẫu nhiên:
   xem trong Executions (Nhật ký thực thi) dòng "TÀI KHOẢN ADMIN BAN ĐẦU". Đăng nhập và đổi mật khẩu ngay.
3. Deploy > Manage deployments > Edit > New version > Deploy (giữ nguyên URL /exec).
4. Đưa index.html lên GitHub Pages, Ctrl+F5.
5. Nếu setupPhatQua báo không cài được trigger: mật khẩu vẫn được mã hóa khi có người đăng nhập hoặc khi chạy maHoaMatKhau().

LƯU Ý
- Web App vẫn nên để "Execute as: Me", "Anyone"; bảo mật nằm ở đăng nhập + token phía máy chủ.
- Đã kiểm thử logic Code.gs bằng mô phỏng Node.js (19 kịch bản đạt). Chưa thử trên Google thật, camera/OCR và đầu đọc thẻ.
- Nên sao lưu Google Sheet trước ngày phát quà và không chia sẻ quyền sửa Sheet công khai (tab Users).
