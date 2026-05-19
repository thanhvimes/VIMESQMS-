<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# VIMESQMS - Hệ thống quản lý hàng đợi (QMS)

Hệ thống hàng đợi chuyên biệt phục vụ cho toàn bộ các khoa phòng trong bệnh viện. 

## Tính năng chính
- **Portal**: Cổng điều hướng dành cho nhân viên y tế.
- **Admin Dashboard**: Quản lý phân vùng (Zoning), Quầy (Counters) và cấu hình hệ thống.
- **Display**: Màn hình hiển thị số thứ tự tại quầy và màn hình trung tâm.
- **Calling Console**: Giao diện gọi số dành cho bác sĩ/điều dưỡng.

## Cấu trúc thư mục
- `/components`: Các thành phần giao diện React/TypeScript.
- `/server`: Backend Express.js xử lý logic hàng đợi và kết nối HIS.
- `/services`: Các dịch vụ kết nối API.

## Hướng dẫn cài đặt
1. Cài đặt thư viện: `npm install`
2. Chạy server: `npm run server`
3. Chạy frontend (dev): `npm run dev`
4. Build sản phẩm: `npm run build`
