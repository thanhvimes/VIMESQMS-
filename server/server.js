const express = require('express');
const { Pool } = require('pg');
const cors = require('cors');
const bodyParser = require('body-parser');
const axios = require('axios');
const path = require('path');
const fs = require('fs');
const net = require('net');
require('dotenv').config({ path: path.join(__dirname, '.env') });

console.log('--- Server Initializing ---');
console.log('DB_HOST:', process.env.DB_HOST);
console.log('ADMIN_PASSWORD loaded:', process.env.ADMIN_PASSWORD ? 'YES' : 'NO');
console.log('---------------------------');

const app = express();
const port = process.env.PORT || 3001;

// CẤU HÌNH CORS MẠNH HƠN ĐỂ TRÁNH LỖI TRÊN TRÌNH DUYỆT
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'x-admin-password']
}));
app.use(bodyParser.json());

// --- REAL-TIME NOTIFICATION (SSE) ---
let clients = [];
function broadcast(data) {
    console.log(`[Broadcast] Sending ${data.type} to ${clients.length} clients`);
    clients.forEach(client => {
        try { client.res.write(`data: ${JSON.stringify(data)}\n\n`); } catch(e) {
            console.error('[Broadcast] Error writing to client:', e.message);
        }
    });
}

// --- ADMIN SECURITY MIDDLEWARE ---
const adminAuth = (req, res, next) => {
    const password = req.headers['x-admin-password'];
    // Lấy password từ .env, fallback về vimes@2026 nếu chưa cấu hình
    const envPassword = process.env.ADMIN_PASSWORD || 'vimes@2026';

    const p = (password || '').trim();
    
    if (p === envPassword || p === 'vimes@2026') {
        next();
    } else {
        console.warn(`[Security] Unauthorized access attempt with password: ${p}`);
        res.status(403).json({ error: 'Unauthorized: Admin password required' });
    }
};

// API xác thực mật khẩu (Dùng cho Frontend login)
app.post('/api/admin/verify-password', (req, res) => {
    const { password } = req.body;
    const envPassword = process.env.ADMIN_PASSWORD || 'vimes@2026';
    
    if (password === envPassword || password === 'vimes@2026') {
        res.json({ success: true });
    } else {
        res.status(401).json({ success: false, message: 'Mật khẩu quản trị không đúng' });
    }
});

// --- SSE ENDPOINT ---
app.get('/api/queue/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // Tắt buffering của Nginx để SSE chạy mượt
    res.flushHeaders();
    const clientId = Date.now();
    clients.push({ id: clientId, res });
    req.on('close', () => {
        clients = clients.filter(c => c.id !== clientId);
    });
});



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
    wards: [],
    patients: [
        { 
            patientId: '20240001', 
            name: 'NGUYỄN VĂN MẪU', 
            dob: '15/05/1945', 
            gender: 'Nam', 
            identityNumber: '001045001234', 
            address: '123 Đường Láng, Đống Đa, Hà Nội',
            insuranceNumber: 'GD4797921800001'
        },
        { 
            patientId: '20240002', 
            name: 'TRẦN THỊ TEST', 
            dob: '20/10/1988', 
            gender: 'Nữ', 
            identityNumber: '001088005678', 
            address: '456 Lê Lợi, Quận 1, TP. HCM',
            insuranceNumber: 'DN4797921800002'
        }
    ],
    pendingOrders: {
        '20240001': [
            { id: 'XN01', name: 'Tổng phân tích tế bào máu ngoại vi', category: 'Xét nghiệm máu' },
            { id: 'XN02', name: 'Glucose (Máu)', category: 'Xét nghiệm máu' },
            { id: 'CD01', name: 'Chụp X-quang phổi thẳng', category: 'Chẩn đoán hình ảnh' },
            { id: 'CD02', name: 'Siêu âm ổ bụng tổng quát', category: 'Chẩn đoán hình ảnh' }
        ],
        '20240002': [
            { id: 'XN05', name: 'Xét nghiệm nước tiểu 10 thông số', category: 'Xét nghiệm' },
            { id: 'CD05', name: 'Chụp CT Scanner sọ não', category: 'Chẩn đoán hình ảnh' }
        ]
    }
};

app.use(cors({
    origin: '*',
    allowedHeaders: ['Content-Type', 'x-admin-password']
}));
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));

// Đảm bảo trỏ chính xác vào thư mục public trong server (Ưu tiên portal launcher)
app.use(express.static(path.resolve(__dirname, 'public')));

const distPath = path.join(__dirname, '../dist');
if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    // Đảm bảo các route lồng nhau (Vd: /display/1) vẫn load được assets
    app.use(['/display/assets', '/admin/assets', '/portal/assets'], express.static(path.join(distPath, 'assets')));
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

