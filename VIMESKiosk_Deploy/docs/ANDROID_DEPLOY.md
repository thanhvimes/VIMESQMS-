
# HƯỚNG DẪN BUILD APP ANDROID (APK) CHO MEDIKIOSK

Tài liệu này hướng dẫn chi tiết cách đóng gói ứng dụng React thành file `.apk` để cài đặt trên máy Kiosk Android, bao gồm cấu hình hỗ trợ **Máy in nhiệt USB**.

## 1. YÊU CẦU HỆ THỐNG
*   **Node.js**: Phiên bản 18+
*   **Android Studio**: Hedgehog trở lên (để hỗ trợ Gradle mới nhất).
*   **Thiết bị:** Máy tính bảng Android hoặc Android Box có hỗ trợ OTG.

## 2. QUY TRÌNH CÀI ĐẶT

### Bước 1: Cài đặt Dependencies & Plugin
Tại thư mục gốc dự án, chạy lệnh:

```bash
# Cài đặt các thư viện lõi
npm install

# Cài đặt Plugin hỗ trợ in nhiệt qua USB (Quan trọng)
npm install thermal-printer-cordova-plugin
```

### Bước 2: Khởi tạo Capacitor (Nếu chưa làm)
```bash
# Build web assets
npm run build

# Khởi tạo config
npx cap init MediKiosk com.medikiosk.app --web-dir dist

# Thêm platform Android
npx cap add android
```

### Bước 3: Cấu hình Android Manifest
Để sử dụng Camera và Máy in USB, bạn cần khai báo quyền trong file `android/app/src/main/AndroidManifest.xml`.

Thêm các dòng sau vào **trước** thẻ `<application>`:

```xml
<!-- Quyền Internet để gọi API -->
<uses-permission android:name="android.permission.INTERNET" />

<!-- Quyền Camera để quét QR -->
<uses-permission android:name="android.permission.CAMERA" />
<uses-feature android:name="android.hardware.camera" />

<!-- Quyền USB để in ấn (Quan trọng cho ThermalPrinter) -->
<uses-feature android:name="android.hardware.usb.host" />
```

Trong thẻ `<application>`, đảm bảo có thuộc tính `android:usesCleartextTraffic="true"` để cho phép gọi API HTTP nội bộ.

## 3. BIÊN DỊCH VÀ XUẤT FILE APK

### Bước 1: Đồng bộ Code & Plugin
Mỗi khi sửa code React hoặc cài thêm plugin, BẮT BUỘC chạy:
```bash
npm run build
npx cap sync
```

### Bước 2: Build bằng Android Studio
1.  Mở Android Studio:
    ```bash
    npx cap open android
    ```
2.  Đợi Gradle Sync hoàn tất.
3.  Trên menu: **Build** > **Build Bundle(s) / APK(s)** > **Build APK(s)**.
4.  File APK sẽ nằm tại: `android/app/build/outputs/apk/debug/app-debug.apk`.

## 4. CẤU HÌNH TRÊN THIẾT BỊ ANDROID

Sau khi cài đặt APK lên máy Kiosk:

### A. Cấu hình Máy in USB
1.  Cắm dây cáp USB của máy in nhiệt vào cổng USB/OTG của thiết bị Android.
2.  Mở App MediKiosk > Vào **Cài đặt** (Pass: `admin`).
3.  Chọn Tab **Thiết bị**.
4.  Bật công tắc **Máy in phiếu**.
5.  Chọn chế độ **USB (Android)**.
6.  Nhấn nút **Quét thiết bị**.
7.  Danh sách máy in sẽ hiện ra. Nhấn nút **Cấp quyền (Shield Icon)** -> Chọn "OK" khi Android hỏi quyền truy cập USB.
8.  Nhấn nút **Chọn (Check Icon)** để lưu lại ID máy in.
9.  Nhấn **In thử** để kiểm tra.

### B. Cấu hình Máy chủ (API)
1.  Trong Cài đặt > Tab **Hệ thống**.
2.  Nhập IP của máy chủ Backend (VD: `http://192.168.1.100:3000`).

### C. Ghim màn hình (Kiosk Mode)
Để ngăn người dùng thoát App:
1.  Vào **Cài đặt Android** > **Bảo mật** > **Ghim ứng dụng (App Pinning)** > Bật ON.
2.  Mở MediKiosk > Mở trình đa nhiệm > Nhấn vào icon App > Chọn **Ghim**.

## TROUBLESHOOTING (GỠ LỖI)

**Q: Nhấn "Quét thiết bị" nhưng không thấy máy in?**
A: Kiểm tra cáp OTG. Đảm bảo máy in đã bật nguồn. Một số máy in giá rẻ cần tắt bật lại nguồn sau khi cắm cáp.

**Q: Lỗi "Permission Denied" khi in?**
A: Bạn cần nhấn nút "Cấp quyền" (biểu tượng cái khiên) trong danh sách thiết bị và đồng ý trên popup của hệ thống Android.

**Q: Video giới thiệu không chạy?**
A: Kiểm tra kết nối Internet. Tính năng tạo video Veo cần kết nối mạng ra ngoài Internet (không chỉ LAN).
