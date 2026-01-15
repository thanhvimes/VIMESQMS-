
/**
 * BACKEND SERVER NODE.JS (Express + PostgreSQL)
 * Chạy bằng lệnh: node server/server.js
 */

const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const net = require('net');
const fs = require('fs'); // Import FS to check file existence
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;

// Cấu hình kết nối Database Postgres
const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'clinic_queue',
  password: process.env.DB_PASSWORD || 'password',
  port: process.env.DB_PORT || 5432,
  connectionTimeoutMillis: 5000, 
});

// Mock Data
const MOCK_DB = {
    departments: [
        { id: 'KKB', name: 'Khoa Khám Bệnh', description: 'Khám đa khoa ban đầu' },
        { id: 'KCC', name: 'Khoa Cấp Cứu', description: 'Tiếp nhận cấp cứu 24/7' },
        { id: 'KNO', name: 'Khoa Nội Tổng Quát', description: 'Các bệnh lý nội khoa' },
        { id: 'KNH', name: 'Khoa Nhi', description: 'Khám và điều trị cho trẻ em' }
    ],
    provinces: [
        { code: '01', name: 'Thành phố Hà Nội' },
        { code: '79', name: 'Thành phố Hồ Chí Minh' }
    ],
    wards: []
};

app.use(cors());
app.use(bodyParser.json());

// --- FRONTEND STATIC FILE SERVING ---
// Khi chạy: node server/server.js -> __dirname là .../server
// Frontend build nằm ở .../dist (ngang hàng với thư mục server)
const distPath = path.join(__dirname, '../dist');

console.log(`📂 Kiểm tra thư mục Frontend tại: ${distPath}`);

if (fs.existsSync(distPath)) {
    console.log("✅ Đã tìm thấy Frontend Build. Đang phục vụ Static Files...");
    app.use(express.static(distPath));
} else {
    console.error("❌ CẢNH BÁO: Không tìm thấy thư mục 'dist'!");
    console.error("   Nếu bạn đang chạy trên Server, hãy chắc chắn đã copy thư mục 'dist' vào cùng cấp với thư mục 'server'.");
    console.error("   Cấu trúc thư mục mong đợi:");
    console.error("   /Root");
    console.error("     |-- server/server.js");
    console.error("     |-- dist/index.html");
}

// Helper: Safe Query
const safeQuery = async (queryText, params = [], mockReturn = []) => {
    try {
        const result = await pool.query(queryText, params);
        return result.rows;
    } catch (err) {
        console.warn(`[DB Error] ${err.message}. Using Mock Data.`);
        return mockReturn;
    }
};

// --- SCHEMA MIGRATION HELPERS ---
const ensureTable = async (client, tableName, createQuery) => {
    try {
        await client.query(createQuery);
        console.log(`✅ Table '${tableName}' checked/created.`);
    } catch (e) {
        console.error(`❌ Error creating table '${tableName}':`, e.message);
    }
};

const ensureColumn = async (client, tableName, columnName, columnDef) => {
    try {
        await client.query(`ALTER TABLE ${tableName} ADD COLUMN IF NOT EXISTS ${columnName} ${columnDef}`);
        console.log(`   -> Column '${columnName}' checked in '${tableName}'.`);
    } catch (e) {
        // Ignore error if column exists or table issues (handled by create)
    }
};

