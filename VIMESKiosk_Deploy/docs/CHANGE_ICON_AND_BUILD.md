# Hướng Dẫn Thay Đổi Logo, Splash Screen và Build App

Tài liệu này hướng dẫn cách thay đổi biểu tượng ứng dụng (Icon), màn hình chờ (Splash Screen) và quy trình build file APK cho dự án Android.

## 1. Thay đổi Logo và Splash Screen

Cách chuẩn nhất và dễ dàng nhất là sử dụng công cụ **`@capacitor/assets`**. Công cụ này sẽ tự động cắt ảnh chuẩn kích thước cho mọi loại màn hình.

### Bước 1: Cài đặt công cụ
Mở Terminal (Command Prompt hoặc PowerShell) tại thư mục gốc dự án và chạy lệnh:

```bash
npm install @capacitor/assets --save-dev
```

### Bước 2: Chuẩn bị hình ảnh
Bạn cần chuẩn bị file ảnh (định dạng `.png` hoặc `.jpg`) với chất lượng cao.

1.  Tạo thư mục tên là **`assets`** ngay tại thư mục gốc của dự án (nếu chưa có).
2.  Copy file ảnh vào thư mục `assets` đó và đổi tên như sau:
    *   **`icon.png`**: Dùng làm Logo app. Kích thước tối thiểu khuyến nghị: **1024 x 1024 px**.
    *   **`splash.png`**: Dùng làm màn hình chờ. Kích thước tối thiểu khuyến nghị: **2732 x 2732 px**.
    *   *(Tùy chọn)* **`icon-background.png`** và **`icon-foreground.png`**: Dùng cho Adaptive Icon (Android đời mới).

### Bước 3: Chạy lệnh tạo assets
Sau khi đã có ảnh trong thư mục `assets`, chạy lệnh sau để tự động tạo icon cho Android (và iOS):

```bash
npx capacitor-assets generate
```

Lệnh này sẽ tự động ghi đè các file icon cũ trong thư mục `android/app/src/main/res/`.

---

## 2. Build Ứng dụng Android (APK)

Sau khi thay đổi logo, bạn cần đồng bộ và build lại ứng dụng.

### Bước 1: Build Web Assets
Trước tiên cần build code React/Vite ra thư mục `dist`:

```bash
npm run build
```

### Bước 2: Đồng bộ sang Android
Copy code đã build và cấu hình mới nhất sang thư mục Android:

```bash
npx cap sync android
```

### Bước 3: Build APK

**Cách 1: Sử dụng dòng lệnh (Nhanh nhất)**
Dự án đã có sẵn script để build. Bạn chỉ cần chạy:

```bash
cd android
./gradlew assembleDebug
```
*   File APK kết quả sẽ nằm tại: `android/app/build/outputs/apk/debug/app-debug.apk`

**Cách 2: Sử dụng Android Studio**
1.  Mở thư mục `android` bằng Android Studio.
2.  Đợi Gradle sync xong.
3.  Trên menu, chọn **Build** > **Build Bundle(s) / APK(s)** > **Build APK(s)**.

---

## 3. Lưu ý về iOS

Để build cho iOS, bạn bắt buộc phải sử dụng máy tính chạy **macOS**.

1.  Cài đặt package iOS: `npm install @capacitor/ios`
2.  Thêm platform iOS: `npx cap add ios`
3.  Đồng bộ code: `npx cap sync ios`
4.  Copy thư mục dự án sang máy Mac.
5.  Mở Xcode bằng lệnh `npx cap open ios` và tiến hành Archive để đưa lên App Store.