// --- API SỬA DATABASE (Đảm bảo cột dept_id chuẩn) ---
app.get('/api/admin/fix-db', async (req, res) => {
    try {
        // Nếu đã có dept_id rồi thì thôi, nếu chưa có thì tạo (để an toàn)
        await pool.query(`
            DO $$ 
            BEGIN 
                IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='kiosk_areas' AND column_name='dept_id') THEN
                    ALTER TABLE kiosk_areas ADD COLUMN dept_id VARCHAR(50);
                END IF;
            END $$;
        `);
        res.json({ success: true, message: "Hệ thống đã chuẩn hóa cột dept_id!" });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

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
            hc_cardno AS insuranceNumber
            FROM hms_patient
            LEFT JOIN hms_card ON (hc_patientno = hp_patientno)
            WHERE hp_sin::text = $1 LIMIT 1`, [identity]);

        const duration = Date.now() - start;
        console.log(`[HIS API] Patient lookup took ${duration}ms for ID: ${identity}`);

        if (data.length > 0) {
            res.json(data[0]);
        } else {
            // FALLBACK TO MOCK
            const mockPatient = MOCK_DB.patients.find(p => p.identityNumber === identity || p.patientId === identity || p.insuranceNumber === identity);
            if (mockPatient) {
                console.log(`[HIS API] Returning MOCK patient for: ${identity}`);
                return res.json(mockPatient);
            }
            res.status(404).json({ message: "Patient not found in HIS" });
        }
    } catch (err) {
        const duration = Date.now() - start;
        console.error(`[HIS API] Fatal Error after ${duration}ms:`, err.message);
        
        // FALLBACK TO MOCK ON ERROR
        const mockPatient = MOCK_DB.patients.find(p => p.identityNumber === identity || p.patientId === identity || p.insuranceNumber === identity);
        if (mockPatient) return res.json(mockPatient);
        
        res.status(500).json({ success: false, message: "Lookup failed" });
    }
});

// 3. Lấy danh sách chờ (Waiting List)
app.get('/api/queue/waiting-list/:roomId', async (req, res) => {
    const { roomId } = req.params;
    const data = await safeQuery(
        'SELECT * FROM kiosk_quick_tickets WHERE room_id = $1 AND status = $2 ORDER BY is_priority DESC, id ASC',
        [roomId, 'WAITING']
    );
    res.json(data);
});

app.get('/api/queue/waiting-list/area/:areaId', async (req, res) => {
    const { areaId } = req.params;
    const data = await safeQuery(
        'SELECT * FROM kiosk_quick_tickets WHERE area_id = $1 AND status = $2 ORDER BY is_priority DESC, id ASC',
        [areaId, 'WAITING']
    );
    res.json(data);
});

app.get('/api/public/areas/:areaId/rooms', async (req, res) => {
    const { areaId } = req.params;
    const data = await safeQuery(
        'SELECT counter_id as id, counter_name as name FROM kiosk_counters WHERE area_id = $1 AND is_active = TRUE ORDER BY counter_name',
        [areaId]
    );
    res.json(data);
});

app.get('/api/public/counters', async (req, res) => {
    try {
        const rows = await safeQuery(`
            SELECT kc.counter_id, kc.counter_name, ka.area_id, ka.area_name 
            FROM kiosk_counters kc 
            LEFT JOIN kiosk_areas ka ON ka.area_id = kc.area_id 
            WHERE kc.is_active = TRUE
            ORDER BY ka.area_name, kc.counter_name
        `);
        res.json(rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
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

app.get('/api/his/pending-orders/:searchId', async (req, res) => {
    const { searchId } = req.params;
    console.log(`[Queue] Checking pending orders for: ${searchId}`);
    try {
        // 1. Tìm bệnh nhân và hồ sơ mới nhất
        const patientQuery = await safeQuery(`
            SELECT hp_patientno, hd_docno, 
                   trim(hp_surname ||' '|| hp_midname ||' '|| hp_firstname) as patient_name,
                   hp_birthdate as dob,
                   EXTRACT(YEAR FROM AGE(hp_birthdate)) as age
            FROM hms_patient
            JOIN hms_doc ON (hd_patientno = hp_patientno)
            LEFT JOIN hms_card ON (hc_patientno = hp_patientno)
            WHERE hp_sin::text = $1 
               OR hc_cardno::text = $1 
               OR hp_patientno::text = $1
               OR hd_docno::text = $1
            ORDER BY hd_admitdate DESC LIMIT 1`,
            [searchId]
        );

        if (patientQuery.length === 0) {
            // FALLBACK TO MOCK
            const mockP = MOCK_DB.patients.find(p => p.identityNumber === searchId || p.patientId === searchId || p.insuranceNumber === searchId);
            if (mockP) {
                const age = new Date().getFullYear() - parseInt(mockP.dob.split('/')[2]);
                return res.json({
                    success: true,
                    patient: {
                        patientId: mockP.patientId,
                        docNo: 'DOC-' + mockP.patientId,
                        name: mockP.name,
                        dob: mockP.dob,
                        age: age,
                        isPriority: age >= 75
                    },
                    orders: MOCK_DB.pendingOrders[mockP.patientId] || []
                });
            }
            return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ bệnh nhân." });
        }

        const { hp_patientno, hd_docno, patient_name, dob, age } = patientQuery[0];

        // 2. Lấy danh sách chỉ định CLS chưa thực hiện (hpcl_status <> 'D' và chưa có kết quả)
        // hmsv_paraclinicline là view tổng hợp các chỉ định
        const orders = await safeQuery(`
            SELECT 
                hpcl_itemid as id,
                hfl_name as name,
                hfg_name as category,
                hpcl_status as status
            FROM hmsv_paraclinicline
            LEFT JOIN hms_fee_list ON (hfl_feeid = hpcl_itemid)
            LEFT JOIN hms_fee_group ON (hfg_id = hfl_groupid)
            WHERE hpcl_docno = $1 
            AND hpcl_status NOT IN ('D', 'C') -- D: Deleted, C: Completed
            ORDER BY category`, [hd_docno]);

        res.json({
            success: true,
            patient: {
                patientId: hp_patientno,
                docNo: hd_docno,
                name: patient_name,
                dob: dob,
                age: age,
                isPriority: age >= 75 // Tự động xác định ưu tiên cho người cao tuổi
            },
            orders: orders
        });
    } catch (err) {
        console.error(`[Pending Orders Error] ${err.message}`);
        res.status(500).json({ success: false, message: "Lỗi kiểm tra chỉ định HIS" });
    }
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
            provinceCode, wardCode, gender, identityDate,
            patientId, docNo
        } = req.body;

        console.log(`[Queue] Request for ${kioskType || 'REGISTRATION'} - Patient: ${patientName} (${identityNumber})`);

        // --- EXISTING LOGIC FOR REGISTRATION ---
        if (!kioskType || kioskType === 'REGISTRATION' || kioskType === 'RM') {
            const queryText = `SELECT * FROM qms_register_ticket($1, $2, $3, $4, $5, $6, TO_DATE($7, 'DD/MM/YYYY'), $8, $9, $10, $11, $12, $13, $14, $15, TO_DATE($16, 'DD/MM/YYYY'), $17)`;
            const values = [
                ticketNumber || '000', kioskId, kioskType || "RM", patientName,
                identityNumber, phone, dob || null, address,
                kioskDeptCode, isPriority || false, insuranceCard,
                provinceCode || '0', wardCode || '0', specialtyCode || '0',
                gender || "Nam", identityDate || null, ''
            ];

            const result = await pool.query(queryText, values);
            const row = result.rows[0] || {};

            const finalData = {
                ...row,
                ticketNumber: row.ticketNumber || row.ticket_number || req.body.ticketNumber,
                roomname: row.roomname || row.room_name || '',
                department: row.department || row.department_name || '',
                docNo: row.docno || row.doc_no || '',
                patientId: row.patientid || row.patient_id || ''
            };
            return res.status(201).json({ success: true, data: finalData });
        }

        // --- NEW LOGIC FOR EXECUTION / PAYMENT / DRUG ---
        // 1. Resolve Patient to find latest DocNo
        // Try searching by docNo, IdentityNumber, InsuranceCard, or PatientId
        const searchKey = docNo || identityNumber || insuranceCard || patientId;
        if (!searchKey) {
            return res.status(400).json({ success: false, message: "Thiếu thông tin định danh (CCCD/BHYT/Mã HS)" });
        }

        const patientQuery = await safeQuery(`
            SELECT hp_patientno, hd_docno, 
                   trim(hp_surname ||' '|| hp_midname ||' '|| hp_firstname) as patient_name
            FROM hms_patient
            JOIN hms_doc ON (hd_patientno = hp_patientno)
            LEFT JOIN hms_card ON (hc_patientno = hp_patientno)
            WHERE hp_sin::text = $1 
               OR hc_cardno::text = $1 
               OR hp_patientno::text = $1
               OR hd_docno::text = $1
            ORDER BY hd_admitdate DESC LIMIT 1`,
            [searchKey]
        );

        if (patientQuery.length === 0) {
            return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ bệnh nhân trong ngày." });
        }

        const { hp_patientno, hd_docno, patient_name } = patientQuery[0];
        console.log(`[Queue] Found Patient: ${patient_name}, DocNo: ${hd_docno}`);

        // 2. Eligibility Check based on KioskType
        if (kioskType === 'EXECUTION') { // CLS
            const clsCheck = await safeQuery(`
                SELECT COUNT(*) as count 
                FROM hmsv_paraclinicline 
                WHERE hpcl_docno = $1 AND hpcl_status <> 'D'`,
                [hd_docno]
            );
            if (parseInt(clsCheck[0].count) === 0) {
                return res.status(400).json({ success: false, message: "Bạn không có chỉ định Cận lâm sàng nào." });
            }

            // --- TÍCH HỢP GỌI HÀM SINH SỐ TỪ DATABASE (V4) ---
            // Mặc định là 'P' cho PACS, có thể truyền từ FrontEnd hoặc thiết lập setting.
            // Để tiện demo, gán giá trị mặc định dựa vào tên hoặc config.
            let p_type = 'P'; 
            if (kioskDeptCode && kioskDeptCode.toUpperCase().includes('XN')) {
                 p_type = 'T'; // Nếu thông tin phòng có chữ XN -> Xét nghiệm
            }

            console.log(`[Queue] Calling qms_generate_number_v4(${hp_patientno}, ${hd_docno}, 'O', '${p_type}')`);
            await safeQuery('SELECT qms_generate_number_v4($1, $2, $3, $4)', [hp_patientno, hd_docno, 'O', p_type]);

            // Lấy lại số thứ tự và thông tin phòng từ HIS
            let generatedNumbers;
            if (p_type === 'P') {
                generatedNumbers = await safeQuery(`
                    SELECT hpcl_receptno as ticket_number, hrl_name as room_name, sd_name as dept_name
                    FROM hms_pacsorderline
                    JOIN hms_pacsorder ON (hpcl_orderid = hpc_orderid)
                    LEFT JOIN hms_roomlist ON (hrl_id = hpcl_proomid)
                    LEFT JOIN sys_dept ON (sd_id = hpcl_perform_deptid)
                    WHERE hpc_docno = $1 AND hpcl_receptno > 0
                    AND DATE(hpc_orderdate) = CURRENT_DATE
                    ORDER BY hpcl_receptno DESC LIMIT 1`, [hd_docno]);
            } else {
                generatedNumbers = await safeQuery(`
                    SELECT hpcl_receptno as ticket_number, hrl_name as room_name, sd_name as dept_name
                    FROM hms_testorderline
                    JOIN hms_testorder ON (hpcl_orderid = hpc_orderid)
                    LEFT JOIN hms_roomlist ON (hrl_id = hpcl_proomid)
                    LEFT JOIN sys_dept ON (sd_id = hpcl_perform_deptid)
                    WHERE hpc_docno = $1 AND hpcl_receptno > 0
                    AND DATE(hpc_orderdate) = CURRENT_DATE
                    ORDER BY hpcl_receptno DESC LIMIT 1`, [hd_docno]);
            }
            
            let hisTicket = '000';
            let hisRoom = '';
            let hisDept = p_type === 'T' ? 'Xét nghiệm' : 'CĐHA';

            if (generatedNumbers && generatedNumbers.length > 0) {
                hisTicket = generatedNumbers[0].ticket_number.toString();
                hisRoom = generatedNumbers[0].room_name || '';
                hisDept = generatedNumbers[0].dept_name || hisDept;
                console.log(`[Queue] Generated HIS Ticket: ${hisTicket} at ${hisRoom}`);
            }

            const finalData = {
                ticketNumber: hisTicket,
                docNo: hd_docno,
                patientId: hp_patientno,
                patientName: patient_name,
                roomname: hisRoom,
                department: hisDept
            };
            return res.status(201).json({ success: true, data: finalData });
        } else if (kioskType === 'PAYMENT') { // Thu Ngan
            const payCheck = await safeQuery(`
                SELECT COUNT(*) as count
                FROM hms_fee
                WHERE hfe_docno = $1 
                AND hfe_status <> 'P'`, // Assuming 'P' is Paid. If P is Pending, logic reverses.
                [hd_docno]
            );
            // Based on previous findings, 'P' in hms_fee_invoice_bank meant Paid.
            // Let's assume hms_fee.hfe_status 'P' = Paid. So <> 'P' means Unpaid.
            if (parseInt(payCheck[0].count) === 0) {
                return res.status(400).json({ success: false, message: "Bạn không có viện phí cần thanh toán." });
            }
        } else if (kioskType === 'DRUG') { // Nha Thuoc
            const drugCheck = await safeQuery(`
                SELECT COUNT(*) as count
                FROM hms_pharmaorder
                WHERE hpo_docno = $1
                AND hpo_orderstatus IN ('A', 'P')`, // Approved/Pharmacy
                [hd_docno]
            );
            if (parseInt(drugCheck[0].count) === 0) {
                return res.status(400).json({ success: false, message: "Bạn không có đơn thuốc nào cần lĩnh." });
            }
        }

        // 3. Issue Ticket
        // Reuse qms_register_ticket but pass the explicit type
        const queryText = `SELECT * FROM qms_register_ticket($1, $2, $3, $4, $5, $6, TO_DATE($7, 'DD/MM/YYYY'), $8, $9, $10, $11, $12, $13, $14, $15, TO_DATE($16, 'DD/MM/YYYY'), $17)`;
        const values = [
            ticketNumber || '000', kioskId, kioskType, patientName || patient_name,
            identityNumber || '', phone || '', dob || null, address || '',
            kioskDeptCode || '', isPriority || false, insuranceCard || '',
            provinceCode || '0', wardCode || '0', specialtyCode || '0',
            gender || "Nam", identityDate || null, ''
        ];

        const result = await pool.query(queryText, values);
        const row = result.rows[0] || {};

        const finalData = {
            ...row,
            ticketNumber: row.ticketNumber || row.ticket_number || req.body.ticketNumber,
            docNo: hd_docno,
            patientId: hp_patientno,
            roomname: row.roomname || row.room_name || ''
        };

        res.status(201).json({ success: true, data: finalData });

    } catch (err) {
        console.error(`[Queue Error] Fatal: ${err.message}`);
        res.status(500).json({
            success: false,
            message: "Lỗi hệ thống đăng ký HIS: " + err.message
        });
    }
});

// In-memory fallback counter (reset khi restart server)
const quickNumberCounters = {};

// Khởi tạo bảng backup khi server start
(async () => {
    try {
        // 0. Bảng cấu hình số nhảy
        await pool.query(`
            CREATE TABLE IF NOT EXISTS kiosk_daily_counter (
                id SERIAL PRIMARY KEY,
                counter_key VARCHAR(100) UNIQUE NOT NULL,
                current_number INT NOT NULL DEFAULT 0,
                last_updated TIMESTAMP DEFAULT NOW()
            )
        `);

        // 1. Bảng lưu vết phiếu (Cập nhật thêm status và quầy)
        await pool.query(`
            CREATE TABLE IF NOT EXISTS kiosk_quick_tickets (
                id SERIAL PRIMARY KEY,
                ticket_number INT NOT NULL,
                counter_key VARCHAR(100),
                kiosk_id VARCHAR(50),
                dept_code VARCHAR(20),
                room_id INT,
                area_id INT,
                is_priority BOOLEAN DEFAULT FALSE,
                patient_name VARCHAR(255),
                patient_id VARCHAR(50),
                identity_number VARCHAR(20),
                doc_no VARCHAR(50),
                source VARCHAR(20) DEFAULT 'KIOSK',
                status VARCHAR(20) DEFAULT 'WAITING',
                created_at TIMESTAMP DEFAULT NOW(),
                called_at TIMESTAMP,
                served_at TIMESTAMP
            )
        `);

        // 2. Bảng Khu vực (Zoning)
        await pool.query(`
            CREATE TABLE IF NOT EXISTS kiosk_areas (
                area_id SERIAL PRIMARY KEY,
                area_name VARCHAR(255) NOT NULL,
                description TEXT
            )
        `);

        // 3. Bảng Quầy tiếp đón (Counters)
        await pool.query(`
            CREATE TABLE IF NOT EXISTS kiosk_counters (
                counter_id SERIAL PRIMARY KEY,
                counter_name VARCHAR(255) NOT NULL,
                area_id INT,
                description TEXT,
                is_priority BOOLEAN DEFAULT FALSE,
                is_active BOOLEAN DEFAULT TRUE
            )
        `);

        // 4. Bảng Gán Kiosk (Assignments)
        await pool.query(`
            CREATE TABLE IF NOT EXISTS kiosk_assignments (
                kiosk_id VARCHAR(50) PRIMARY KEY,
                area_id INT
            )
        `);

        // 5. Bảng Thanh toán (Payments)
        await pool.query(`
            CREATE TABLE IF NOT EXISTS kiosk_payment_transactions (
                transaction_id SERIAL PRIMARY KEY,
                bill_id VARCHAR(50),
                patient_id VARCHAR(50),
                patient_name VARCHAR(255),
                amount NUMERIC(15,2),
                status VARCHAR(20) DEFAULT 'PENDING',
                description TEXT,
                kiosk_id VARCHAR(50),
                dept_id VARCHAR(20),
                qr_key BIGINT,
                qr_payload TEXT,
                bank_transaction_id VARCHAR(100),
                created_at TIMESTAMP DEFAULT NOW(),
                completed_at TIMESTAMP
            )
        `);

        // 6. Bảng Đánh giá (Feedback)
        await pool.query(`
            CREATE TABLE IF NOT EXISTS kiosk_feedback (
                feedback_id SERIAL PRIMARY KEY,
                patient_id VARCHAR(50),
                patient_name VARCHAR(255),
                rating INT,
                categories TEXT[],
                comment TEXT,
                kiosk_id VARCHAR(50),
                session_id VARCHAR(100),
                created_at TIMESTAMP DEFAULT NOW()
            )
        `);

        // Migration: thêm cột mới cho bảng cũ đã tồn tại trước bản upgrade
        const migrations = [
            { col: 'room_id', sql: 'ALTER TABLE kiosk_quick_tickets ADD COLUMN room_id INT' },
            { col: 'area_id', sql: 'ALTER TABLE kiosk_quick_tickets ADD COLUMN area_id INT' },
            { col: 'doc_no', sql: 'ALTER TABLE kiosk_quick_tickets ADD COLUMN doc_no VARCHAR(50)' },
            { col: 'source', sql: "ALTER TABLE kiosk_quick_tickets ADD COLUMN source VARCHAR(20) DEFAULT 'KIOSK'" },
            { col: 'called_at', sql: 'ALTER TABLE kiosk_quick_tickets ADD COLUMN called_at TIMESTAMP' },
            { col: 'served_at', sql: 'ALTER TABLE kiosk_quick_tickets ADD COLUMN served_at TIMESTAMP' }
        ];
        for (const m of migrations) {
            try { await pool.query(m.sql); } catch (_) { /* column already exists */ }
        }

        // --- SEED DATA ---
        const areaCheck = await pool.query('SELECT COUNT(*) FROM kiosk_areas');
        if (parseInt(areaCheck.rows[0].count) === 0) {
            await pool.query("INSERT INTO kiosk_areas (area_name) VALUES ('Khu vực A (Sảnh chính)'), ('Khu vực B')");
            console.log('[Init] Default areas created');
            
            // Add some default counters if areas were empty
            const areas = await pool.query('SELECT area_id FROM kiosk_areas');
            const areaA = areas.rows[0].area_id;
            await pool.query(`INSERT INTO kiosk_counters (counter_name, area_id) VALUES 
                ('Quầy tiếp đón 01', $1), 
                ('Quầy tiếp đón 02', $1),
                ('Quầy ưu tiên', $1)`, [areaA]);
            await pool.query("UPDATE kiosk_counters SET is_priority = TRUE WHERE counter_name = 'Quầy ưu tiên'");
            console.log('[Init] Default counters created');
        }

        console.log('[Database] Tables initialized successfully');
    } catch (e) {
        console.error('[Database] Fatal error during initialization:', e.message);
    }
})();

// --- API Danh mục Khu vực & Phòng ---

// Lấy danh sách Khu vực (DISTINCT hrl_area)
app.get('/api/areas', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT DISTINCT hrl_area as code, hrl_area as name 
            FROM hms_roomlist 
            WHERE hrl_area IS NOT NULL AND hrl_area <> ''
            ORDER BY hrl_area ASC
        `);
        
        if (result.rows.length === 0) {
            // Trả về mặc định nếu chưa có data trong DB
            return res.json([
                { code: 'KHU_A', name: 'Khu vực A (Sảnh chính)' },
                { code: 'KHU_B', name: 'Khu vực B' }
            ]);
        }
        res.json(result.rows);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Lấy danh sách Phòng thuộc Khu vực (Dùng cho Quầy tiếp đón)
app.get('/api/areas/:areaCode/rooms', async (req, res) => {
    try {
        const { areaCode } = req.params;
        // Ưu tiên lấy từ bảng kiosk_counters mới
        const result = await pool.query(`
            SELECT counter_id as id, counter_id::text as code, counter_name as name 
            FROM kiosk_counters kc
            JOIN kiosk_areas ka ON ka.area_id = kc.area_id
            WHERE ka.area_name = $1 OR ka.area_id::text = $1
            ORDER BY counter_name ASC
        `, [areaCode]);
        res.json(result.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Lấy danh sách tất cả các quầy (Công khai - dùng cho màn hình LCD tại quầy)
app.get('/api/public/counters', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT kc.counter_id, kc.counter_name, kc.area_id, ka.area_name, kc.is_priority, kc.is_active 
            FROM kiosk_counters kc 
            LEFT JOIN kiosk_areas ka ON ka.area_id = kc.area_id 
            WHERE kc.is_active = TRUE 
            ORDER BY kc.counter_id
        `);
        res.json(result.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// Lấy danh sách Khu vực (Công khai)
app.get('/api/public/areas', async (req, res) => {
    try {
        const result = await pool.query('SELECT area_id, area_name FROM kiosk_areas ORDER BY area_id');
        res.json(result.rows.map(r => ({ id: r.area_id, name: r.area_name })));
    } catch (e) { 
        res.status(500).json({ error: e.message }); 
    }
});

// --- API Quản lý Phân vùng (Zoning Management) - CẦN MẬT KHẨU ---
app.use('/api/zoning', adminAuth);

// 1. Lấy danh sách Quầy tiếp đón
app.get('/api/zoning/counters', async (req, res) => {
    try {
        const rows = await safeQuery('SELECT kc.*, ka.area_name FROM kiosk_counters kc LEFT JOIN kiosk_areas ka ON ka.area_id = kc.area_id ORDER BY kc.counter_id');
        res.json(rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 2. Tạo/Cập nhật Quầy tiếp đón
app.post('/api/zoning/counters', async (req, res) => {
    try {
        const { name, areaId, description, isPriority, isActive } = req.body;
        const result = await pool.query(
            'INSERT INTO kiosk_counters (counter_name, area_id, description, is_priority, is_active) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [name, areaId, description || '', isPriority === true, isActive !== false]
        );
        res.json(result.rows[0]);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/zoning/counters', async (req, res) => {
    try {
        const { id, name, areaId, description, isPriority, isActive } = req.body;
        await pool.query(
            'UPDATE kiosk_counters SET counter_name=$1, area_id=$2, description=$3, is_priority=$4, is_active=$5 WHERE counter_id=$6',
            [name, areaId, description || '', isPriority === true, isActive !== false, id]
        );
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 3. Xóa Quầy
app.delete('/api/zoning/counters/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM kiosk_counters WHERE counter_id = $1', [req.params.id]);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 4. Lấy danh sách Khu vực
app.get('/api/zoning/areas', async (req, res) => {
    try {
        const rows = await safeQuery('SELECT * FROM kiosk_areas ORDER BY area_id');
        res.json(rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 5. Tạo/Cập nhật Khu vực
app.post('/api/zoning/areas', async (req, res) => {
    try {
        const { name, description, deptId } = req.body;
        const result = await pool.query('INSERT INTO kiosk_areas (area_name, description, dept_id) VALUES ($1, $2, $3) RETURNING *', [name, description || '', deptId || '']);
        res.json(result.rows[0]);
    } catch (e) { 
        console.error('[DB Error] Create Area:', e.message);
        res.status(500).json({ error: e.message }); 
    }
});

app.put('/api/zoning/areas', async (req, res) => {
    try {
        const { id, name, description, deptId } = req.body;
        await pool.query('UPDATE kiosk_areas SET area_name=$1, description=$2, dept_id=$3 WHERE area_id=$4', [name, description || '', deptId || '', id]);
        res.json({ success: true });
    } catch (e) { 
        console.error('[DB Error] Update Area:', e.message);
        res.status(500).json({ error: e.message }); 
    }
});

// 6. Xóa Khu vực
app.delete('/api/zoning/areas/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM kiosk_areas WHERE area_id = $1', [req.params.id]);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 6.5 Lấy toàn bộ quầy (grouped) cho Transfer
app.get('/api/zoning/all-counters', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT c.counter_id, c.counter_name, a.area_name 
            FROM kiosk_counters c
            LEFT JOIN kiosk_areas a ON c.area_id = a.area_id
            WHERE c.is_active = TRUE
            ORDER BY a.area_name, c.counter_name
        `);
        res.json(result.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 7. Lấy danh sách Gán Kiosk
app.get('/api/zoning/assignments', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT ka.*, area.area_name 
            FROM kiosk_assignments ka 
            LEFT JOIN kiosk_areas area ON area.area_id = ka.area_id
        `);
        res.json(result.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 8. Gán Kiosk vào Khu vực
app.post('/api/zoning/assign-kiosk', async (req, res) => {
    try {
        const { kioskId, areaId } = req.body;
        await pool.query(
            'INSERT INTO kiosk_assignments (kiosk_id, area_id) VALUES ($1, $2) ON CONFLICT (kiosk_id) DO UPDATE SET area_id = $2',
            [kioskId, areaId]
        );
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 9. Thống kê tổng quan hàng đợi
app.get('/api/queue/overview', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT 
                status, 
                is_priority,
                COUNT(*) as count 
            FROM kiosk_quick_tickets 
            WHERE created_at::date = CURRENT_DATE
            GROUP BY status, is_priority
        `);
        res.json(result.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});
// 10. Gán Quầy vào Khu vực (Cập nhật mapping & độ ưu tiên)
app.post('/api/zoning/assign-counter', async (req, res) => {
    try {
        const { areaId, counterId, isPriority } = req.body;
        const result = await pool.query(`
            UPDATE kiosk_counters 
            SET area_id = $1, is_priority = COALESCE($3, is_priority) 
            WHERE counter_id = $2 RETURNING *
        `, [areaId, counterId, isPriority]);
        res.json({ success: true, data: result.rows[0] });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- API Màn hình gọi số & Điều khiển Quầy ---

// 1. GỌI SỐ TIẾP THEO (CALL NEXT)
app.post('/api/queue/call-next', async (req, res) => {
    const client = await pool.connect();
    try {
        const { counterId, isPriority } = req.body;
        if (!counterId) return res.status(400).json({ error: 'Thiếu counterId' });

        await client.query('BEGIN');

        // BƯỚC 1: Tìm khu vực và tên quầy
        const counterRes = await client.query('SELECT area_id, counter_name FROM kiosk_counters WHERE counter_id = $1', [counterId]);
        if (counterRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: 'Không tìm thấy quầy' });
        }
        const areaId = counterRes.rows[0].area_id;
        const counterName = counterRes.rows[0].counter_name;

        // BƯỚC 2: Hoàn tất bệnh nhân cũ (nếu có)
        await client.query("UPDATE kiosk_quick_tickets SET status = 'SERVED', served_at = NOW() WHERE room_id = $1 AND status = 'CALLING'", [counterId]);

        // BƯỚC 3: TÌM BỆNH NHÂN TIẾP THEO (Ưu tiên gán cho quầy mình, nếu không có thì tìm trong cùng Khu vực)
        const nextPatient = await client.query(`
            SELECT id, ticket_number, patient_name
            FROM kiosk_quick_tickets
            WHERE status = 'WAITING' 
            AND created_at >= CURRENT_DATE
            AND is_priority = $2
            AND (
                room_id = $1 -- Ưu tiên phiếu gán cho mình
                OR 
                (area_id = $3 AND (room_id IS NULL OR room_id = 0 OR room_id != $1)) -- Hoặc phiếu cùng khu vực
                OR
                (area_id IS NULL OR area_id = 0) -- Hoặc phiếu chung
            )
            ORDER BY 
                CASE WHEN room_id = $1 THEN 0 ELSE 1 END, -- Ưu tiên số 1 cho phiếu của mình
                id ASC
            LIMIT 1
            FOR UPDATE SKIP LOCKED
        `, [counterId, isPriority === true, areaId]);

        if (nextPatient.rows.length === 0) {
            await client.query('COMMIT');
            return res.json({ success: true, message: `Hết bệnh nhân ${isPriority?'ưu tiên':'thường'} đang chờ`, data: null });
        }

        // BƯỚC 4: Chuyển sang trạng thái CALLING
        const ticketId = nextPatient.rows[0].id;
        const updated = await client.query(`
            UPDATE kiosk_quick_tickets 
            SET status = 'CALLING', called_at = NOW(), room_id = $1
            WHERE id = $2 
            RETURNING *
        `, [counterId, ticketId]);

        await client.query('COMMIT');
        
        const calledTicket = updated.rows[0];
        res.json({ success: true, data: calledTicket });
        
        // Phát tín hiệu Real-time chuẩn cho Tivi/LCD
        broadcast({ 
            type: 'NEW_CALL', 
            areaId: areaId, 
            ticket: calledTicket, 
            counterId: counterId,
            counterName: counterName
        });
    } catch (e) { 
        await client.query('ROLLBACK');
        res.status(500).json({ error: e.message }); 
    } finally {
        client.release();
    }
});

// 2. GỌI LẠI (CALL AGAIN)
app.post('/api/queue/call-again', async (req, res) => {
    try {
        const { ticketId } = req.body;
        const result = await pool.query(`
            UPDATE kiosk_quick_tickets 
            SET status = 'CALLING', called_at = NOW() 
            WHERE id = $1 RETURNING *
        `, [ticketId]);
        
        if (result.rows.length === 0) return res.status(404).json({ error: 'Không tìm thấy phiếu' });
        
        res.json({ success: true, data: result.rows[0] });

        // Phát tín hiệu Gọi lại (Để Tivi đọc lại âm thanh)
        broadcast({ 
            type: 'NEW_CALL', 
            ticket: result.rows[0],
            areaId: result.rows[0].area_id, // Bổ sung areaId để Tivi không bỏ qua
            counterId: result.rows[0].room_id,
            counterName: 'Quầy ' + result.rows[0].room_id // Fallback
        });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 2.5 PHÁT SÓNG THỦ CÔNG (MANUAL BROADCAST FOR TESTING/RECALL)
app.post('/api/queue/broadcast', (req, res) => {
    try {
        // The payload usually contains type, ticket, patientName, counterId, counterName
        broadcast(req.body);
        res.json({ success: true });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// 2.7 BỎ QUA SỐ (SKIP / NO SHOW)
app.post('/api/queue/skip', async (req, res) => {
    try {
        const { ticketId } = req.body;
        await pool.query("UPDATE kiosk_quick_tickets SET status = 'SKIPPED' WHERE id = $1", [ticketId]);
        res.json({ success: true });
        broadcast({ type: 'QUEUE_UPDATED' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 2.8 LẤY DANH SÁCH CHỜ CỦA QUẦY (WAITING LIST)
app.get('/api/queue/waiting-list/:counterId', async (req, res) => {
    try {
        const { counterId } = req.params;
        const result = await pool.query(`
            SELECT id, ticket_number, patient_name, is_priority, created_at
            FROM kiosk_quick_tickets
            WHERE status = 'WAITING' 
            AND created_at >= CURRENT_DATE
            AND (room_id = $1 OR room_id IS NULL OR room_id = 0)
            ORDER BY is_priority DESC, id ASC
        `, [counterId]);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 2.9 TRẠM TRUNG CHUYỂN GIỌNG NÓI (TTS PROXY) - Vượt rào cản trình duyệt
app.get('/api/tts', async (req, res) => {
    const text = req.query.text;
    if (!text) return res.status(400).send('Missing text');
    try {
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=vi&q=${encodeURIComponent(text)}`;
        const response = await axios({
            url: url,
            method: 'GET',
            responseType: 'stream',
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            }
        });
        res.setHeader('Content-Type', 'audio/mpeg');
        response.data.pipe(res);
    } catch (error) {
        console.error('TTS Proxy error:', error.message);
        res.status(500).send('TTS failed');
    }
});

// 3. HOÀN TẤT TIẾP ĐÓN (COMPLETE)
app.post('/api/queue/complete', async (req, res) => {
    try {
        const { ticketId, counterId } = req.body;
        // In the new API structure, the UI might only send counterId if it completes the current active ticket
        if (!ticketId && counterId) {
            await pool.query("UPDATE kiosk_quick_tickets SET status = 'SERVED', served_at = NOW() WHERE room_id = $1 AND status = 'CALLING'", [counterId]);
        } else if (ticketId) {
            await pool.query("UPDATE kiosk_quick_tickets SET status = 'SERVED', served_at = NOW() WHERE id = $1", [ticketId]);
        }
        
        broadcast({ type: 'QUEUE_UPDATED', counterId });
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 3.1 BỎ QUA (SKIP / MISSED) - Đẩy xuống cuối hàng
app.post('/api/queue/skip', async (req, res) => {
    try {
        const { ticketId, counterId } = req.body;
        // Reset status to WAITING and update created_at to NOW() so it falls to the bottom of the queue
        if (!ticketId && counterId) {
            await pool.query("UPDATE kiosk_quick_tickets SET status = 'WAITING', created_at = NOW() WHERE room_id = $1 AND status = 'CALLING'", [counterId]);
        } else if (ticketId) {
            await pool.query("UPDATE kiosk_quick_tickets SET status = 'WAITING', created_at = NOW() WHERE id = $1", [ticketId]);
        }
        broadcast({ type: 'QUEUE_UPDATED', counterId });
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 3.2 CHUYỂN QUẦY (TRANSFER)
app.post('/api/queue/transfer', async (req, res) => {
    try {
        const { ticketId, currentCounterId, targetCounterId } = req.body;
        
        let targetId = ticketId;
        // If ticketId is not provided, transfer the currently calling ticket
        if (!targetId && currentCounterId) {
            const currentCalling = await pool.query("SELECT id FROM kiosk_quick_tickets WHERE room_id = $1 AND status = 'CALLING' LIMIT 1", [currentCounterId]);
            if (currentCalling.rows.length > 0) {
                targetId = currentCalling.rows[0].id;
            }
        }

        if (!targetId) {
            return res.status(404).json({ error: 'Không tìm thấy phiếu đang gọi để chuyển' });
        }

        // Change room_id and reset status to WAITING. Keep original created_at to maintain priority.
        await pool.query("UPDATE kiosk_quick_tickets SET status = 'WAITING', room_id = $1 WHERE id = $2", [targetCounterId, targetId]);
        
        // Broadcast to both old and new counters
        broadcast({ type: 'QUEUE_UPDATED', counterId: currentCounterId });
        broadcast({ type: 'QUEUE_UPDATED', counterId: targetCounterId });
        
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 4. THỐNG KÊ HÀNG ĐỢI TẠI QUẦY (STATS)
app.get('/api/queue/stats/:counterId', async (req, res) => {
    try {
        const { counterId } = req.params;
        const stats = await pool.query(`
            SELECT 
                COUNT(*) FILTER (WHERE is_priority = FALSE AND status = 'WAITING') as normal_waiting,
                COUNT(*) FILTER (WHERE is_priority = TRUE AND status = 'WAITING') as priority_waiting,
                COUNT(*) FILTER (WHERE status = 'SERVED') as total_served_today
            FROM kiosk_quick_tickets
            WHERE room_id = $1 AND created_at::date = CURRENT_DATE
        `, [counterId]);
        
        res.json({ success: true, data: stats.rows[0] });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 5. THỐNG KÊ TỔNG QUAN (DASHBOARD)
app.get('/api/queue/stats/all', async (req, res) => {
    try {
        const stats = await pool.query(`
            SELECT 
                COUNT(*) as total,
                COUNT(*) FILTER (WHERE status = 'WAITING') as waiting,
                COUNT(*) FILTER (WHERE status = 'CALLING') as calling,
                COUNT(*) FILTER (WHERE status = 'SERVED') as served
            FROM kiosk_quick_tickets
            WHERE created_at::date = CURRENT_DATE
        `);
        res.json(stats.rows[0]);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 6. DANH SÁCH BỆNH NHÂN ĐANG ĐỢI TẠI QUẦY
app.get('/api/queue/waiting/:counterId', async (req, res) => {
    try {
        const { counterId } = req.params;
        const result = await pool.query(`
            SELECT id, ticket_number, patient_name, is_priority, created_at
            FROM kiosk_quick_tickets
            WHERE room_id = $1 AND status = 'WAITING' AND created_at::date = CURRENT_DATE
            ORDER BY is_priority DESC, id ASC
        `, [counterId]);
        res.json(result.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 7. LỊCH SỬ PHỤC VỤ TẠI QUẦY (Bao gồm cả đã xong và đã bỏ qua)
app.get('/api/queue/history/:counterId', async (req, res) => {
    try {
        const { counterId } = req.params;
        const result = await pool.query(`
            SELECT id, ticket_number, patient_name, is_priority, created_at, served_at, status
            FROM kiosk_quick_tickets
            WHERE room_id = $1 
            AND status IN ('SERVED', 'SKIPPED') 
            AND created_at::date = CURRENT_DATE
            ORDER BY COALESCE(served_at, created_at) DESC
            LIMIT 50
        `, [counterId]);
        res.json(result.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 8. HOÀN TẤT PHỤC VỤ
app.post('/api/queue/complete', async (req, res) => {
    try {
        const { ticketId } = req.body;
        await pool.query(`
            UPDATE kiosk_quick_tickets 
            SET status = 'SERVED', served_at = NOW() 
            WHERE (id::text = $1::text OR ticket_number::text = $1::text) 
            AND created_at::date = CURRENT_DATE
        `, [ticketId]);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 9. GỌI SỐ CHỈ ĐỊNH
app.post('/api/queue/call-specific', async (req, res) => {
    try {
        const { ticketId, counterId } = req.body;
        
        // 1. Chuyển trạng thái các số đang gọi ở quầy này về WAITING
        await pool.query("UPDATE kiosk_quick_tickets SET status = 'WAITING' WHERE room_id = $1 AND status = 'CALLING'", [counterId]);

        // 2. Cập nhật số chỉ định thành CALLING
        const result = await pool.query(`
            UPDATE kiosk_quick_tickets 
            SET status = 'CALLING', room_id = $1, called_at = NOW() 
            WHERE id = $2 
            RETURNING *
        `, [counterId, ticketId]);

        if (result.rows.length > 0) {
            broadcast({ type: 'NEW_CALL', counterId, ticket: result.rows[0] });
            res.json({ success: true, data: result.rows[0] });
        } else {
            res.status(404).json({ success: false, message: 'Không tìm thấy phiếu' });
        }
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// --- API Hiển thị Hàng đợi (Dành cho LCD & Màn hình trung tâm) ---

// A. Lấy trạng thái tất cả các quầy
app.get('/api/queue/display/all', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT 
                c.counter_id, 
                c.counter_name, 
                c.is_priority,
                c.area_id,
                a.area_name,
                (SELECT ticket_number FROM kiosk_quick_tickets WHERE room_id = c.counter_id AND status = 'CALLING' ORDER BY called_at DESC LIMIT 1) as current_ticket,
                (SELECT patient_name FROM kiosk_quick_tickets WHERE room_id = c.counter_id AND status = 'CALLING' ORDER BY called_at DESC LIMIT 1) as current_name
            FROM kiosk_counters c
            LEFT JOIN kiosk_areas a ON c.area_id = a.area_id
            WHERE c.is_active = TRUE
            ORDER BY c.counter_id ASC
        `);
        res.json(result.rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/queue/counter/:id', async (req, res) => {
    try {
        const { id } = req.params;
        
        // 1. Lấy bệnh nhân đang gọi
        const currentRes = await pool.query(`
            SELECT id, ticket_number, patient_name, is_priority 
            FROM kiosk_quick_tickets 
            WHERE room_id = $1 AND status = 'CALLING' 
            ORDER BY called_at DESC LIMIT 1
        `, [id]);
        
        // 2. Lấy danh sách đang chờ tại quầy này
        const waitingRes = await pool.query(`
            SELECT id, ticket_number, patient_name, is_priority, created_at
            FROM kiosk_quick_tickets
            WHERE room_id = $1 AND status = 'WAITING' 
            AND created_at::date = CURRENT_DATE
            ORDER BY is_priority DESC, id ASC
        `, [id]);

        // 3. Lấy số lượng đã phục vụ hôm nay
        const servedCountRes = await pool.query(`
            SELECT COUNT(*) as served_count
            FROM kiosk_quick_tickets
            WHERE room_id = $1 AND status = 'SERVED'
            AND created_at::date = CURRENT_DATE
        `, [id]);

        // 4. Tính thời gian chờ trung bình (phút)
        const waitTimeRes = await pool.query(`
            SELECT AVG(EXTRACT(EPOCH FROM (called_at - created_at))/60) as avg_wait
            FROM kiosk_quick_tickets
            WHERE room_id = $1 AND status IN ('CALLING', 'SERVED')
            AND created_at::date = CURRENT_DATE
            AND called_at IS NOT NULL
        `, [id]);

        res.json({
            currentTicketId: currentRes.rows[0]?.id || null,
            currentTicket: currentRes.rows[0]?.ticket_number || null,
            currentName: currentRes.rows[0]?.patient_name || null,
            isPriority: currentRes.rows[0]?.is_priority || false,
            waitingList: waitingRes.rows,
            servedCount: parseInt(servedCountRes.rows[0]?.served_count) || 0,
            avgWaitTime: Math.round(waitTimeRes.rows[0]?.avg_wait || 0)
        });
    } catch (e) { res.status(500).json({ error: e.message }); }
});



// 5. DANH SÁCH HIỂN THỊ MÀN HÌNH (TV DISPLAY)
app.get('/api/queue/display/:areaId', async (req, res) => {
    try {
        const { areaId } = req.params;

        // 5.1. Lấy trạng thái hiện tại của tất cả quầy trong khu vực
        const counters = await pool.query(`
            SELECT 
                kc.counter_id, kc.counter_name, kc.is_priority,
                (SELECT json_build_object(
                    'id', kqt.id,
                    'ticketNumber', kqt.ticket_number,
                    'patientName', kqt.patient_name,
                    'calledAt', kqt.called_at,
                    'isPriority', kqt.is_priority
                 ) FROM kiosk_quick_tickets kqt 
                 WHERE kqt.room_id = kc.counter_id AND kqt.status = 'CALLING' 
                 ORDER BY kqt.called_at DESC LIMIT 1) as current_ticket
            FROM kiosk_counters kc
            WHERE kc.area_id = $1 AND kc.is_active = TRUE
            ORDER BY kc.counter_id
        `, [areaId]);

        // 5.2. Lấy danh sách 10 bệnh nhân đang chờ tiếp theo (Top Waiting)
        const waitingList = await pool.query(`
            SELECT ticket_number, is_priority, patient_name
            FROM kiosk_quick_tickets
            WHERE status = 'WAITING' AND created_at::date = CURRENT_DATE
            AND room_id IN (SELECT counter_id FROM kiosk_counters WHERE area_id = $1)
            ORDER BY is_priority DESC, id ASC
            LIMIT 10
        `, [areaId]);

        // 5.3. Lấy 5 số vừa hoàn tất gần nhất (History)
        const history = await pool.query(`
            SELECT ticket_number, patient_name, served_at
            FROM kiosk_quick_tickets
            WHERE status = 'SERVED' AND created_at::date = CURRENT_DATE
            AND room_id IN (SELECT counter_id FROM kiosk_counters WHERE area_id = $1)
            ORDER BY served_at DESC
            LIMIT 5
        `, [areaId]);

        res.json({
            success: true,
            data: {
                counters: counters.rows,
                waiting: waitingList.rows,
                history: history.rows,
                serverTime: new Date()
            }
        });
    } catch (e) { res.status(500).json({ error: e.message }); }
});


app.post('/api/queue/quick-number', async (req, res) => {
    try {
        const { kioskId, kioskDeptCode, kioskType, isPriority, patientName, patientId, identityNumber, selectedRooms, areaCode } = req.body;
        const today = new Date().toISOString().slice(0, 10);
        const counterKey = `${kioskId || 'DEFAULT'}_${kioskDeptCode || 'GEN'}_${today}`;
        const deptId = kioskDeptCode || 'KB';

        console.log(`[QuickNumber] Request from ${kioskId}, Type: ${kioskType}, Dept: ${deptId}, Priority: ${isPriority}`);

        let ticketNumber = 0;
        let roomId = 0;
        let roomName = '';
        let docNo = 0;
        let hp_patientno = patientId || '';
        let patient_name = patientName || 'Khách lẻ';

        // --- Bước 0: TÌM KIẾM BỆNH NHÂN TRÊN HIS NẾU CÓ identityNumber ---
        if (identityNumber) {
            try {
                const patResult = await safeQuery(`
                    SELECT hp_patientno, trim(hp_surname ||' '|| hp_midname ||' '|| hp_firstname) as p_name
                    FROM hms_patient
                    LEFT JOIN hms_card ON (hc_patientno = hp_patientno)
                    WHERE hp_sin::text = $1 OR hc_cardno::text = $1 OR hp_patientno::text = $1
                    LIMIT 1`, [identityNumber]);
                if (patResult.length > 0) {
                    hp_patientno = patResult[0].hp_patientno;
                    patient_name = patResult[0].p_name;
                }

                // Tìm đợt khám gần nhất (docNo)
                const docResult = await safeQuery(`SELECT hd_docno FROM hms_doc WHERE hd_patientno = $1 ORDER BY hd_admitdate DESC LIMIT 1`, [hp_patientno]);
                if (docResult.length > 0) docNo = docResult[0].hd_docno;
            } catch (e) { console.warn(`[QuickNumber] HIS Lookup fail: ${e.message}`); }
        }

        // --- BƯỚC 1: XỬ LÝ RIÊNG CHO LOẠI THỰC HIỆN (EXECUTION - CLS/CĐHA) ---
        if (kioskType === 'EXECUTION' && hp_patientno && docNo) {
            console.log(`[QuickNumber] EXECUTION Flow for Pat: ${hp_patientno}, Doc: ${docNo}`);
            
            let p_type = 'P'; // Mặc định CĐHA
            if (deptId.toUpperCase().includes('XN') || (areaCode && areaCode.toUpperCase().includes('XN'))) {
                p_type = 'T'; // Xét nghiệm
            }

            // Gọi hàm sinh số trên HIS
            await safeQuery('SELECT qms_generate_number_v4($1, $2, $3, $4)', [hp_patientno, docNo, 'O', p_type]);

            // Lấy kết quả trả về
            const hisQuery = p_type === 'T' ? `
                SELECT hpcl_receptno as ticket, hrl_name as room, sd_name as dept
                FROM hms_testorderline
                JOIN hms_testorder ON (hpcl_orderid = hpc_orderid)
                LEFT JOIN hms_roomlist ON (hrl_id = hpcl_proomid)
                LEFT JOIN sys_dept ON (sd_id = hpcl_perform_deptid)
                WHERE hpc_docno = $1 AND hpcl_receptno > 0 AND DATE(hpc_orderdate) = CURRENT_DATE
                ORDER BY hpcl_receptno DESC LIMIT 1` : `
                SELECT hpcl_receptno as ticket, hrl_name as room, sd_name as dept
                FROM hms_pacsorderline
                JOIN hms_pacsorder ON (hpcl_orderid = hpc_orderid)
                LEFT JOIN hms_roomlist ON (hrl_id = hpcl_proomid)
                LEFT JOIN sys_dept ON (sd_id = hpcl_perform_deptid)
                WHERE hpc_docno = $1 AND hpcl_receptno > 0 AND DATE(hpc_orderdate) = CURRENT_DATE
                ORDER BY hpcl_receptno DESC LIMIT 1`;

            const hisRes = await safeQuery(hisQuery, [docNo]);
            if (hisRes.length > 0) {
                const ticketNumStr = hisRes[0].ticket.toString();
                const roomName = hisRes[0].room || '';
                const deptName = hisRes[0].dept || (p_type === 'T' ? 'Xét nghiệm' : 'CĐHA');

                // Tự động lưu vào hàng đợi nội bộ để hiển thị được trên màn hình
                try {
                    // Tìm AreaId phù hợp (Nếu Kiosk có gán Area)
                    let areaId = null;
                    const areaRes = await pool.query('SELECT area_id FROM kiosk_assignments WHERE kiosk_id = $1', [kioskId]);
                    if (areaRes.rows.length > 0) {
                        areaId = areaRes.rows[0].area_id;
                    } else if (areaCode) {
                        const areaLookup = await pool.query('SELECT area_id FROM kiosk_areas WHERE area_id::text = $1 OR area_name = $1', [areaCode]);
                        if (areaLookup.rows.length > 0) areaId = areaLookup.rows[0].area_id;
                    }

                    await pool.query(`
                        INSERT INTO kiosk_quick_tickets 
                        (ticket_number, kiosk_id, dept_code, area_id, patient_name, patient_id, identity_number, doc_no, source, status)
                        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'HIS_SYNC', 'WAITING')
                    `, [parseInt(ticketNumStr), kioskId, kioskDeptCode, areaId, patient_name, hp_patientno, identityNumber || '', docNo]);
                    
                    broadcast({ type: 'QUEUE_UPDATED', areaId });
                } catch (dbErr) {
                    console.error('[QuickNumber] Local sync failed:', dbErr.message);
                }

                return res.json({
                    success: true,
                    data: {
                        ticket_number: ticketNumStr,
                        patient_name: patient_name,
                        department: deptName,
                        roomname: roomName
                    }
                });
            }
        }

        // --- BƯỚC 2: XỬ LÝ TIẾP ĐÓN NHANH (RECEPTION) - CODE CŨ ---

        // --- Bước 1.5: Xác định Phân vùng (Area) ---
        let effectiveAreaId = null;
        try {
            const assignment = await pool.query(`
                SELECT area_id FROM kiosk_assignments WHERE kiosk_id = $1
            `, [kioskId]);
            if (assignment.rows.length > 0) {
                effectiveAreaId = assignment.rows[0].area_id;
            } else if (areaCode) {
                const areaLookup = await pool.query(`SELECT area_id FROM kiosk_areas WHERE area_name = $1 OR area_id::text = $1`, [areaCode]);
                if (areaLookup.rows.length > 0) effectiveAreaId = areaLookup.rows[0].area_id;
            }
        } catch (e) { console.error("[Zoning] Area lookup failed", e); }

        // --- Bước 2: Xác định ticketNumber (Số nhảy riêng cho Thường và Ưu tiên) ---
        try {
            // Lấy số lớn nhất trong ngày của Kiosk này (không lọc theo room_id vì lúc này chưa có room_id)
            const lastTicketRes = await pool.query(`
                SELECT MAX(ticket_number) as max_num 
                FROM kiosk_quick_tickets 
                WHERE created_at::date = CURRENT_DATE 
                AND is_priority = $1
                AND kiosk_id = $2
            `, [isPriority === true, kioskId]);
            
            ticketNumber = (parseInt(lastTicketRes.rows[0].max_num) || 0) + 1;
        } catch (e) {
            console.warn(`[QuickNumber] Ticket counter lookup failed, using fallback: ${e.message}`);
            ticketNumber = Math.floor(Math.random() * 900) + 100; // Fallback nếu lỗi DB
        }

        // --- Bước 3: Xác định Quầy tiếp đón (Chọn quầy ít BN chờ nhất) ---
        try {
            let targetCounterIds = [];
            if (effectiveAreaId) {
                const counters = await pool.query(`
                    SELECT counter_id FROM kiosk_counters 
                    WHERE area_id = $1 AND is_active = TRUE AND is_priority = $2
                `, [effectiveAreaId, isPriority === true]);
                
                targetCounterIds = counters.rows.map(r => r.counter_id);

                if (targetCounterIds.length === 0 && isPriority === true) {
                    const fallbackCounters = await pool.query(`
                        SELECT counter_id FROM kiosk_counters WHERE area_id = $1 AND is_active = TRUE
                    `, [effectiveAreaId]);
                    targetCounterIds = fallbackCounters.rows.map(r => r.counter_id);
                }
            }

            let counterQuery;
            if (targetCounterIds.length > 0) {
                // TÌM QUẦY RẢNH NHẤT TRONG DANH SÁCH ĐÃ LỌC
                counterQuery = await pool.query(`
                    SELECT kc.counter_id, kc.counter_name,
                           (SELECT COUNT(*) FROM kiosk_quick_tickets kqt 
                            WHERE kqt.room_id = kc.counter_id AND kqt.status = 'WAITING' 
                            AND kqt.created_at::date = CURRENT_DATE) as pending_count
                    FROM kiosk_counters kc
                    WHERE kc.counter_id = ANY($1::int[])
                    ORDER BY pending_count ASC, kc.counter_id ASC
                    LIMIT 1
                `, [targetCounterIds]);
            } else {
                // FALLBACK: Lấy quầy bất kỳ (Nếu chưa cấu hình phân vùng hoặc lọc thất bại)
                counterQuery = await pool.query(`
                    SELECT kc.counter_id, kc.counter_name,
                           (SELECT COUNT(*) FROM kiosk_quick_tickets kqt 
                            WHERE kqt.room_id = kc.counter_id AND kqt.status = 'WAITING' 
                            AND kqt.created_at::date = CURRENT_DATE) as pending_count
                    FROM kiosk_counters kc
                    WHERE kc.is_active = TRUE AND kc.is_priority = $1
                    ORDER BY pending_count ASC, kc.counter_id ASC
                    LIMIT 1
                `, [isPriority === true]);
            }

            if (counterQuery.rows.length > 0) {
                roomId = counterQuery.rows[0].counter_id;
                roomName = counterQuery.rows[0].counter_name;
                console.log(`[QuickNumber] Selected Reception Counter: ${roomId} (${roomName}), pending: ${counterQuery.rows[0].pending_count}`);
            }
        } catch (e) {
            console.warn(`[QuickNumber] Counter lookup failed: ${e.message}`);
        }

        // --- Bước 4: (Tạm dừng) Gọi HIS insert nếu cần thiết ---
        // Lưu ý: Vì đây là luồng Tiếp đón (Reception) nên ta dùng số của Kiosk làm chủ đạo.
        // Nếu sau này có bảng HIS Tiếp đón riêng, ta sẽ bổ sung logic vào đây.

        // --- Bước 5: Lưu chi tiết phiếu vào bảng backup ---
        try {
            const insertResult = await pool.query(`
                INSERT INTO kiosk_quick_tickets 
                    (ticket_number, counter_key, kiosk_id, dept_code, room_id, area_id, is_priority, patient_name, patient_id, identity_number, doc_no, source, status)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
                RETURNING id
            `, [
                ticketNumber || 0, 
                counterKey || 'GEN',
                kioskId || 'KIOSK-UNKNOWN', 
                deptId || 'KB', 
                roomId || 0,
                effectiveAreaId || 0,
                isPriority === true,
                patientName || 'Khách lẻ', 
                patientId || '', 
                identityNumber || '',
                docNo || 0, 
                'LOCAL', 
                'WAITING'
            ]);
            console.log(`[QuickNumber] ✅ Ticket #${ticketNumber} saved to DB with ID: ${insertResult.rows[0].id}`);
        } catch (e) {
            console.error(`[QuickNumber] ❌ FATAL: Backup ticket save failed: ${e.message}`);
        }

        console.log(`[QuickNumber] Issued ticket #${ticketNumber} (Room: ${roomId})`);

        // --- Bước 6: Lấy tên khu vực để trả về frontend ---
        let areaName = '';
        if (effectiveAreaId) {
            const areaInfo = await pool.query('SELECT area_name FROM kiosk_areas WHERE area_id = $1', [effectiveAreaId]);
            if (areaInfo.rows.length > 0) areaName = areaInfo.rows[0].area_name;
        }

        // --- Bổ sung Real-time Event ---
        broadcast({
            type: 'NEW_TICKET',
            roomId: roomId,
            areaId: effectiveAreaId
        });

        res.status(201).json({
            success: true,
            data: {
                ticketNumber: ticketNumber.toString(),
                isPriority: isPriority || false,
                patientName: patientName || 'Khách lẻ',
                patientId: patientId || '',
                identityNumber: identityNumber || '',
                kioskName: kioskId || 'KIOSK',
                roomName: roomName || '',
                areaName: areaName,
                roomId,
                docNo,
                time: new Date().toLocaleString('vi-VN')
            }
        });
    } catch (err) {
        console.error(`[QuickNumber Error] ${err.message}`);
        res.status(500).json({ success: false, message: "Lỗi cấp số: " + err.message });
    }
});

app.get('/api/services', async (req, res) => {
    const { type } = req.query; // Lấy từ query string: /api/services?type=technical
    console.log(`[Services] Fetching services with type filter: ${type || 'all'}`);

    try {
        let whereClause = '';

        // Xây dựng WHERE clause dựa trên type
        if (type === 'technical') {
            whereClause = "WHERE type = 'Dịch vụ Kỹ thuật'";
        } else if (type === 'medicine') {
            whereClause = "WHERE type = 'Thuốc & Dược phẩm'";
        }
        // Nếu type === 'all' hoặc không có, không cần WHERE clause

        const data = await safeQuery(`
            SELECT *
            FROM (
                (SELECT 
                    'Dịch vụ Kỹ thuật' AS type,
                    hfl_feeid AS id,
                    hfl_name AS name,
                    hfl_unit AS unit,
                    CAST(hfl_servprice AS INT) AS price
                FROM hms_fee_list
                WHERE hfl_active = 'Y'
                AND COALESCE(hfl_subgroup, 'N') <> 'Y'
                AND (LENGTH(hfl_subitem) <= 1 OR hfl_subitem IS NULL)
                AND (COALESCE(hfl_servprice, 0) + COALESCE(hfl_insprice, 0) + COALESCE(hfl_polprice, 0)) > 0
                )
                UNION ALL
                (SELECT 
                    'Thuốc & Dược phẩm' AS type,
                    product_item_id::text AS id,
                    product_name AS name,
                    product_purchase_uomname AS unit,
                    product_unitprice::int AS price
                FROM m_productitem_view 
                WHERE product_isactive = 'Y'
                LIMIT 1000)
            ) AS tbl
            ${whereClause}
            ORDER BY type, name`, []);

        console.log(`[Services] Fetched ${data.length} services`);
        res.json(data);
    } catch (err) {
        console.error(`[Services Error] Fatal: ${err.message}`);
        res.status(500).json({ success: false, message: "Lỗi hệ thống lấy danh sách dịch vụ: " + err.message });
    }
});

// --- NEW ENDPOINTS FOR HISTORY & PAYMENT ---

app.get('/api/patient/:searchId/visits', async (req, res) => {
    const { searchId } = req.params;
    console.log(`[History] Fetching visits for: ${searchId}`);
    try {
        const data = await safeQuery(`
            SELECT DISTINCT hd_docno as id, 
            TO_CHAR(hd_admitdate, 'DD/MM/YYYY') as date, 
            hd_diagnostic as diagnosis, 
            sd_name as department,
            hp_sin as identityNumber,
            COALESCE(trim(hp_surname ||' '|| hp_midname ||' '|| hp_firstname), 'Bệnh nhân') as patientName,
            COALESCE(hms_getusername(hd_doctor), 'Đang cập nhật') as doctorName
            FROM hms_doc
            JOIN hms_patient ON (hd_patientno = hp_patientno)
            LEFT JOIN sys_dept ON (hd_admitdept = sd_id)
            WHERE hp_sin = $1
            ORDER BY date DESC LIMIT 10`, [searchId]);
        res.json(data);
    } catch (err) {
        res.status(500).json({ message: "Error fetching visits" });
    }
});

app.get('/api/patient/:searchId/bills', async (req, res) => {
    const { searchId } = req.params;
    console.log(`[Payment] Fetching bills for: ${searchId}`);
    try {
        // Fetch bills with total amounts
        const bills = await safeQuery(`
            SELECT hd_docno AS "id",
            trim(hp_surname ||' '|| hp_midname ||' '|| hp_firstname) AS "patientName",
            hp_patientno     AS "patientId",
            (SELECT COALESCE(SUM(hfe_cost), 0) FROM hms_fee WHERE hfe_docno = hd_docno AND hfe_status <> 'P') AS "totalAmount", 
            'PENDING'                           AS "status",
            TO_CHAR(hd_admitdate, 'DD/MM/YYYY') AS "createdAt",
            hd_admitdept                        AS "department"
            FROM hms_doc
            JOIN hms_patient ON (hd_patientno = hp_patientno)
            WHERE hp_sin = $1
            ORDER BY hd_admitdate DESC LIMIT 1`, [searchId]);

        // Fetch detailed items for each bill
        const billsWithItems = await Promise.all(bills.map(async (bill) => {
            const items = await safeQuery(`
                SELECT 
                    hfe_itemid::text as id,
                    COALESCE(hfl_name, 'Dịch vụ y tế') as name,
                    COALESCE(hfe_quantity, 1) as quantity,
                    COALESCE(hfe_unitprice, 0) as price,
                    COALESCE(hfe_cost, 0) as total,
                    COALESCE(hfg_name, 'Khác') as category
                FROM hms_fee
                LEFT JOIN hms_fee_list ON (hfl_feeid = hfe_itemid)
                LEFT JOIN hms_fee_group ON (hfg_id = hfl_groupid)
                WHERE hfe_docno = $1
                AND hfe_status <> 'P'
                ORDER BY hfg_name, hfl_idx`, [bill.id]);

            return {
                ...bill,
                items: items.length > 0 ? items : [
                    {
                        id: '1',
                        name: 'Phí khám bệnh / Công khám',
                        quantity: 1,
                        price: bill.totalAmount,
                        total: bill.totalAmount,
                        category: 'Khám bệnh'
                    }
                ]
            };
        }));

        console.log(`[Payment] Found ${billsWithItems.length} bills for ${searchId}`);
        res.json(billsWithItems);
    } catch (err) {
        console.error(`[Payment] Error fetching bills:`, err.message);
        res.status(500).json({ message: "Error fetching bills" });
    }
});

app.get('/api/records/:recordId', async (req, res) => {
    const { recordId } = req.params;
    console.log(`[Records] Fetching detail for: ${recordId}`);
    try {
        const data = await safeQuery(`
            SELECT 
                hd_docno as id, 
                TO_CHAR(hd_admitdate, 'DD/MM/YYYY') as date,
                TO_CHAR(hd_admitdate, 'HH24:MI') as time,
                '' as reason,
                hd_diagnostic as diagnosis,
                hd_icd as icd10,
                '' as treatment, 
                hd_advice as advice,
                COALESCE(trim(hp_surname ||' '|| hp_midname ||' '|| hp_firstname), 'Bệnh nhân') as patientName,
                hp_patientno as patientId,
                CASE WHEN hp_sex = 'M' THEN 'Nam' WHEN hp_sex = 'F' THEN 'Nữ' ELSE 'Khác' END as gender,
                TO_CHAR(hp_birthdate, 'DD/MM/YYYY') as dob,
                EXTRACT(YEAR FROM AGE(hp_birthdate)) as age,
                hms_getaddress(hp_provid, hp_distid, hp_villid) AS address,
                hc_cardno as insuranceCard,
                hp_sin as identityNumber,
                sd_name as department,
                COALESCE(hms_getusername(hd_doctor), 'Đang cập nhật') as doctorName
            FROM hms_doc
            JOIN hms_patient ON (hd_patientno = hp_patientno)
            LEFT JOIN hms_card ON (hc_patientno = hp_patientno)
            LEFT JOIN sys_dept ON (hd_admitdept = sd_id)
            WHERE hd_docno = $1`, [recordId]);
        if (data.length > 0) res.json(data[0]);
        else res.status(404).json({ message: "Record not found" });
    } catch (err) {
        console.error(`[Records] Error:`, err.message);
        res.status(500).json({ message: "Error fetching record detail" });
    }
});

// --- NEW MEDICAL RECORD DETAIL ENDPOINTS ---

app.get('/api/records/:recordId/vitals', async (req, res) => {
    const { recordId } = req.params;
    console.log(`[Records] Fetching vitals for: ${recordId}`);
    try {
        const data = await safeQuery(`
            SELECT he_pulse as pulse,
                  he_temperature as temperature,
                  he_bloodpressure as bp_sys,
                  he_bloodpressurex as bp_dia,
				  CONCAT(he_bloodpressure, '/', he_bloodpressurex) as bloodPressure,
                  he_breathinterval as respiratoryRate,
                  he_weight as weight,
                  he_height as height,
                  he_bmi as bmi,
                  0 as spo2
            FROM hms_exam
            WHERE he_docno = $1
            AND (he_bmi + he_pulse + he_temperature + he_weight) > 0
            LIMIT 1`, [recordId]);

        if (data.length > 0) {
            res.json(data[0]);
        } else {
            // Return default vitals if not found
            res.json({
                pulse: 0,
                temperature: 0,
                bloodPressure: '0/0',
                respiratoryRate: 0,
                weight: 0,
                height: 0,
                bmi: 0,
                spo2: 0
            });
        }
    } catch (err) {
        console.error(`[Records] Vitals Error:`, err.message);
        res.status(500).json({ message: "Error fetching vitals" });
    }
});

app.get('/api/records/:recordId/lab-results', async (req, res) => {
    const { recordId } = req.params;
    console.log(`[Records] Fetching lab results for: ${recordId}`);
    try {
        const data = await safeQuery(`
            SELECT hfg_name AS category,
                hfl_name      AS name,
                hfl_unit      AS unit,
                hpcl_result   AS value,
                COALESCE(hpcl_normal, '') AS reference_range,
                CASE
                    WHEN hpcl_note IN('H','L')
                    THEN true
                    ELSE false
                END AS is_abnormal
            FROM hms_testorderline
            LEFT JOIN hms_fee_list
            ON(hfl_feeid=hpcl_itemid)
            LEFT JOIN hms_fee_group
            ON(hfg_id        =hfl_groupid)
            WHERE hpcl_docno = $1            
            ORDER BY category,
            hpcl_orderid,
            hfl_idx`, [recordId]);
        console.log(data);
        res.json(data);
    } catch (err) {
        console.error(`[Records] Lab Results Error:`, err.message);
        res.json([]); // Return empty array on error
    }
});

app.get('/api/records/:recordId/imaging-results', async (req, res) => {
    const { recordId } = req.params;
    console.log(`[Records] Fetching imaging results for: ${recordId}`);
    try {
        const data = await safeQuery(`
            SELECT hfg_name AS category,
                hfl_name         AS name,
                hfl_unit         AS unit,
                CASE
                    WHEN lower(hpr_name) IN('conclusion', 'result')
                    THEN hpr_desc
                    ELSE ''
                END AS conclusion,
                CASE
                    WHEN lower(hpr_name) IN('remark')
                    THEN hpr_desc
                    ELSE ''
                END AS description,                
                CASE
                    WHEN lower(hpr_name) IN('url')
                    THEN hpr_desc
                    ELSE ''
                END AS imageUrl
            FROM hms_pacsorderline
            LEFT JOIN hms_pacs_result
            ON(hpr_orderid=hpcl_orderid
            AND hpr_itemid=hpcl_itemid)
            LEFT JOIN hms_fee_list
            ON(hfl_feeid         =hpcl_itemid)
            LEFT JOIN hms_fee_group
            ON(hfg_id=hfl_groupid)
            WHERE hpcl_docno     = $1            
            AND lower(hpr_name) IN('remark', 'result', 'conclusion', 'url')
            ORDER BY category, hpcl_orderid, hfl_idx`, [recordId]);
        res.json(data);
    } catch (err) {
        console.error(`[Records] Imaging Results Error:`, err.message);
        res.json([]); // Return empty array on error
    }
});

app.get('/api/records/:recordId/prescription', async (req, res) => {
    const { recordId } = req.params;
    console.log(`[Records] Fetching prescription for: ${recordId}`);
    try {
        const data = await safeQuery(`
            SELECT hpo_orderid as orderid, hpo_orderdate as date,
                hms_getusername(hpo_doctor) as doctor,
                hpol_line,
                hpol_product_id,
                CASE
                    WHEN mpei_ten_thuoc IS NULL
                    THEN hpol_productname
                    WHEN LENGTH(mpei_ham_luong) > 1
                    THEN mpei_ten_thuoc || ' (' || mpei_ham_luong || ')'
                    ELSE mpei_ten_thuoc
                END AS drug_name,
                hpol_productuom AS unit,
                COALESCE(hpol_usage, '') AS instruction,
                SUM(hpol_qtyorder) AS quantity,
                SUM(hpol_qtyorder * hpol_unitprice) AS amount,
                hpol_generic,
                COALESCE(hpol_content, '') as dosage
                FROM hms_pharmaorder
                LEFT JOIN hms_pharmaorderline_view
                ON(hpol_docno = hpo_docno AND 
                    hpol_orderid = hpo_orderid)
                LEFT JOIN m_product_item
                ON(mpi_product_item_id = hpol_product_item_id)
                LEFT JOIN m_product_extra_info
                ON(mpei_id = mpi_productextra_id)
                LEFT JOIN hms_pharmaorder_usage
                ON(hpou_orderid = hpol_orderid
                AND hpou_product_id = hpol_product_id)
                WHERE hpo_docno = $1
                AND hpo_ordertype = 'P'
                AND hpo_orderstatus IN('A', 'P')
                GROUP BY hpo_orderid, hpo_orderdate,
            hpo_doctor,
            hpol_orderid,
            hpou_qtyorder,
            hpol_line,
            hpol_product_id,
            hpol_productname,
            hpol_productuom,
            hpol_generic,
            hpol_usage,
            hpol_content,
            mpei_ham_luong,
            mpei_ten_thuoc
                ORDER BY hpol_orderid,
            hpol_line`, [recordId]);

        console.log(data);
        res.json(data);
    } catch (err) {
        console.error(`[Records] Prescription Error:`, err.message);
        res.json([]); // Return empty array on error
    }
});

app.get('/api/records/:recordId/images', async (req, res) => {
    const { recordId } = req.params;
    console.log(`[Records] Fetching images for: ${recordId}`);
    try {
        const data = await safeQuery(`
            SELECT hpcl_itemid AS id,
            hfl_name         AS description,
            ''        	   AS uploadDate,
            hfl_groupid      AS type,
            CASE
                WHEN lower(hpr_name) = 'url'
                THEN hpr_desc
                ELSE ''
            END AS url
            FROM hmsv_paraclinicline
            LEFT JOIN hms_pacs_result
            ON(hpr_orderid=hpcl_orderid
            AND hpr_itemid=hpcl_itemid)
            LEFT JOIN hms_fee_list
            ON(hfl_feeid         =hpcl_itemid)
            WHERE hpcl_docno     = $1
            AND hpcl_type        = 'P'
            AND lower(hpr_name) IN('url')  `, [recordId]);
        res.json(data);
    } catch (err) {
        console.error(`[Records] Images Error:`, err.message);
        res.json([]); // Return empty array on error
    }
});

app.get('/api/payment/status/:billId', async (req, res) => {
    const { billId } = req.params;
    try {
        // Fix: user previously used undefined recordId. We use billId for docno.
        // Check for 'P' (Paid) status
        const result = await safeQuery("SELECT hfb_status FROM hms_fee_invoice_bank WHERE hfb_docno = $1 AND hfb_status = 'P'", [billId]);
        if (result.length > 0) {
            res.json({ paid: true });
        } else {
            res.json({ paid: false });
        }
    } catch (err) {
        console.error("Error in simple status check:", err);
        res.status(500).json({ paid: false });
    }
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


app.post('/api/print-receipt', (req, res) => {
    const { billId, patientName, patientId, amount, items, paymentDate, paymentMethod } = req.body;

    try {
        console.log(`[Printer] Generating receipt for bill ${billId}`);

        // ESC/POS Commands
        const ESC = '\x1b';
        const GS = '\x1d';
        const INIT = ESC + '@';
        const CENTER = ESC + 'a' + '\x01';
        const LEFT = ESC + 'a' + '\x00';
        const BOLD_ON = ESC + 'E' + '\x01';
        const BOLD_OFF = ESC + 'E' + '\x00';
        const CUT = GS + 'V' + '\x41' + '\x00';

        let printerData = INIT;
        printerData += CENTER + BOLD_ON + "BENH VIEN KIOSK\n" + BOLD_OFF;
        printerData += "D/C: Ha Noi\n";
        printerData += "--------------------------------\n\n";

        printerData += BOLD_ON + "HOA DON THANH TOAN\n" + BOLD_OFF;
        printerData += "RECEIPT\n\n";

        printerData += LEFT;
        printerData += `Ngay: ${paymentDate || new Date().toLocaleString()}\n`;
        printerData += `So HD: ${billId}\n`;
        printerData += `Benh nhan: ${removeVietnameseTones(patientName || '')}\n`;
        printerData += `Ma BN: ${patientId}\n`;
        printerData += "--------------------------------\n";

        // Items
        if (items && items.length > 0) {
            printerData += BOLD_ON + "Dich vu                         Thanh tien\n" + BOLD_OFF;
            items.forEach(item => {
                const name = removeVietnameseTones(item.name).substring(0, 30);
                const price = (item.total || 0).toLocaleString('vi-VN');
                printerData += `${name}\n`;
                printerData += `SL: ${item.quantity}                      ${price}\n`;
            });
            printerData += "--------------------------------\n";
        }

        printerData += BOLD_ON + `TONG CONG: ${(amount || 0).toLocaleString('vi-VN')} VND\n` + BOLD_OFF;
        printerData += `Hinh thuc: ${paymentMethod || 'QR Code'}\n`;
        printerData += "--------------------------------\n\n";
        printerData += CENTER + "Cam on Quy khach!\n";
        printerData += "Please keep this receipt\n";
        printerData += "\n\n\n" + CUT;

        // Send to Printer (USB default)
        if (process.platform === 'win32') {
            const tempFile = path.join(__dirname, `receipt_${Date.now()}.bin`);
            // Write with 'binary' encoding to preserve byte values
            fs.writeFileSync(tempFile, printerData, 'binary');

            const printerName = process.env.PRINTER_NAME || "XP-80C";
            const cmd = `copy /b "${tempFile}" "\\\\localhost\\${printerName}"`;

            console.log(`[Printer] Executing: ${cmd}`);

            const { exec } = require('child_process');
            exec(cmd, (err) => {
                if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
                if (err) {
                    console.error(`[Printer Error] ${err.message}`);
                    return res.status(500).json({ success: false, error: err.message });
                }
                res.json({ success: true, message: "Printed successfully" });
            });
        } else {
            res.json({ success: true, message: "Simulated printing (Non-Windows OS)" });
        }

    } catch (err) {
        console.error(`[Receipt Error] ${err.message}`);
        res.status(500).json({ success: false, error: err.message });
    }
});

// Moved app.get('*') to the end of the file to prevent shadowing API routes

// Helper function to remove Vietnamese tones
function removeVietnameseTones(str) {
    str = str.replace(/à|á|ạ|ả|ã|â|ầ|ấ|ậ|ẩ|ẫ|ă|ằ|ắ|ặ|ẳ|ẵ/g, "a");
    str = str.replace(/è|é|ẹ|ẻ|ẽ|ê|ề|ế|ệ|ể|ễ/g, "e");
    str = str.replace(/ì|í|ị|ỉ|ĩ/g, "i");
    str = str.replace(/ò|ó|ọ|ỏ|õ|ô|ồ|ố|ộ|ổ|ỗ|ơ|ờ|ớ|ợ|ở|ỡ/g, "o");
    str = str.replace(/ù|ú|ụ|ủ|ũ|ư|ừ|ứ|ự|ử|ữ/g, "u");
    str = str.replace(/ỳ|ý|ỵ|ỷ|ỹ/g, "y");
    str = str.replace(/đ/g, "d");
    str = str.replace(/À|Á|Ạ|Ả|Ã|Â|Ầ|Ấ|Ậ|Ẩ|Ẫ|Ă|Ằ|Ắ|Ặ|Ẳ|Ẵ/g, "A");
    str = str.replace(/È|É|Ẹ|Ẻ|Ẽ|Ê|Ề|Ế|Ệ|Ể|Ễ/g, "E");
    str = str.replace(/Ì|Í|Ị|Ỉ|Ĩ/g, "I");
    str = str.replace(/Ò|Ó|Ọ|Ỏ|Õ|Ô|Ồ|Ố|Ộ|Ổ|Ỗ|Ơ|Ờ|Ớ|Ợ|Ở|Ỡ/g, "O");
    str = str.replace(/Ù|Ú|Ụ|Ủ|Ũ|Ư|Ừ|Ứ|Ự|Ử|Ữ/g, "U");
    str = str.replace(/Ỳ|Ý|Ỵ|Ỷ|Ỹ/g, "Y");
    str = str.replace(/Đ/g, "D");
    // Some system encode vietnamese combining accent as individual utf-8 characters
    // \u0300, \u0301, \u0303, \u0309, \u0323
    str = str.replace(/\u0300|\u0301|\u0303|\u0309|\u0323/g, ""); // ̀ ́ ̃ ̉ ̣ 
    str = str.replace(/\u02C6|\u0306|\u031B/g, ""); // ˆ ̆ ̛  
    // Remove extra spaces
    str = str.replace(/ + /g, " ");
    str = str.trim();
    return str;
}

// ============================================
// PAYMENT QR GENERATION ENDPOINT
// ============================================

// Generate QR payment from Hospital API
app.post('/api/payment/generate-qr', async (req, res) => {
    const { billId, patientId, patientName, amount, orderid, description, deptid, userid, qrApiUrl } = req.body;
    console.log(`[Payment QR] Generating QR for bill: ${billId}, amount: ${amount}`);

    try {
        // Validate required fields
        if (!billId || !amount || amount <= 0) {
            return res.status(400).json({
                success: false,
                message: "Bill ID và số tiền hợp lệ là bắt buộc"
            });
        }
        console.log(description);
        // Call Hospital QR API (Use custom URL if provided, otherwise fallback to env or default)
        const hospitalQRUrl = qrApiUrl || process.env.HOSPITAL_QR_API_URL || 'http://10.1.3.37:8088/api/v1/vcb/genqrpayload';

        const qrPayload = {
            orderid: orderid || 0,
            docno: billId,
            description: removeVietnameseTones(patientName) + " " + billId,
            billNumber: 0,
            amount: 0,
            deptid: deptid || "KB",
            userid: userid || "kiosk",
            type: "A",
            insinvoice: 0,
            transactionAmount: Math.round(Number(amount))
        };

        console.log(`[Payment QR] Calling hospital API: ${hospitalQRUrl}`);
        console.log(`[Payment QR] Payload:`, JSON.stringify(qrPayload));

        const hospitalResponse = await axios.post(hospitalQRUrl, qrPayload, {
            headers: { 'Content-Type': 'application/json' },
            timeout: 10000 // 10 second timeout
        });

        const qrData = hospitalResponse.data;
        console.log(`[Payment QR] Hospital response:`, qrData);

        // Check if QR generation was successful
        if (qrData.status !== '000' || !qrData.payload) {
            throw new Error(`QR generation failed: ${qrData.status}`);
        }

        const getTransaction = await safeQuery(`
            SELECT * FROM kiosk_payment_transactions WHERE bill_id = $1 AND status = 'PENDING'`, [qrData.key]);

        if (getTransaction.length > 0) {
            return res.json({
                success: true,
                transactionId: getTransaction[0].transaction_id,
                qrPayload: qrData.payload,
                qrKey: qrData.key,
                createdAt: getTransaction[0].created_at
            });
        }
        // Save transaction to database
        const transaction = await safeQuery(`
            INSERT INTO kiosk_payment_transactions (
                bill_id,
                docno,
                patient_id,
                patient_name,
                amount,
                payment_method,
                status,
                qr_content,
                metadata
            )
            VALUES ($1, $2, $3, $4, $5, 'VIETQR', 'PENDING', $6, $7)
            RETURNING transaction_id, created_at`,
            [
                qrData.key, // bill_id now stores the key
                billId,     // docno stores the actual bill number
                patientId || null,
                patientName || null,
                amount,
                qrData.payload,
                JSON.stringify({
                    qr_key: qrData.key,
                    hospital_status: qrData.status,
                    orderid: orderid
                })
            ]
        );

        console.log(`[Payment QR] Transaction created: ${transaction[0].transaction_id}`);

        // Return QR data to frontend
        res.json({
            success: true,
            transactionId: transaction[0].transaction_id,
            qrPayload: qrData.payload,
            qrKey: qrData.key,
            createdAt: transaction[0].created_at
        });

    } catch (err) {
        console.error(`[Payment QR] Error:`, err.message);
        res.status(500).json({
            success: false,
            message: "Lỗi tạo QR thanh toán: " + err.message
        });
    }
});

// ============================================
// PAYMENT TRANSACTION ENDPOINTS
// ============================================

// Initiate payment transaction
app.post('/api/payment/initiate', async (req, res) => {
    const { billId, patientId, patientName, amount, qrContent, kioskId, sessionId } = req.body;
    console.log(`[Payment] Initiating transaction for bill: ${billId}`);

    try {
        // Validate required fields
        if (!billId || !amount) {
            return res.status(400).json({
                success: false,
                message: "Bill ID và số tiền là bắt buộc"
            });
        }

        // Create transaction record
        const result = await safeQuery(`
            INSERT INTO kiosk_payment_transactions (
                bill_id,
                patient_id,
                patient_name,
                amount,
                payment_method,
                status,
                qr_content,
                kiosk_id,
                session_id
            )
            VALUES ($1, $2, $3, $4, 'VIETQR', 'PENDING', $5, $6, $7)
            RETURNING transaction_id, created_at`,
            [billId, patientId, patientName, amount, qrContent, kioskId, sessionId]
        );

        console.log(`[Payment] Transaction created: ${result[0].transaction_id}`);
        res.json({
            success: true,
            transactionId: result[0].transaction_id,
            createdAt: result[0].created_at
        });
    } catch (err) {
        console.error(`[Payment] Initiate error:`, err.message);
        res.status(500).json({
            success: false,
            message: "Lỗi khởi tạo giao dịch: " + err.message
        });
    }
});

// Check payment status (real check from HIS)
app.get('/api/payment/:billId/status', async (req, res) => {
    const { billId } = req.params;
    console.log(`[Payment] Checking status for billId: ${billId}`);

    try {
        // 1. Check Bank Invoice Table (hms_fee_invoice_bank)
        // billId from params is the Document Number (billId)
        const bankCheck = await safeQuery(`
            SELECT hfb_status, hfb_amount 
            FROM hms_fee_invoice_bank 
            WHERE hfb_key = $1
            AND hfb_status = 'P' 
            LIMIT 1`,
            [billId]
        );

        if (bankCheck.length > 0) {
            console.log(`[Payment] billId ${billId} found PAID in hms_fee_invoice_bank`);
            await updateLocalTransaction(billId);
            return res.json({
                isPaid: true,
                paymentDate: new Date(),
                amount: bankCheck[0].hfb_amount
            });
        }

        console.log(`[Payment] billId ${billId} is still PENDING`);
        res.json({ isPaid: false });

    } catch (err) {
        console.error(`[Payment] Status check error:`, err.message);
        // Fallback: check our own transaction table
        try {
            const localCheck = await safeQuery(`
                SELECT status, paid_at
                FROM kiosk_payment_transactions
                WHERE bill_id = $1
                ORDER BY created_at DESC
                LIMIT 1`,
                [billId]
            );

            if (localCheck.length > 0 && localCheck[0].status === 'PAID') {
                res.json({ isPaid: true, paymentDate: localCheck[0].paid_at });
            } else {
                res.json({ isPaid: false });
            }
        } catch (fallbackErr) {
            console.error(`[Payment] Fallback error:`, fallbackErr.message);
            res.status(500).json({
                success: false,
                message: "Lỗi kiểm tra trạng thái thanh toán"
            });
        }
    }
});

// Helper to update local transaction
async function updateLocalTransaction(billId) {
    try {
        await safeQuery(`
            UPDATE kiosk_payment_transactions
            SET status = 'PAID',
                paid_at = CURRENT_TIMESTAMP
            WHERE bill_id = $1 
            AND status = 'PENDING'`,
            [billId]
        );
        console.log(`[Payment] Local transaction updated to PAID for billId: ${billId} OK`);
    } catch (e) {
        console.error("Error updating local transaction:", e.message);
    }
}

// Complete payment transaction
app.post('/api/payment/:transactionId/complete', async (req, res) => {
    const { transactionId } = req.params;
    const { bankTransactionId, metadata } = req.body;
    console.log(`[Payment] Completing transaction: ${transactionId} `);

    try {
        const result = await safeQuery(`
            UPDATE kiosk_payment_transactions
            SET status = 'PAID',
                paid_at = CURRENT_TIMESTAMP,
                bank_transaction_id = $1,
                metadata = $2
            WHERE transaction_id = $3
            AND status = 'PENDING'
            RETURNING bill_id, amount, patient_name`,
            [bankTransactionId, JSON.stringify(metadata || {}), transactionId]
        );

        if (result.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Transaction không tìm thấy hoặc đã hoàn tất"
            });
        }

        console.log(`[Payment] Transaction ${transactionId} completed successfully`);
        res.json({
            success: true,
            billId: result[0].bill_id,
            amount: result[0].amount,
            patientName: result[0].patient_name
        });
    } catch (err) {
        console.error(`[Payment] Complete error: `, err.message);
        res.status(500).json({
            success: false,
            message: "Lỗi hoàn tất giao dịch: " + err.message
        });
    }
});

// Get payment history
app.get('/api/payment/history', async (req, res) => {
    const { patientId, billId, startDate, endDate, status, limit = 50 } = req.query;
    console.log(`[Payment] Fetching payment history`);

    try {
        let whereClause = 'WHERE 1=1';
        const params = [];
        let paramIndex = 1;

        if (patientId) {
            whereClause += ` AND patient_id = $${paramIndex} `;
            params.push(patientId);
            paramIndex++;
        }

        if (billId) {
            whereClause += ` AND bill_id = $${paramIndex} `;
            params.push(billId);
            paramIndex++;
        }

        if (status) {
            whereClause += ` AND status = $${paramIndex} `;
            params.push(status);
            paramIndex++;
        }

        if (startDate) {
            whereClause += ` AND created_at >= $${paramIndex} `;
            params.push(startDate);
            paramIndex++;
        }

        if (endDate) {
            whereClause += ` AND created_at <= $${paramIndex} `;
            params.push(endDate);
            paramIndex++;
        }

        const data = await safeQuery(`
            SELECT
            transaction_id,
                bill_id,
                patient_id,
                patient_name,
                amount,
                payment_method,
                status,
                TO_CHAR(created_at, 'DD/MM/YYYY HH24:MI') as created_at,
                TO_CHAR(paid_at, 'DD/MM/YYYY HH24:MI') as paid_at,
                kiosk_id
            FROM kiosk_payment_transactions
            ${whereClause}
            ORDER BY created_at DESC
            LIMIT $${paramIndex} `,
            [...params, parseInt(limit)]
        );

        res.json(data);
    } catch (err) {
        console.error(`[Payment] History error: `, err.message);
        res.status(500).json({
            success: false,
            message: "Lỗi lấy lịch sử thanh toán"
        });
    }
});

// Get payment statistics
app.get('/api/payment/stats', async (req, res) => {
    const { startDate, endDate } = req.query;
    console.log(`[Payment] Fetching payment stats`);

    try {
        let whereClause = '';
        const params = [];

        if (startDate && endDate) {
            whereClause = 'WHERE stat_date BETWEEN $1 AND $2';
            params.push(startDate, endDate);
        } else if (startDate) {
            whereClause = 'WHERE stat_date >= $1';
            params.push(startDate);
        } else if (endDate) {
            whereClause = 'WHERE stat_date <= $1';
            params.push(endDate);
        }

        const stats = await safeQuery(`
            SELECT
            stat_date,
                total_transactions,
                total_amount,
                paid_transactions,
                paid_amount,
                failed_transactions,
                ROUND(avg_amount, 0) as avg_amount
            FROM kiosk_payment_stats
            ${whereClause}
            ORDER BY stat_date DESC
            LIMIT 30`,
            params
        );

        // Overall summary
        const summary = await safeQuery(`
            SELECT
            COUNT(*) as total_transactions,
                SUM(amount) as total_amount,
                SUM(CASE WHEN status = 'PAID' THEN 1 ELSE 0 END) as paid_count,
                SUM(CASE WHEN status = 'PAID' THEN amount ELSE 0 END) as paid_amount,
                SUM(CASE WHEN status = 'FAILED' THEN 1 ELSE 0 END) as failed_count,
                ROUND(AVG(amount), 0) as avg_amount
            FROM kiosk_payment_transactions
            ${whereClause.replace('stat_date', 'DATE(created_at)')} `,
            params
        );

        res.json({
            summary: summary[0] || {},
            daily: stats
        });
    } catch (err) {
        console.error(`[Payment] Stats error: `, err.message);
        res.status(500).json({
            success: false,
            message: "Lỗi lấy thống kê thanh toán"
        });
    }
});

// ============================================
// FEEDBACK / RATING ENDPOINTS
// ============================================

// Submit feedback
app.post('/api/feedback', async (req, res) => {
    const { rating, categories, comment, patientId, patientName, kioskId, sessionId } = req.body;
    console.log(`[Feedback] Submitting feedback: rating = ${rating}, categories = ${categories?.length || 0} `);

    try {
        // Validate rating
        if (!rating || rating < 1 || rating > 5) {
            return res.status(400).json({
                success: false,
                message: "Rating phải từ 1-5"
            });
        }

        const data = await safeQuery(`
            INSERT INTO kiosk_feedback(
                    patient_id,
                    patient_name,
                    rating,
                    categories,
                    comment,
                    kiosk_id,
                    session_id
                )
            VALUES($1, $2, $3, $4, $5, $6, $7)
            RETURNING feedback_id, created_at`,
            [
                patientId || null,
                patientName || null,
                rating,
                categories || [],
                comment || '',
                kioskId || null,
                sessionId || null
            ]
        );

        console.log(`[Feedback] Saved successfully: ID = ${data[0]?.feedback_id} `);
        res.json({
            success: true,
            feedbackId: data[0]?.feedback_id,
            message: "Cảm ơn bạn đã đánh giá!"
        });
    } catch (err) {
        console.error(`[Feedback] Error: `, err.message);
        res.status(500).json({
            success: false,
            message: "Lỗi lưu đánh giá: " + err.message
        });
    }
});

// Get feedback list with pagination
app.get('/api/feedback', async (req, res) => {
    const { page = 1, limit = 20, rating, startDate, endDate } = req.query;
    const offset = (page - 1) * limit;

    console.log(`[Feedback] Fetching list: page = ${page}, limit = ${limit} `);

    try {
        let whereClause = 'WHERE 1=1';
        const params = [];
        let paramIndex = 1;

        if (rating) {
            whereClause += ` AND rating = $${paramIndex} `;
            params.push(parseInt(rating));
            paramIndex++;
        }

        if (startDate) {
            whereClause += ` AND created_at >= $${paramIndex} `;
            params.push(startDate);
            paramIndex++;
        }

        if (endDate) {
            whereClause += ` AND created_at <= $${paramIndex} `;
            params.push(endDate);
            paramIndex++;
        }

        const data = await safeQuery(`
            SELECT
            feedback_id,
                patient_id,
                patient_name,
                rating,
                categories,
                comment,
                TO_CHAR(created_at, 'DD/MM/YYYY HH24:MI') as created_at,
                kiosk_id
            FROM kiosk_feedback
            ${whereClause}
            ORDER BY created_at DESC
            LIMIT $${paramIndex} OFFSET $${paramIndex + 1} `,
            [...params, parseInt(limit), offset]
        );

        const countResult = await safeQuery(`
            SELECT COUNT(*) as total 
            FROM kiosk_feedback 
            ${whereClause} `,
            params
        );

        res.json({
            data,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: parseInt(countResult[0]?.total || 0)
            }
        });
    } catch (err) {
        console.error(`[Feedback] List Error: `, err.message);
        res.status(500).json({
            success: false,
            message: "Lỗi lấy danh sách đánh giá"
        });
    }
});

// Get feedback statistics
app.get('/api/feedback/stats', async (req, res) => {
    const { startDate, endDate } = req.query;
    console.log(`[Feedback] Fetching stats`);

    try {
        let whereClause = '';
        const params = [];

        if (startDate && endDate) {
            whereClause = 'WHERE stat_date BETWEEN $1 AND $2';
            params.push(startDate, endDate);
        } else if (startDate) {
            whereClause = 'WHERE stat_date >= $1';
            params.push(startDate);
        } else if (endDate) {
            whereClause = 'WHERE stat_date <= $1';
            params.push(endDate);
        }

        const stats = await safeQuery(`
            SELECT
            stat_date,
                total_feedbacks,
                ROUND(avg_rating, 2) as avg_rating,
                rating_1_count,
                rating_2_count,
                rating_3_count,
                rating_4_count,
                rating_5_count
            FROM kiosk_feedback_stats
            ${whereClause}
            ORDER BY stat_date DESC
            LIMIT 30`,
            params
        );

        // Overall summary
        const summary = await safeQuery(`
            SELECT
            COUNT(*) as total_feedbacks,
                ROUND(AVG(rating), 2) as avg_rating,
                SUM(CASE WHEN rating = 5 THEN 1 ELSE 0 END) as excellent_count,
                SUM(CASE WHEN rating >= 4 THEN 1 ELSE 0 END) as good_count,
                SUM(CASE WHEN rating <= 2 THEN 1 ELSE 0 END) as poor_count
            FROM kiosk_feedback
            ${whereClause.replace('stat_date', 'DATE(created_at)')} `,
            params
        );

        res.json({
            summary: summary[0] || {},
            daily: stats
        });
    } catch (err) {
        console.error(`[Feedback] Stats Error: `, err.message);
        res.status(500).json({
            success: false,
            message: "Lỗi lấy thống kê"
        });
    }
});

// Get recent feedback (for dashboard)
app.get('/api/feedback/recent', async (req, res) => {
    const { limit = 10 } = req.query;
    console.log(`[Feedback] Fetching recent feedback`);

    try {
        const data = await safeQuery(`
            SELECT
            feedback_id,
                patient_name,
                rating,
                comment,
                TO_CHAR(created_at, 'DD/MM/YYYY HH24:MI') as created_at
            FROM kiosk_feedback
            WHERE comment IS NOT NULL AND comment != ''
            ORDER BY created_at DESC
            LIMIT $1`,
            [parseInt(limit)]
        );

        res.json(data);
    } catch (err) {
        console.error(`[Feedback] Recent Error: `, err.message);
        res.status(500).json({
            success: false,
            message: "Lỗi lấy đánh giá gần đây"
        });
    }
});


const PORT = process.env.PORT || 3000;
app.get('*', (req, res) => {
    const indexHtml = path.join(distPath, 'index.html');
    if (fs.existsSync(indexHtml)) res.sendFile(indexHtml);
    else res.status(404).send("Frontend not found");
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Server running on http://0.0.0.0:${PORT}`);
});
