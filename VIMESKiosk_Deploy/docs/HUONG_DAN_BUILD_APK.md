
# HƯỚNG DẪN ĐÓNG GÓI ỨNG DỤNG MEDIKIOSK THÀNH FILE APK (ANDROID)

Tài liệu này hướng dẫn chi tiết cách chuyển đổi mã nguồn React (Web) thành ứng dụng Android (.apk) để cài đặt trên máy Kiosk hoặc máy tính bảng. Chúng ta sẽ sử dụng **Capacitor** - giải pháp cầu nối hiện đại nhất hiện nay.

---

## ⚠️ LƯU Ý QUAN TRỌNG VỀ KIẾN TRÚC
Ứng dụng sau khi đóng gói thành APK chỉ chứa phần **Giao diện (Frontend)**.
*   **Frontend (APK):** Chạy trên máy Kiosk/Máy tính bảng.
*   **Backend (Server/Database):** Vẫn phải chạy trên một máy tính/server riêng trong mạng LAN (hoặc Cloud).
*   **Kết nối:** Trong phần Cài đặt của App trên Kiosk, bạn phải nhập IP của máy Server (VD: `http://192.168.1.100:3000`) thay vì `localhost`.

---

## PHẦN 1: CÀI ĐẶT MÔI TRƯỜNG

Để build được Android, bạn cần cài đặt các công cụ sau trên máy tính của mình (Máy Dev):

