
# PHÂN TÍCH LUỒNG KỸ THUẬT: HỆ THỐNG IN ẤN (PRINTER FLOW)

Tài liệu này mô tả chi tiết cơ chế kết nối và thực thi lệnh in trong mã nguồn hiện tại (`src/services/printerService.ts` và `server/server.js`).

Hệ thống hỗ trợ 3 chế độ in chính. Bạn cần xác định mình đang test trên môi trường nào (PC hay Android) để chọn luồng debug phù hợp.

---

## 1. TỔNG QUAN KIẾN TRÚC

| Chế độ in (Mode) | Môi trường chạy | Cơ chế kỹ thuật | Yêu cầu phần cứng |
| :--- | :--- | :--- | :--- |
| **USB (Android)** | App Android (.apk) | Cordova/Capacitor Plugin (`ThermalPrinter`) | Cáp OTG + Máy in nhiệt USB |
| **LAN (Network)** | PC hoặc Android | Backend Proxy (Node.js `net` module) | Máy in có cổng LAN, cùng dải mạng |
| **DRIVER (PC)** | Trình duyệt PC | Browser Native Print (`window.print`) | Cài Driver máy in trên Windows/Mac |

---

## 2. CHI TIẾT CÁC LUỒNG DỮ LIỆU

### LUỒNG 1: CHẾ ĐỘ USB (Chỉ chạy trên Android App)
**File xử lý:** `src/services/printerService.ts` -> `printTicket` -> `if (type === 'USB')`

1.  **Khởi tạo:**
    *   Người dùng vào "Cài đặt" -> "Thiết bị" -> "Quét thiết bị".
    *   Hệ thống gọi `ThermalPrinter.listPrinters({ type: 'usb' })`.
    *   Người dùng cấp quyền truy cập USB cho thiết bị tìm thấy.

2.  **Tạo lệnh in:**
    *   Hàm `generateEscPosCommands` tạo chuỗi định dạng đặc biệt (VD: `[C]<b>Title</b>`).
    *   Plugin `ThermalPrinter` sẽ tự động chuyển đổi các thẻ này thành mã Hex ESC/POS tương ứng với máy in.

3.  **Thực thi:**
    *   Gọi `ThermalPrinter.printFormattedText({ type: 'usb', id: printerId, text: ... })`.
    *   Dữ liệu đi từ: **App (React)** -> **Capacitor Bridge** -> **Java (Native Android)** -> **USB Port** -> **Máy in**.

**🔴 Tại sao không in được?**
*   Bạn đang test trên trình duyệt PC (Chrome/Edge)? -> **Không hoạt động** (Trình duyệt không thể truy cập cổng USB trực tiếp).
*   Chưa cài Plugin? -> Kiểm tra `package.json` có `thermal-printer-cordova-plugin` không.
*   Chưa cấp quyền? -> Phải nhấn nút "Cấp quyền" (biểu tượng khiên) trong Tab Thiết bị.

---

### LUỒNG 2: CHẾ ĐỘ LAN (In qua mạng)
**File xử lý:** `src/services/printerService.ts` (Frontend) & `server/server.js` (Backend)

Đây là mô hình **Proxy Printing**. Trình duyệt web bảo mật không cho phép mở kết nối TCP Socket trực tiếp tới máy in, nên phải nhờ Backend Node.js làm trung gian.

1.  **Tạo lệnh in (Frontend):**
    *   Hệ thống tạo chuỗi lệnh ESC/POS thô (Raw Bytes) sử dụng các mã Hex (VD: `\x1B\x40` để reset, `\x1D\x56` để cắt giấy).
    *   Dữ liệu được chuyển thành mảng số (`Uint8Array`) -> `Array`.

2.  **Gửi yêu cầu (Frontend -> Backend):**
    *   Frontend gọi API: `POST /api/print`.
    *   Body: `{ ip: "192.168.1.200", port: 9100, data: [27, 64, ...] }`.

3.  **Thực thi (Backend Node.js):**
    *   Backend nhận request tại endpoint `/api/print`.
    *   Sử dụng module `net` của Node.js để mở kết nối TCP tới IP máy in:
        ```javascript
        const printer = new net.Socket();
        printer.connect(port, ip, () => {
            printer.write(buffer); // Gửi Raw Bytes sang máy in
        });
        ```

