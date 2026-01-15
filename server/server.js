
/**
 * BACKEND SERVER NODE.JS (Express + PostgreSQL)
 */

const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const net = require('net');
const fs = require('fs');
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
        { id: 'KCC', name: 'Khoa Cấp Cứu', description: 'Tiếp nhận cấp cứu 24/7' }
    ],
    provinces: [
        { code: '01', name: 'Thành phố Hà Nội' },
        { code: '79', name: 'Thành phố Hồ Chí Minh' }
    ],
    wards: []
};

app.use(cors());
app.use(bodyParser.json());

const distPath = path.join(__dirname, '../dist');
if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
}

const safeQuery = async (queryText, params = [], mockReturn = []) => {
    try {
        const result = await pool.query(queryText, params);
        return result.rows;
    } catch (err) {
        console.warn(`[DB Error] ${err.message}. Using Mock Data.`);
        return mockReturn;
    }
};

// --- API ENDPOINTS ---

app.get('/api/his/patient/:identity', async (req, res) => {
    const { identity } = req.params;
    const start = Date.now();
    console.log(`[HIS API] Searching for patient: ${identity}`);

    try {
        const data = await safeQuery(`
            SELECT hp_patientno AS patientId,
            trim(hp_surname ||' '|| hp_midname ||' '|| hp_firstname) AS name,
            hp_birthdate AS dob,
            CASE WHEN hp_sex = 'M' THEN 'Nam' WHEN hp_sex = 'F' THEN 'Nữ' ELSE 'Khác' END AS gender,
            hp_sin AS identityNumber,
            hp_cmnddate AS identityDate,
            hms_getaddress(hp_provid, hp_distid, hp_villid) AS address,
            hp_provid AS provinceCode, 
            hp_villid AS wardCode,
            hc_cardno AS insuranceNumber,    
            hp_contacttel AS phone  
            FROM hms_patient
            LEFT JOIN hms_card ON (hc_patientno = hp_patientno)
            WHERE hp_sin = $1 LIMIT 1`, [identity]);

        const duration = Date.now() - start;
        console.log(`[HIS API] Patient lookup took ${duration}ms for ID: ${identity}`);

        if (data.length > 0) {
            res.json(data[0]);
        } else {
            res.status(404).json({ message: "Patient not found in HIS" });
        }
    } catch (err) {
        const duration = Date.now() - start;
        console.error(`[HIS API] Fatal Error after ${duration}ms:`, err.message);
        res.status(500).json({ success: false, message: "Lookup failed" });
    }
});

app.get('/api/departments', async (req, res) => {
    const data = await safeQuery(
        `SELECT sd_id as id, sd_name as name FROM sys_dept WHERE sd_isactive ='Y' ORDER BY sd_name`,
        [],
        MOCK_DB.departments
    );
    res.json(data);
});

app.get('/api/specialties/:deptid', async (req, res) => {
    const { deptid } = req.params;
    const data = await safeQuery(
        `SELECT DISTINCT hrk_code as id, ss_desc as name FROM hms_roomlist_kios
        LEFT JOIN sys_sel ON (ss_id ='hms_room_kios' AND CAST(ss_code AS INT) = hrk_code)
        WHERE hrk_deptid = $1 AND hrk_active = 'Y' ORDER BY hrk_code`, [deptid], []
    );
    res.json(data);
});

app.get('/api/provinces', async (req, res) => {
    const data = await safeQuery("SELECT sp_id as code, sp_name as name FROM sys_prov WHERE sp_active = 'Y'", [], MOCK_DB.provinces);
    res.json(data);
});

app.get('/api/provinces/:code/wards', async (req, res) => {
    const { code } = req.params;
    const data = await safeQuery("SELECT sv_id as code, sv_name as name FROM sys_vill WHERE sv_active = 'Y' AND sv_provid = $1 ORDER BY name", [code], []);
    res.json(data);
});