1.  **Node.js**: Đã có sẵn (dùng để chạy dự án hiện tại).
2.  **Android Studio**: Bắt buộc để biên dịch mã nguồn thành file APK.
    *   Tải tại: [developer.android.com/studio](https://developer.android.com/studio)
    *   Cài đặt xong, mở Android Studio -> Vào **SDK Manager** -> Tải **Android SDK Platform** (bản mới nhất, ví dụ Android 13/14).

---

## PHẦN 2: TÍCH HỢP CAPACITOR VÀO DỰ ÁN

Mở Terminal (CMD/PowerShell) tại thư mục gốc của dự án `medikiosk`, chạy lần lượt các lệnh sau:

### Bước 1: Build dự án web
Tạo thư mục `dist` chứa code đã tối ưu.
```bash
npm run build
```

### Bước 2: Cài đặt thư viện Capacitor
```bash
npm install @capacitor/core
npm install -D @capacitor/cli @capacitor/android
```

### Bước 3: Khởi tạo cấu hình
```bash
npx cap init
```
Hệ thống sẽ hỏi vài thông tin, hãy điền như sau:
*   **App name:** `MediKiosk`
*   **App Package ID:** `com.medikiosk.app` (Đây là ID duy nhất của app)
*   **Web asset directory:** `dist` (Mặc định)

### Bước 4: Thêm nền tảng Android
```bash
npx cap add android
```

---

## PHẦN 3: CẤU HÌNH QUYỀN (PERMISSIONS) & MẠNG

Đây là bước quan trọng nhất để App hoạt động được Camera và kết nối Server nội bộ.

### Bước 1: Mở dự án trong Android Studio
Chạy lệnh sau để mở thư mục `android` bằng Android Studio:
```bash
npx cap open android
```
*(Đợi Android Studio khởi động và thanh tiến trình Gradle phía dưới chạy xong - mất khoảng 2-5 phút lần đầu).*

### Bước 2: Cấp quyền Camera & Cho phép HTTP
Trong Android Studio, tìm file theo đường dẫn bên trái:
📂 **app** > **manifests** > **AndroidManifest.xml**

1.  **Thêm quyền Camera:**
    Dán dòng sau vào **trước** thẻ `<application ...>`:
    ```xml
    <uses-permission android:name="android.permission.CAMERA" />
    <uses-feature android:name="android.hardware.camera" />
    ```

2.  **Cho phép kết nối HTTP (Cleartext Traffic):**
    Android mặc định chặn kết nối `http://` (chỉ cho `https://`). Vì server nội bộ thường dùng http, ta cần mở khóa.
    Tìm thẻ `<application ...>` và thêm thuộc tính `android:usesCleartextTraffic="true"` vào bên trong.

    **Ví dụ file AndroidManifest.xml hoàn chỉnh:**
    ```xml
    <?xml version="1.0" encoding="utf-8"?>
    <manifest xmlns:android="http://schemas.android.com/apk/res/android"
        package="com.medikiosk.app">

        <!-- THÊM QUYỀN Ở ĐÂY -->
        <uses-permission android:name="android.permission.INTERNET" />
        <uses-permission android:name="android.permission.CAMERA" /> 
        <uses-feature android:name="android.hardware.camera" />

        <application
            android:allowBackup="true"
            android:icon="@mipmap/ic_launcher"
            android:label="@string/app_name"
            android:roundIcon="@mipmap/ic_launcher_round"
            android:supportsRtl="true"
            android:theme="@style/AppTheme"
            android:usesCleartextTraffic="true"> <!-- QUAN TRỌNG -->

            <activity ... >
                ...
            </activity>
        </application>
    </manifest>
    ```

---

## PHẦN 4: ĐỒNG BỘ VÀ BUILD APK

### Bước 1: Đồng bộ code mới nhất
Mỗi khi bạn sửa code React (file .tsx), bạn cần chạy 2 lệnh này để cập nhật sang Android:
```bash
npm run build
npx cap sync
```

### Bước 2: Xuất file APK
1.  Quay lại giao diện **Android Studio**.
2.  Trên thanh menu trên cùng, chọn **Build** -> **Build Bundle(s) / APK(s)** -> **Build APK(s)**.
3.  Chờ quá trình build hoàn tất (nhìn thanh trạng thái góc dưới bên phải).
4.  Khi xong, một thông báo hiện lên: *"APK(s) generated successfully..."*. Nhấn vào chữ **locate** để mở thư mục chứa file.
    *   File thường nằm tại: `android/app/build/outputs/apk/debug/app-debug.apk`.

---

## PHẦN 5: CÀI ĐẶT LÊN THIẾT BỊ

1.  Copy file `app-debug.apk` vừa tạo vào điện thoại hoặc máy Kiosk (qua dây cáp USB, Zalo, hoặc Google Drive).
2.  Trên thiết bị, nhấn vào file để cài đặt.
3.  **Lưu ý:** Nếu thiết bị hỏi "Cài đặt từ nguồn không xác định" (Unknown sources), hãy chọn **Cho phép (Allow)**.

---

## CÂU HỎI THƯỜNG GẶP (TROUBLESHOOTING)

**Q1: App mở lên nhưng màn hình trắng hoặc không load được API?**
*   **Nguyên nhân:** Có thể do chưa cấu hình đúng địa chỉ IP Server.
*   **Khắc phục:**
    1.  Đảm bảo máy Server và máy Kiosk cùng bắt chung 1 mạng Wifi/LAN.
    2.  Vào App -> Nhấn logo góc trái trên -> Nhập pass `admin` -> Tab **Hệ thống**.
    3.  Đổi `API Endpoint` từ `http://localhost:3000` thành IP thực của máy Server (VD: `http://192.168.1.15:3000`).

**Q2: Camera không bật khi nhấn Quét mã?**
*   **Nguyên nhân:** Chưa cấp quyền hoặc Android chặn.
*   **Khắc phục:**
    1.  Vào Cài đặt của điện thoại -> Ứng dụng -> MediKiosk -> Quyền -> Bật Camera.
    2.  Kiểm tra lại file `AndroidManifest.xml` xem đã thêm dòng `<uses-permission android:name="android.permission.CAMERA" />` chưa.

**Q3: Tôi muốn đổi Icon và Tên App hiển thị trên màn hình?**
*   **Tên App:** Sửa file `android/app/src/main/res/values/strings.xml`.
*   **Icon:** Trong Android Studio, chuột phải vào thư mục `res` -> New -> Image Asset -> Chọn ảnh logo của bạn để tạo bộ icon mới.
