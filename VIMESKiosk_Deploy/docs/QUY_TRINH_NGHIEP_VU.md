
# TÀI LIỆU QUY TRÌNH NGHIỆP VỤ (BUSINESS PROCESS FLOW)
**Dự án:** MediKiosk - Hệ thống Kiosk Y tế Thông minh  
**Phiên bản:** 1.1.0  
**Cập nhật:** Tích hợp quy trình in ấn di động & AI Video.

---

## 1. TỔNG QUAN
Hệ thống MediKiosk phục vụ tự động hóa quy trình tiếp đón tại bệnh viện. Phiên bản mới hỗ trợ triển khai linh hoạt trên cả PC và Android Tablet.

---

## 2. QUY TRÌNH CHI TIẾT

### 2.1. Quy trình Đăng ký Khám bệnh (Kiosk Type: REGISTRATION)

1.  **Màn hình chờ (Screensaver):**
    *   Hiển thị Video giới thiệu (được tạo bởi AI Veo) hoặc Slide ảnh.
    *   Chạy dòng chữ thông báo (Ticker).
    *   Bệnh nhân chạm màn hình để đánh thức.
2.  **Định danh (Nhập liệu):**
    *   **Cách 1:** Quét thẻ CCCD/BHYT (Hỗ trợ máy quét chuyên dụng HID hoặc Camera).
    *   **Cách 2:** Nhập tay thông tin trên màn hình cảm ứng.
3.  **Chọn dịch vụ:**
    *   Chọn Chuyên khoa khám (nếu được cấu hình bật).
    *   Hệ thống tự động phân luồng dựa trên Khu vực (Area) được cài đặt cho Kiosk.
4.  **In phiếu:**
    *   **Trên PC:** Lệnh in gửi qua Driver máy in Windows.
    *   **Trên Android:** Lệnh in gửi trực tiếp qua cáp USB tới máy in nhiệt (không qua Driver, tốc độ cao).
    *   Phiếu chứa: Số thứ tự, Tên BN, Giờ đến, Quầy phục vụ.

### 2.2. Quy trình Giới thiệu Bệnh viện (AI Powered)
1.  Truy cập menu **"Giới thiệu"**.
2.  Hệ thống hiển thị các thông tin thống kê.
3.  **Tính năng Video AI:**
    *   Người dùng (hoặc admin) nhập mô tả mong muốn (Prompt).
    *   Hệ thống gọi Google Veo để tạo video giới thiệu độc quyền theo thời gian thực.
    *   Video có thể tải về hoặc phát trực tiếp.

### 2.3. Quy trình Đánh giá & Phản hồi
1.  Bệnh nhân chọn mức độ hài lòng (1-5 sao).
2.  Chọn tiêu chí và nhập góp ý.
3.  Dữ liệu gửi về Server để báo cáo.
4.  Kiosk hiển thị lời cảm ơn được cá nhân hóa bởi AI (Gemini) dựa trên cảm xúc của phản hồi.

---

## 3. CƠ CHẾ XỬ LÝ SỰ CỐ

### Mất kết nối Máy in (Android)
*   Nếu Kiosk Android bị lỏng cáp in USB, hệ thống sẽ báo lỗi.
*   Quy trình xử lý: Cắm lại cáp -> Vào Cài đặt (Admin) -> Thiết bị -> Nhấn "Quét thiết bị" -> Chọn lại máy in -> In thử.

### Mất kết nối Server
*   Hệ thống tự động chuyển sang chế độ Offline tạm thời (nếu được cấu hình Cache).
*   Hiển thị thông báo "Lỗi kết nối" rõ ràng để kỹ thuật viên kiểm tra đường truyền Wifi/LAN.
