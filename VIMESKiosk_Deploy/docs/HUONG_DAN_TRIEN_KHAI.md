
# HƯỚNG DẪN TRIỂN KHAI & VẬN HÀNH (GO-LIVE GUIDE)
**Dự án:** MediKiosk - Hệ thống Kiosk Y tế Thông minh
**Phiên bản:** 1.0.1 (Hỗ trợ Đa nền tảng)

---

## MÔ HÌNH TRIỂN KHAI
Hệ thống hoạt động theo mô hình Client-Server:
1.  **Backend Server:** Máy tính Windows/Linux chạy Node.js + PostgreSQL.
2.  **Kiosk Client:** Có thể là Máy tính Windows (Touchscreen) HOẶC Máy tính bảng Android.

---

## GIAI ĐOẠN 1: THIẾT LẬP MÁY CHỦ (BACKEND)
*Áp dụng chung cho mọi mô hình.*

1.  **Cài đặt:** Node.js, PostgreSQL.
2.  **Chạy Server:**
    *   Copy mã nguồn `server/`.
    *   `npm install` -> `node server.js` (hoặc dùng PM2).
    *   Đảm bảo Firewall mở cổng 3000.

---

## GIAI ĐOẠN 2: THIẾT LẬP MÁY KIOSK (CLIENT)

Bạn có thể chọn 1 trong 2 phương án phần cứng dưới đây:

### PHƯƠNG ÁN A: MÁY TÍNH WINDOWS (All-in-One PC)
*Phù hợp với các bệnh viện đã có sẵn hạ tầng PC cảm ứng.*

1.  **Cài đặt App:**
    *   Build web: `npm run build`.
    *   Dùng `serve` hoặc IIS/Nginx để chạy thư mục `dist` tại port 8080.
2.  **Cấu hình Chrome Kiosk:**
    *   Tạo shortcut Chrome với tham số: `--kiosk --kiosk-printing http://localhost:8080`.
3.  **Cấu hình Máy in:**
    *   Cài Driver máy in trên Windows.
    *   Set máy in đó làm **Default Printer**.
    *   Trong App MediKiosk > Cài đặt > Thiết bị: Chọn chế độ **Driver (PC)**.

### PHƯƠNG ÁN B: MÁY TÍNH BẢNG ANDROID (Recommended)
*Phù hợp triển khai mới, chi phí thấp, gọn nhẹ.*

1.  **Cài đặt App:**
    *   Build file APK theo hướng dẫn trong `ANDROID_DEPLOY.md`.
    *   Cài file `.apk` lên thiết bị.
2.  **Cấu hình Máy in:**
    *   Cắm dây USB máy in vào thiết bị (qua cổng OTG).
    *   Trong App MediKiosk > Cài đặt > Thiết bị: Chọn chế độ **USB (Android)**.
    *   Quét thiết bị và cấp quyền truy cập USB.
3.  **Chế độ Kiosk:**
    *   Sử dụng tính năng "Ghim ứng dụng" (App Pinning) của Android để khóa người dùng trong App.

---

## GIAI ĐOẠN 3: CẤU HÌNH PHẦN MỀM

Sau khi cài đặt xong phần cứng, truy cập vào phần Cài đặt của App (Pass: `admin`) để cấu hình nghiệp vụ:

1.  **Tab Thương hiệu:** Thay đổi Logo, Tên bệnh viện.
2.  **Tab Kiosk:**
    *   Chọn loại Kiosk: Đăng ký / CLS / Thanh toán.
    *   Chọn **Khu vực (Area)** và **Phòng (Room)** mà Kiosk này phục vụ (Tính năng mới).
3.  **Tab Quảng cáo:**
    *   Cấu hình thời gian chờ Screensaver.
    *   Tải lên các Slide quảng cáo.
    *   Thêm nội dung dòng chữ chạy (News Ticker).
4.  **Tab Hệ thống:** Nhập IP của máy chủ Backend.

---

## DANH SÁCH KIỂM TRA (CHECKLIST)

| Hạng mục | Phương án Windows | Phương án Android |
| :--- | :--- | :--- |
| **Máy in** | In qua Driver Windows (Silent Print) | In qua USB Plugin (Direct Byte) |
| **Scanner** | Máy quét cắm USB (Keyboard Mode) | Máy quét cắm USB hoặc Camera sau |
| **Kết nối** | LAN (Ethernet/Wifi) | Wifi |
| **Khởi động** | Shell Startup Folder | App tự chạy (nếu dùng Launcher Kiosk) |

---
**Lưu ý vận hành:**
*   Với Android: Nếu rút dây máy in ra cắm lại, có thể cần vào Cài đặt để Quét/Cấp quyền lại nếu ID thiết bị thay đổi.
*   Với Windows: Đảm bảo không có hộp thoại Windows Update làm gián đoạn màn hình Kiosk.
