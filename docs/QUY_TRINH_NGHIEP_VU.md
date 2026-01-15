
# TÀI LIỆU QUY TRÌNH NGHIỆP VỤ (BUSINESS PROCESS FLOW)
**Dự án:** MediKiosk - Hệ thống Kiosk Y tế Thông minh  
**Phiên bản:** 1.2.0  
**Cập nhật:** Tích hợp quy trình Thanh toán viện phí VietQR.

---

## 1. TỔNG QUAN
Hệ thống MediKiosk phục vụ tự động hóa quy trình tiếp đón và thanh toán tại bệnh viện.

---

## 2. QUY TRÌNH CHI TIẾT

### 2.1. Quy trình Đăng ký Khám bệnh (Kiosk Type: REGISTRATION)
... (Giữ nguyên phần cũ) ...

### 2.2. Quy trình Thanh toán viện phí (Mới)
1.  **Định danh bệnh nhân:**
    *   Bệnh nhân quét mã QR trên phiếu khám hoặc thẻ CCCD.
    *   Hệ thống gọi `apiGetPatientBills` để tìm kiếm các khoản phí chưa thanh toán.
2.  **Danh sách hóa đơn:**
    *   Hiển thị danh sách các hóa đơn chờ (Số HĐ, Số tiền, Ngày tạo).
    *   Bệnh nhân chọn hóa đơn muốn thực hiện thanh toán.
3.  **Thanh toán điện tử (VietQR):**
    *   Hệ thống tạo mã QR động dựa trên: STK Ngân hàng (trong Cài đặt), Số tiền hóa đơn và Nội dung chuyển khoản (Mã HĐ + Mã BN).
    *   Bệnh nhân dùng ứng dụng Ngân hàng (Mobile Banking) quét mã và xác nhận chuyển tiền.
4.  **Hoàn tất & In biên lai:**
    *   Hệ thống nhận tín hiệu thanh toán thành công (Webhook/Polling).
    *   Tự động in biên lai thu tiền phí qua máy in nhiệt của Kiosk.

### 2.3. Quy trình Giới thiệu & Đánh giá (AI Powered)
... (Giữ nguyên phần cũ) ...
