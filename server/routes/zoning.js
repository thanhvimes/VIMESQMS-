const express = require('express');
const router = express.Router();
const { safeQuery, pool } = require('../services/db');

// 1. Lấy danh sách Quầy tiếp đón
router.get('/counters', async (req, res) => {
    try {
        const rows = await safeQuery('SELECT kc.*, ka.area_name FROM kiosk_counters kc LEFT JOIN kiosk_areas ka ON ka.area_id = kc.area_id ORDER BY kc.counter_id');
        res.json(rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 2. Tạo/Cập nhật Quầy tiếp đón
router.post('/counters', async (req, res) => {
    try {
        const { name, areaId, description, isPriority, isActive } = req.body;
        const result = await pool.query(
            'INSERT INTO kiosk_counters (counter_name, area_id, description, is_priority, is_active) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [name, areaId, description || '', isPriority === true, isActive !== false]
        );
        res.json(result.rows[0]);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

router.put('/counters', async (req, res) => {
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
router.delete('/counters/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM kiosk_counters WHERE counter_id = $1', [req.params.id]);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 4. Lấy danh sách Khu vực
router.get('/areas', async (req, res) => {
    try {
        const rows = await safeQuery('SELECT * FROM kiosk_areas ORDER BY area_id');
        res.json(rows);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 5. Tạo/Cập nhật Khu vực
router.post('/areas', async (req, res) => {
    try {
        const { name, description, deptId } = req.body;
        const result = await pool.query('INSERT INTO kiosk_areas (area_name, description, dept_id) VALUES ($1, $2, $3) RETURNING *', [name, description || '', deptId || '']);
        res.json(result.rows[0]);
    } catch (e) { 
        console.error('[DB Error] Create Area:', e.message);
        res.status(500).json({ error: e.message }); 
    }
});

router.put('/areas', async (req, res) => {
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
router.delete('/areas/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM kiosk_areas WHERE area_id = $1', [req.params.id]);
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 6.5 Lấy toàn bộ quầy (grouped) cho Transfer
router.get('/all-counters', async (req, res) => {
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
router.get('/assignments', async (req, res) => {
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
router.post('/assign-kiosk', async (req, res) => {
    try {
        const { kioskId, areaId } = req.body;
        await pool.query(
            'INSERT INTO kiosk_assignments (kiosk_id, area_id) VALUES ($1, $2) ON CONFLICT (kiosk_id) DO UPDATE SET area_id = $2',
            [kioskId, areaId]
        );
        res.json({ success: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// 10. Gán Quầy vào Khu vực (Cập nhật mapping & độ ưu tiên)
router.post('/assign-counter', async (req, res) => {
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

module.exports = router;
