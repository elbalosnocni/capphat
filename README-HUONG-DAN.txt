PHÁT QUÀ CÔNG NHÂN - FINAL
===========================

Gói gồm:
- Code.gs: API Google Apps Script, đọc danh sách và ghi nhận phát/hoàn tác tập trung.
- index.html: giao diện GitHub Pages, quét USB keyboard-wedge, camera QR/mã vạch (nếu trình duyệt hỗ trợ) và OCR chữ trên thẻ.

CẤU TRÚC GOOGLE SHEETS
Tạo/mở Google Sheet dùng làm dữ liệu phát quà, mở Extensions > Apps Script và thay toàn bộ Code.gs. Trong CFG, điền SPREADSHEET_ID bằng ID nằm giữa /d/ và /edit trong URL Google Sheet.
Tab dữ liệu: DanhSachPhatQua
Các cột A:I theo đúng thứ tự:
A ID_The_Tu | B Ma_NV | C So_Phu | D Ho_Ten | E Bo_Phan | F Loai_Qua
G Trang_Thai | H Thoi_Gian_Nhan | I Quay_Phat

Định dạng cột A (ID_The_Tu) và C (So_Phu) thành Plain text trước khi nhập Excel/CSV để giữ số 0 đầu.
Không dùng dữ liệu mẫu giả. Nhập dữ liệu thật từ dòng 2.
Có thể để trống G:I lúc đầu.

TRIỂN KHAI
1. Trong Apps Script, chạy setupPhatQua() một lần và cấp quyền.
2. Deploy > New deployment > Web app.
3. Execute as: Me. Who has access: Anyone (hoặc phạm vi tổ chức theo chính sách IT).
4. Deploy, sao chép URL kết thúc bằng /exec.
5. Mở index.html, thay:
   const API_URL = 'PASTE_YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE';
   bằng URL Web App vừa deploy.
6. Đưa index.html lên GitHub Pages (root hoặc thư mục Pages đang cấu hình).
7. Mở trang bằng HTTPS, tải lại trang và kiểm tra dữ liệu.

CÁCH SỬ DỤNG
- Đầu đọc thẻ USB dạng HID/keyboard wedge: click ô quét, quét thẻ. Thiết bị thường tự gửi Enter; nếu không, bấm Tra cứu.
- Camera: bấm Camera, cấp quyền. Dùng Quét QR/mã vạch nếu thẻ có mã QR/barcode và trình duyệt hỗ trợ BarcodeDetector.
- Nếu thẻ có chữ/mã in: bấm Đọc chữ trên thẻ (OCR). OCR chỉ đưa gợi ý; phải chọn đúng nhân viên trước khi xác nhận.
- Bấm Xác nhận đã trao quà. Máy chủ kiểm tra trạng thái trong Google Sheets dưới ScriptLock để chặn phát trùng giữa nhiều quầy.
- Dùng nút Làm mới dữ liệu để đồng bộ thủ công. Ghi nhận được lưu trực tiếp vào tab DanhSachPhatQua, không phụ thuộc localStorage.

LƯU Ý QUAN TRỌNG
- USB reader phải ở chế độ bàn phím (HID keyboard). Nếu thiết bị xuất dữ liệu dạng COM/Serial hoặc phần mềm riêng thì cần driver/cấu hình tương ứng.
- Camera cần HTTPS, quyền truy cập camera và trình duyệt hiện đại. OCR tải Tesseract.js từ CDN, cần Internet. OCR có thể sai; không tự động phát quà theo kết quả OCR.
- BarcodeDetector không được hỗ trợ đồng đều trên mọi trình duyệt. Nếu không hỗ trợ, dùng USB hoặc OCR.
- Hoàn tác hiện có trên màn hình kết quả sau khi tra cứu nhân viên đã nhận. Chỉ người có quyền vận hành mới nên được phép dùng; Web App hiện chưa có PIN/đăng nhập phân quyền.
- Nên sao lưu Google Sheet trước ngày phát quà. Không bật quyền chỉnh sửa Sheet công khai.
- Đây là bản mã nguồn đã tích hợp theo hai ZIP đầu vào; cần thay URL Web App và kiểm thử thực tế với thẻ/đầu đọc tại đơn vị trước khi vận hành chính thức.
