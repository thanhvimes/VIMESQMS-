
# HƯỚNG DẪN TRIỂN KHAI BACKEND (PRODUCTION DEPLOYMENT)

Tài liệu này hướng dẫn chi tiết cách cài đặt và vận hành máy chủ Backend (Node.js + PostgreSQL) cho hệ thống MediKiosk trên môi trường thực tế (Linux Ubuntu hoặc Windows Server).

---

## MỤC LỤC
1. [Yêu cầu phần cứng](#1-yêu-cầu-phần-cứng)
2. [Cài đặt Môi trường (Linux Ubuntu)](#2-cài-đặt-môi-trường-linux-ubuntu-recommended)
3. [Cài đặt Môi trường (Windows Server)](#3-cài-đặt-môi-trường-windows-server)
4. [Cấu hình Cơ sở dữ liệu](#4-cấu-hình-cơ-sở-dữ-liệu-postgresql)
5. [Cấu hình Ứng dụng Backend](#5-cấu-hình-ứng-dụng-backend)
6. [Cấu hình PM2 (Quản lý tiến trình)](#6-cấu-hình-pm2-giữ-server-luôn-chạy)
7. [Kết nối Frontend với Backend](#7-kết-nối-frontend-với-backend)

---

## 1. YÊU CẦU PHẦN CỨNG

*   **OS:** Ubuntu Server 20.04/22.04 LTS (Khuyên dùng) hoặc Windows Server 2016+.
*   **CPU:** 2 Core trở lên.
*   **RAM:** Tối thiểu 4GB.
*   **Disk:** SSD 50GB trở lên.
*   **Mạng:** Có IP Tĩnh (Static IP) trong mạng LAN bệnh viện để các máy Kiosk kết nối tới.

---

## 2. CÀI ĐẶT MÔI TRƯỜNG (LINUX UBUNTU - RECOMMENDED)

Truy cập SSH vào máy chủ và chạy các lệnh sau:

### Bước 1: Cài đặt Node.js (v18 hoặc v20)
```bash
sudo apt update
sudo apt install -y curl
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs
# Kiểm tra
node -v
npm -v
```

### Bước 2: Cài đặt PostgreSQL
```bash
sudo apt install -y postgresql postgresql-contrib
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

### Bước 3: Cài đặt PM2 (Process Manager)
PM2 giúp server tự khởi động lại khi bị crash hoặc khi reboot máy.
```bash
sudo npm install -g pm2
```

---

## 3. CÀI ĐẶT MÔI TRƯỜNG (WINDOWS SERVER)

Nếu bệnh viện hạ tầng Windows:
1.  **Node.js:** Tải file `.msi` từ [nodejs.org](https://nodejs.org/) và cài đặt.
2.  **PostgreSQL:** Tải bộ cài từ [postgresql.org](https://www.postgresql.org/download/windows/) và cài đặt. Ghi nhớ mật khẩu user `postgres` khi cài đặt.
3.  **PM2:** Mở PowerShell (Admin) chạy `npm install -g pm2`.

---

## 4. CẤU HÌNH CƠ SỞ DỮ LIỆU (POSTGRESQL)

### Bước 1: Tạo Database và User
Đăng nhập vào Postgres console:
```bash
# Linux
sudo -u postgres psql

# Windows (SQL Shell)
# Đăng nhập bằng user postgres đã tạo lúc cài
```

Chạy các lệnh SQL sau:
```sql
-- 1. Tạo Database
CREATE DATABASE medikiosk_db;

-- 2. Tạo User riêng cho app (thay 'secure_password' bằng mật khẩu mạnh)
CREATE USER kiouser WITH ENCRYPTED PASSWORD 'secure_password';

-- 3. Cấp quyền
GRANT ALL PRIVILEGES ON DATABASE medikiosk_db TO kiouser;

-- 4. Kết nối vào DB mới để cấp quyền Schema
\c medikiosk_db
GRANT ALL ON SCHEMA public TO kiouser;
```

### Bước 2: Khởi tạo Bảng (Schema)
Copy nội dung file `server/database.txt` trong mã nguồn.
Dán và chạy toàn bộ câu lệnh SQL trong đó để tạo các bảng (`patients`, `medical_records`, `services`, v.v...).

---

## 5. CẤU HÌNH ỨNG DỤNG BACKEND

### Bước 1: Copy mã nguồn lên Server
Copy toàn bộ thư mục dự án lên server (ví dụ tại `/var/www/medikiosk`).

### Bước 2: Cài đặt thư viện
Tại thư mục gốc dự án:
```bash
npm install --production
```

### Bước 3: Tạo file môi trường (.env)
Tạo file `.env` tại thư mục gốc để chứa cấu hình mật:

```bash
# Tạo file .env
nano .env
```

Nội dung file `.env`:
```env
# Cấu hình Server
PORT=3000
NODE_ENV=production

# Cấu hình Database (Thông tin đã tạo ở Mục 4)
DB_USER=kiouser
DB_HOST=localhost
DB_NAME=medikiosk_db
DB_PASSWORD=secure_password
DB_PORT=5432

# Cấu hình API Key (Cho tính năng AI - Gemini & Veo)
# Lấy key tại: https://aistudio.google.com/
API_KEY=AIzaSyDxxxxxxxxxxxxxxxxxxxxxxxx
```

---

## 6. CẤU HÌNH PM2 (GIỮ SERVER LUÔN CHẠY)

### Bước 1: Khởi chạy Server
```bash
# Đứng tại thư mục gốc dự án
pm2 start server/server.js --name "medikiosk-api"
```

### Bước 2: Lưu cấu hình khởi động cùng hệ thống
```bash
# Linux
pm2 startup
pm2 save

# Windows (Cần cài thêm pm2-windows-service)
npm install -g pm2-windows-service
pm2-service-install
pm2 save
```

### Các lệnh quản lý cơ bản:
*   Xem trạng thái: `pm2 status`
*   Xem log lỗi: `pm2 logs medikiosk-api`
*   Khởi động lại: `pm2 restart medikiosk-api`
*   Dừng: `pm2 stop medikiosk-api`

---

## 7. KẾT NỐI FRONTEND VỚI BACKEND

### Tình huống A: Kiosk chạy Web trên PC
1.  Build frontend: `npm run build` trên máy cá nhân.
2.  Copy thư mục `dist` vào thư mục gốc của dự án trên Server (cùng cấp với thư mục `server/`).
3.  Backend Node.js đã được cấu hình để phục vụ file tĩnh trong `dist`.
4.  Truy cập Kiosk qua: `http://<IP_SERVER>:3000`.

### Tình huống B: Kiosk chạy App Android (APK)
1.  Trên máy Server, xác định IP LAN (ví dụ `192.168.1.100`).
2.  Mở App trên máy tính bảng -> Vào **Cài đặt** (Pass: `admin`).
3.  Vào Tab **Hệ thống**.
4.  Nhập **API Endpoint**: `http://192.168.1.100:3000`.
5.  Lưu lại.

---

## 8. BẢO MẬT & TƯỜNG LỬA (FIREWALL)

Nếu chạy trên Linux Ubuntu, hãy bật tường lửa UFW:

```bash
# Cho phép SSH
sudo ufw allow ssh

# Cho phép port 3000 (Backend)
sudo ufw allow 3000/tcp

# Bật tường lửa
sudo ufw enable
```

Nếu muốn chạy qua port 80 (HTTP) để không cần gõ :3000, bạn nên cài đặt **Nginx** làm Reverse Proxy.

### Cấu hình Nginx (Tùy chọn nâng cao)
```bash
sudo apt install nginx
sudo nano /etc/nginx/sites-available/medikiosk
```
Nội dung config:
```nginx
server {
    listen 80;
    server_name _;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```
Sau đó enable site và restart Nginx:
```bash
sudo ln -s /etc/nginx/sites-available/medikiosk /etc/nginx/sites-enabled/
sudo systemctl restart nginx
```
Lúc này Kiosk truy cập qua: `http://192.168.1.100` (không cần port).