app.post('/api/queue', async (req, res) => {
    try {
        const {
            ticketNumber, kioskId, kioskType, patientName,
            identityNumber, kioskDeptCode, specialtyCode, isPriority, phone, dob, address, insuranceCard,
            provinceCode, wardCode, gender, identityDate
        } = req.body;

        const queryText = `SELECT * FROM qms_register_ticket($1, $2, $3, $4, $5, $6, TO_DATE($7, 'DD/MM/YYYY'), $8, $9, $10, $11, $12, $13, $14, $15, TO_DATE($16, 'DD/MM/YYYY'), $17)`;
        const values = [
            ticketNumber || '000', kioskId, kioskType || "RM", patientName,
            identityNumber, phone, dob || null, address,
            kioskDeptCode, isPriority || false, insuranceCard,
            provinceCode || '0', wardCode || '0', specialtyCode || '0',
            gender || "Nam", identityDate || null, ''
        ];

        console.log(`[Queue] New Registration for ${patientName}. Province: ${provinceCode}, Ward: ${wardCode}`);
        console.log(`[Queue] Values: ${values}`);
        const result = await pool.query(queryText, values);
        const row = result.rows[0] || {};
        console.log(`[Queue] Database Row:`, row);

        // Chuẩn hóa dữ liệu trả về: Ưu tiên CamelCase, fallback Snake_case
        const ticketNumberResult = row.ticketNumber || row.ticket_number || req.body.ticketNumber;
        const roomname = row.roomname || row.room_name || '';

        const finalData = {
            ...row,
            ticketNumber: ticketNumberResult,
            roomname: roomname,
            department: row.department || row.department_name || '',
            docNo: row.docno || row.doc_no || '',
            patientId: row.patientid || row.patient_id || ''
        };

        res.status(201).json({ success: true, data: finalData });
    } catch (err) {
        console.error(`[Queue Error] Fatal: ${err.message}`);

        // Trả về lỗi thực tế cho App thay vì trả về Mock thành công giả tạo
        res.status(500).json({
            success: false,
            message: "Lỗi hệ thống đăng ký HIS: " + err.message
        });
    }
});

app.get('/api/services', async (req, res) => {
    const data = await safeQuery("SELECT hfl_feeid as id, hfl_name as name, hfl_unit as unit, cast(hfl_servprice as int) as price FROM hms_feelist WHERE hfl_active = 'Y' ORDER BY name", []);
    res.json(data);
});

app.post('/api/print', (req, res) => {
    const { type, address, ip, port, data } = req.body;

    if (!data) {
        return res.status(400).json({ success: false, error: "No data provided" });
    }

    const binaryData = Buffer.from(data, 'base64');

    if (type === 'LAN' || (ip && port)) {
        const printer = new net.Socket();
        printer.setTimeout(5000);

        const targetIp = ip || (address && address.includes(':') ? address.split(':')[0] : address);
        const targetPort = port || (address && address.includes(':') ? parseInt(address.split(':')[1]) : 9100);

        console.log(`[Printer] Connecting to LAN printer at ${targetIp}:${targetPort}`);

        printer.connect(targetPort, targetIp, () => {
            printer.write(binaryData, () => {
                printer.destroy();
                res.json({ success: true });
            });
        });

        printer.on('error', (err) => {
            console.error(`[Printer Error] LAN: ${err.message}`);
            res.status(500).json({ success: false, error: `LAN Connection failed: ${err.message}` });
        });
    } else if (type === 'USB') {
        // USB printing implementation for Windows
        if (process.platform === 'win32') {
            const tempFile = path.join(__dirname, `print_${Date.now()}.bin`);
            try {
                fs.writeFileSync(tempFile, binaryData);
                const { exec } = require('child_process');

                // Address should be the printer name or share path, e.g., "Xprinter XP-80C" or "\\localhost\Xprinter"
                // Ensure printer is shared for better compatibility
                const printerName = address || "Printer";
                const cmd = `copy /b "${tempFile}" "${printerName}"`;

                console.log(`[Printer] executing: ${cmd}`);

                exec(cmd, (err) => {
                    if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
                    if (err) {
                        console.error(`[Printer Error] USB: ${err.message}`);
                        res.status(500).json({
                            success: false,
                            error: `USB Printing failed. Hãy chắc chắn đã Share máy in và đặt tên đúng. Lỗi: ${err.message}`
                        });
                    } else {
                        res.json({ success: true });
                    }
                });
            } catch (e) {
                if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
                res.status(500).json({ success: false, error: e.message });
            }
        } else {
            res.status(500).json({ success: false, error: "USB printing via proxy is only supported on Windows." });
        }
    } else {
        res.status(400).json({ success: false, error: `Unsupported printer type: ${type}` });
    }
});

app.get('*', (req, res) => {
    const indexHtml = path.join(distPath, 'index.html');
    if (fs.existsSync(indexHtml)) res.sendFile(indexHtml);
    else res.status(404).send("Frontend not found");
});

app.listen(port, '0.0.0.0', () => {
    console.log(`🚀 Server running on http://0.0.0.0:${port}`);
});