**🔴 Tại sao không in được?**
*   **Backend chưa chạy:** Bạn đã chạy `node server/server.js` chưa?
*   **Sai IP:** IP máy in và IP máy tính chạy Server có thông nhau không? (Ping thử).
*   **CORS:** Nếu Frontend chạy port 5173 nhưng Backend chạy port 3000, Browser có chặn request không? (Kiểm tra F12 -> Network).

---

### LUỒNG 3: CHẾ ĐỘ DRIVER (In qua PC Windows/Mac)
**File xử lý:** `src/services/printerService.ts` -> `if (type === 'DRIVER')`

1.  **Tạo lệnh in:**
    *   Hàm `fillTemplate` lấy file HTML mẫu (`DEFAULT_TEMPLATE`).
    *   Thay thế các biến `{{patientName}}`, `{{ticketNumber}}` bằng dữ liệu thật.

2.  **Thực thi:**
    *   Tạo một `<iframe>` ẩn trong DOM.
    *   Ghi nội dung HTML vào iframe.
    *   Gọi `iframe.contentWindow.print()`.

3.  **Hộp thoại in:**
    *   Mặc định trình duyệt sẽ hiện hộp thoại chọn máy in.
    *   Để in tự động (Silent Print), cần cấu hình Shortcut Chrome với tham số `--kiosk-printing`.

**🔴 Tại sao không in được?**
*   Chưa cài Driver máy in trên Windows.
*   Máy in chưa được set là **Default Printer**.
*   Trình duyệt chặn Pop-up.

---

## 3. HƯỚNG DẪN DEBUG (GỠ LỖI)

Để tìm ra nguyên nhân, hãy thực hiện theo check-list sau:

### Bước 1: Kiểm tra Backend (Quan trọng nhất cho LAN Mode)
1.  Mở Terminal chạy Backend: `node server/server.js`.
2.  Đảm bảo log hiện: `🚀 Server đang chạy tại http://localhost:3000`.
3.  Nếu bạn test LAN, hãy dùng phần mềm **Postman** gửi request thử để loại trừ lỗi Frontend:
    *   **Method:** POST
    *   **URL:** `http://localhost:3000/api/print`
    *   **Body (JSON):**
        ```json
        {
            "ip": "192.168.1.xxx",  // Thay bằng IP máy in thật
            "port": 9100,
            "data": [27, 64, 84, 69, 83, 84, 10] // Lệnh in chữ "TEST" và xuống dòng
        }
        ```
    *   Nếu máy in chạy -> Backend ngon, lỗi do Frontend.
    *   Nếu lỗi -> Kiểm tra IP hoặc dây mạng máy in.

### Bước 2: Kiểm tra Frontend
1.  Mở Kiosk App (Web hoặc Android).
2.  Vào **Cài đặt (Pass: admin)** -> **Thiết bị**.
3.  Bật Console Log (F12 nếu trên PC) để xem lỗi.
4.  Nhấn nút **"Xem trước & In thử"**:
    *   Nếu dùng LAN: Tab Network có gọi API `/api/print` không? Status 200 hay 500?
    *   Nếu dùng USB: Có hiện popup xin quyền USB không?

### Bước 3: Kiểm tra mẫu in (Template)
*   Nếu dùng chế độ **FILE**, hãy nhấn nút đó. Nó sẽ tải về 1 file `.txt`.
*   Mở file đó xem nội dung bên trong có dữ liệu không. Nếu file rỗng -> Lỗi logic tạo chuỗi lệnh.

---

## 4. KẾT LUẬN

*   Nếu bạn đang ngồi trên máy tính và muốn test nhanh: Hãy dùng chế độ **DRIVER** (Cài driver máy in cho Windows trước).
*   Nếu bạn có máy in LAN: Hãy dùng chế độ **LAN** và đảm bảo Backend Node.js đang chạy.
*   Nếu bạn build ra APK chạy trên Tablet: Hãy dùng chế độ **USB** và đảm bảo cáp OTG hoạt động tốt.
