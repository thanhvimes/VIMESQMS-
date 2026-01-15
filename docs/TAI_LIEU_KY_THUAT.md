
# TÀI LIỆU KỸ THUẬT (TECHNICAL DOCUMENTATION)
**Dự án:** MediKiosk Frontend  
**Phiên bản:** 1.2.0

---

## 1. CÔNG NGHỆ SỬ DỤNG (TECH STACK)
... (Giữ nguyên các phần cũ) ...
*   **QR Generation:** `qrcode` library (Tạo QR Code client-side từ URL VietQR chuẩn).

---

## 2. CÁC MODULE KỸ THUẬT QUAN TRỌNG

### 2.1. Module Thanh toán & VietQR Integration
*   **Cấu trúc URL VietQR:** Sử dụng chuẩn `https://img.vietqr.io/image/<BANK_BIN>-<ACCOUNT_NO>-<TEMPLATE>.png`.
*   **Thông số cấu hình:** Được lấy từ `settings.bankConfig` (Bank BIN, Số tài khoản, Tên chủ tài khoản).
*   **Xử lý nội dung chuyển khoản:** Tự động encode URL cho phần `addInfo` để đảm bảo không lỗi ký tự khi ngân hàng xử lý.
*   **Cơ chế xác thực:** 
    *   Frontend thực hiện Polling gọi `apiCheckPaymentStatus` mỗi 3-5 giây.
    *   Khi trạng thái trả về `paid: true`, hệ thống chuyển sang màn hình Success và kích hoạt máy in.

### 2.2. Hệ thống In ấn Đa nền tảng
... (Giữ nguyên phần cũ) ...
