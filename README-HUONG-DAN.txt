PHÁT QUÀ CÔNG NHÂN - BẢN CẬP NHẬT ẨN ID THẺ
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

ID_The_Tu chỉ được đọc và đối chiếu ở Apps Script. API không trả trường ID_The_Tu/idTheTu
về trình duyệt ở bất kỳ luồng list, lookup, OCR, claim hoặc undo nào. Mã thẻ quét vẫn
được gửi từ trình duyệt lên máy chủ để tra cứu; đây là điều bắt buộc để đối chiếu.
Giao diện không hiển thị cột ID thẻ. Bảng và kết quả tra cứu hiển thị STT liên tục theo
thứ tự các nhân viên có dữ liệu trong Sheet, cùng bộ phận để đối chiếu ký nhận.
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
- STT được tính theo thứ tự các dòng nhân viên có dữ liệu (bỏ qua dòng trống), không phải số dòng Excel/Sheet.
- Dùng nút Làm mới dữ liệu để đồng bộ thủ công. Ghi nhận được lưu trực tiếp vào tab DanhSachPhatQua, không phụ thuộc localStorage.

LƯU Ý QUAN TRỌNG
- USB reader phải ở chế độ bàn phím (HID keyboard). Nếu thiết bị xuất dữ liệu dạng COM/Serial hoặc phần mềm riêng thì cần driver/cấu hình tương ứng.
- Camera cần HTTPS, quyền truy cập camera và trình duyệt hiện đại. OCR tải Tesseract.js từ CDN, cần Internet. OCR có thể sai; không tự động phát quà theo kết quả OCR.
- BarcodeDetector không được hỗ trợ đồng đều trên mọi trình duyệt. Nếu không hỗ trợ, dùng USB hoặc OCR.
- Hoàn tác hiện có trên màn hình kết quả sau khi tra cứu nhân viên đã nhận. Chỉ người có quyền vận hành mới nên được phép dùng.
- CẢNH BÁO BẢO MẬT: Web App hiện vẫn chưa có PIN/đăng nhập phân quyền. Nếu triển khai quyền truy cập Anyone, người biết URL API có thể gọi trực tiếp thao tác phát/hoàn tác. Ẩn ID thẻ khỏi phản hồi trình duyệt không thay thế xác thực người vận hành. Nên bổ sung đăng nhập Google Workspace hoặc cơ chế xác thực phía máy chủ trước khi dùng ở quy mô thực tế.
- Nên sao lưu Google Sheet trước ngày phát quà. Không bật quyền chỉnh sửa Sheet công khai.
- Đây là bản mã nguồn đã tích hợp theo hai ZIP đầu vào; cần thay URL Web App và kiểm thử thực tế với thẻ/đầu đọc tại đơn vị trước khi vận hành chính thức.