// --- DATABASE INITIALIZATION ---
const initDb = async () => {
    let client;
    try {
        client = await pool.connect();
        console.log("🔌 Connected to PostgreSQL.");

        // 1. Create Tables (Base Schema)
        await ensureTable(client, 'qms_departments', `
            CREATE TABLE IF NOT EXISTS qms_departments (
                id VARCHAR(20) PRIMARY KEY, 
                name VARCHAR(100) NOT NULL, 
                description TEXT, 
                is_active BOOLEAN DEFAULT TRUE
            )
        `);

        await ensureTable(client, 'qms_patients', `
            CREATE TABLE IF NOT EXISTS qms_patients (
                id SERIAL PRIMARY KEY, 
                ticket_number VARCHAR(20) NOT NULL, 
                kiosk_id VARCHAR(50), 
                kiosk_type VARCHAR(20), 
                patient_name VARCHAR(100), 
                patient_id VARCHAR(50), 
                identity_number VARCHAR(20), 
                phone VARCHAR(20), 
                dob DATE, 
                address TEXT, 
                department_id VARCHAR(50), 
                is_priority BOOLEAN DEFAULT FALSE, 
                status VARCHAR(20) DEFAULT 'WAITING', 
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await ensureTable(client, 'master_provinces', `CREATE TABLE IF NOT EXISTS master_provinces (code VARCHAR(10) PRIMARY KEY, name VARCHAR(100) NOT NULL)`);
        await ensureTable(client, 'master_wards', `CREATE TABLE IF NOT EXISTS master_wards (code VARCHAR(10) PRIMARY KEY, province_code VARCHAR(10), name VARCHAR(100) NOT NULL, type VARCHAR(50))`);

        // 2. Perform Migrations (Fix missing columns in existing DBs)
        console.log("🔄 Running schema migrations...");
        
        // Fix qms_patients
        await ensureColumn(client, 'qms_patients', 'ticket_number', 'VARCHAR(20)'); // In case old DB used 'code'
        await ensureColumn(client, 'qms_patients', 'is_active', 'BOOLEAN DEFAULT TRUE'); // Add requested is_active
        await ensureColumn(client, 'qms_patients', 'room_id', 'VARCHAR(50)');
        await ensureColumn(client, 'qms_patients', 'updated_at', 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP');

        // Fix qms_departments
        await ensureColumn(client, 'qms_departments', 'is_active', 'BOOLEAN DEFAULT TRUE');

        // 3. Seed Data
        const deptCount = await client.query('SELECT COUNT(*) FROM qms_departments');
        if (parseInt(deptCount.rows[0].count) === 0) {
            console.log("🌱 Seeding Departments...");
            await client.query(`
                INSERT INTO qms_departments (id, name, description, is_active) VALUES
                ('KKB', 'Khoa Khám Bệnh', 'Khám đa khoa ban đầu', true),
                ('KCC', 'Khoa Cấp Cứu', 'Tiếp nhận cấp cứu 24/7', true),
                ('KNO', 'Khoa Nội Tổng Quát', 'Các bệnh lý nội khoa', true),
                ('KNH', 'Khoa Nhi', 'Khám và điều trị cho trẻ em', true)
            `);
        }

    } catch (err) {
        console.error("⚠️ Database Init Failed:", err.message);
    } finally {
        if (client) client.release();
    }
};

initDb();

// --- API ENDPOINTS ---

// 1. Get Departments
app.get('/api/departments', async (req, res) => {
    // Only return active departments
    const data = await safeQuery(
        'SELECT * FROM qms_departments WHERE is_active = TRUE ORDER BY name',
        [],
        MOCK_DB.departments
    );
    res.json(data);
});

// 2. Get Provinces
app.get('/api/provinces', async (req, res) => {
    const data = await safeQuery("SELECT sp_id as code, sp_name as name FROM sys_prov WHERE sp_active = 'Y'", [], MOCK_DB.provinces);
    res.json(data);
});

// 3. Get Wards
app.get('/api/provinces/:code/wards', async (req, res) => {
    const { code } = req.params;
    const data = await safeQuery("SELECT sv_id as code, sv_name as name FROM sys_vill WHERE sv_active = 'Y' AND sv_provid = $1 ORDER BY name", [code], MOCK_DB.wards);
    res.json(data);
});

// 4. Create Ticket (Queue)
app.post('/api/queue', async (req, res) => {
    let client;
    try {
        const { 
            ticketNumber, kioskId, kioskType, patientName, patientId, 
            identityNumber, department, isPriority, phone, dob, address 
        } = req.body;

        // Validation simple
        if (!ticketNumber) return res.status(400).json({ success: false, message: 'Missing ticketNumber' });

        client = await pool.connect();
        
        // Insert with new columns (is_active defaults to true via DB)
        const query = `
            INSERT INTO qms_patients 
            (ticket_number, kiosk_id, kiosk_type, patient_name, patient_id, identity_number, phone, dob, address, department_id, is_priority, status)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'WAITING')
            RETURNING id, ticket_number, created_at
        `;
        
        const values = [
            ticketNumber, kioskId, kioskType, patientName, patientId, 
            identityNumber, phone, dob, address, department, isPriority
        ];

        const result = await client.query(query, values);
        
        console.log(`✅ Ticket Created: ${ticketNumber}`);
        res.status(201).json({ success: true, data: result.rows[0] });

    } catch (err) {
        console.error("❌ DB Insert Error:", err.message);
        // Fallback to Mock response to keep Kiosk running
        res.status(201).json({ success: true, id: Date.now(), mock: true, message: "Offline Mode" });
    } finally {
        if (client) client.release();
    }
});

// 5. Printer Bridge
app.post('/api/print', (req, res) => {
    const { ip, port, data } = req.body;
    if (!ip || !port || !data) return res.status(400).json({ success: false, message: 'Missing parameters' });

    const printer = new net.Socket();
    printer.setTimeout(3000);

    printer.connect(port, ip, () => {
        const buffer = Buffer.from(data);
        printer.write(buffer, () => {
            printer.destroy();
            res.json({ success: true });
        });
    });

    printer.on('error', (err) => {
        res.status(500).json({ success: false, error: err.message });
        printer.destroy();
    });

    printer.on('timeout', () => {
        res.status(504).json({ success: false, message: 'Timeout' });
        printer.destroy();
    });
});

// --- SPA FALLBACK HANDLER ---
// Bất kỳ request nào không phải API sẽ trả về file index.html của Frontend
app.get('*', (req, res) => {
  const indexHtml = path.join(distPath, 'index.html');
  if (fs.existsSync(indexHtml)) {
      res.sendFile(indexHtml);
  } else {
      res.status(503).send(`
        <html>
          <body style="font-family: sans-serif; text-align: center; padding: 50px;">
            <h1 style="color: red;">Frontend Build Missing</h1>
            <p>Server could not find: <code>${indexHtml}</code></p>
            <p>Please ensure you have run <code>npm run build</code> and the <code>dist</code> folder is next to the <code>server</code> folder.</p>
          </body>
        </html>
      `);
  }
});

app.listen(port, () => {
  console.log(`🚀 Server running on http://localhost:${port}`);
});
