
# TÀI LIỆU KỸ THUẬT (TECHNICAL DOCUMENTATION)
**Dự án:** MediKiosk Frontend  
**Framework:** React 18 + Vite + TypeScript + Capacitor (Android)

---

## 1. CÔNG NGHỆ SỬ DỤNG (TECH STACK)

| Thành phần | Công nghệ | Mục đích |
| :--- | :--- | :--- |
| **Core Framework** | React 18 | Xây dựng giao diện người dùng (UI Component-based). |
| **Mobile Runtime** | Capacitor 5 | Đóng gói ứng dụng web thành App Android (.apk). |
| **Language** | TypeScript | Đảm bảo tính chặt chẽ của dữ liệu (Type Safety). |
| **Styling** | Tailwind CSS | Thiết kế giao diện Responsive, hỗ trợ Dark/Light mode nền tảng. |
| **AI Integration** | Google GenAI SDK | **Gemini 2.5 Flash** (Tư vấn bệnh án) & **Veo** (Tạo Video giới thiệu). |
| **Printer Driver** | ThermalPrinter Plugin | Hỗ trợ in trực tiếp qua cổng **USB OTG** trên Android. |
| **Scanner** | useHIDScanner (Custom Hook) | Xử lý tín hiệu từ máy quét mã vạch vật lý (HID mode). |

---

## 2. KIẾN TRÚC DỰ ÁN (PROJECT STRUCTURE)

```
/
├── android/             # Mã nguồn Native Android (do Capacitor tạo)
├── src/
│   ├── components/      # UI Components
│   │   ├── settings/    # [NEW] Các tab cấu hình chi tiết (Device, Network, Brand...)
│   │   ├── history/     # [NEW] Các tab chi tiết hồ sơ sức khỏe
│   │   ├── Introduction.tsx # [NEW] Màn hình giới thiệu tích hợp Veo AI
│   │   └── ...
│   ├── services/        # Logic nghiệp vụ
│   │   ├── printerService.ts # [UPDATED] Hỗ trợ 3 chế độ: Driver (PC), LAN (Proxy), USB (Android)
│   │   ├── videoService.ts   # [NEW] Service tạo video từ Google Veo
│   │   └── apiService.ts     # Kết nối Backend
│   ├── hooks/           
│   │   └── useHIDScanner.ts  # Hook xử lý sự kiện bàn phím từ máy quét QR
│   ├── types.ts         # Định nghĩa kiểu dữ liệu (PrinterConfig, AdConfig...)
│   └── App.tsx          # Root Component & Global State
├── docs/                # Tài liệu dự án
└── vite.config.ts       # Cấu hình build (Base path './' cho Android)
```

---

## 3. CÁC MODULE KỸ THUẬT QUAN TRỌNG

### 3.1. Hệ thống In ấn Đa nền tảng (Printer System)
File: `src/services/printerService.ts`
Hệ thống hỗ trợ 3 cơ chế in dựa trên môi trường chạy:

1.  **Mode USB (Android Only):**
    *   Sử dụng plugin `ThermalPrinter` để giao tiếp trực tiếp qua cổng USB OTG.
    *   Sử dụng tập lệnh ESC/POS định dạng tùy biến (`[C]`, `[L]`, `[R]`).
    *   Yêu cầu quyền truy cập USB Host trên thiết bị Android.

2.  **Mode LAN (Network):**
    *   Gửi lệnh ESC/POS dạng Hex/Buffer tới Backend API (`/api/print`).
    *   Backend sử dụng TCP Socket để đẩy lệnh tới máy in qua mạng LAN.
    *   Giải pháp này vượt qua hạn chế chặn kết nối TCP trực tiếp của trình duyệt.

3.  **Mode Driver (PC/Browser):**
    *   Render HTML Template ẩn trong `iframe`.
    *   Gọi `window.print()`. Yêu cầu trình duyệt cấu hình `--kiosk-printing` để in tự động (Silent Print).

### 3.2. Tích hợp AI (Google GenAI)
*   **Gemini 2.5 Flash:** Sử dụng để phân tích dữ liệu JSON của hồ sơ bệnh án (`MedicalRecord`), tạo ra bản tóm tắt dễ hiểu cho bệnh nhân.
*   **Google Veo:** Sử dụng để tạo video giới thiệu bệnh viện theo thời gian thực dựa trên `prompt` cấu hình.
    *   Quy trình: Gửi Prompt -> Polling trạng thái -> Tải Video Bytes -> Blob URL -> Player.

### 3.3. Xử lý Scanner Vật lý (HID Mode)
File: `src/hooks/useHIDScanner.ts`
*   Máy quét mã vạch hoạt động như một bàn phím (HID).
*   Hook lắng nghe sự kiện `keydown` toàn cục.
*   **Logic:**
    *   Chặn hành vi nhập liệu vào ô input (nếu đang không focus vào ô nhập tay).
    *   Tính toán tốc độ gõ phím (<100ms/key) để phân biệt máy quét và người gõ.
    *   Buffer dữ liệu và emit sự kiện `onScan` khi nhận phím Enter.

---

## 4. LƯU Ý VỀ HIỆU NĂNG & BẢO MẬT
*   **Video Memory:** Video tạo từ Veo được lưu dạng Blob URL, cần `URL.revokeObjectURL` khi unmount component để tránh tràn bộ nhớ.
*   **API Keys:** Trên môi trường Android, API Key Google AI được bảo vệ thông qua biến môi trường lúc build hoặc cơ chế chọn Key của AI Studio.
*   **Permissions:** App Android yêu cầu cấp quyền Camera và USB Host Runtime trong lần chạy đầu tiên.
