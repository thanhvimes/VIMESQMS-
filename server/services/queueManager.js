const { pool } = require('./db');
const { broadcast } = require('./sse');

class QueueManager {
    /**
     * Calls the next patient in the queue for a given counter.
     * Implements concurrency-safe queue consumption using PostgreSQL FOR UPDATE SKIP LOCKED.
     * @param {String|Number} counterId 
     * @param {Boolean} isPriority 
     * @returns {Object} The called ticket
     */
    static async callNext(counterId, isPriority = false, type = null) {
        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            let areaId = null;
            let counterName = '';
            let deptCode = null;

            // BƯỚC 1: Tìm khu vực và tên quầy
            const counterRes = await client.query('SELECT area_id, counter_name FROM kiosk_counters WHERE counter_id = $1', [counterId]);
            if (counterRes.rows.length === 0) {
                // Thử tìm trong hms_roomlist (Room-based)
                const roomRes = await client.query('SELECT hrl_name, hrl_deptid::text as dept_code FROM hms_roomlist WHERE hrl_id::text = $1::text', [counterId]);
                if (roomRes.rows.length > 0) {
                    counterName = roomRes.rows[0].hrl_name;
                    deptCode = roomRes.rows[0].dept_code;
                } else {
                    // Fallback mặc định
                    counterName = 'Phòng khám ' + counterId;
                }
            } else {
                areaId = counterRes.rows[0].area_id;
                counterName = counterRes.rows[0].counter_name;
            }

            // BƯỚC 2: Hoàn tất bệnh nhân cũ (nếu có)
            await client.query("UPDATE kiosk_quick_tickets SET status = 'SERVED', served_at = NOW() WHERE room_id = $1 AND status = 'CALLING'", [counterId]);

            // BƯỚC 3: TÌM BỆNH NHÂN TIẾP THEO
            let nextPatient;
            if (type === 'EXECUTION' && deptCode) {
                // Room-based: Lọc theo phòng chỉ định và khoa (dept_code)
                nextPatient = await client.query(`
                    SELECT id, ticket_number, patient_name
                    FROM kiosk_quick_tickets
                    WHERE status = 'WAITING' 
                    AND created_at >= CURRENT_DATE
                    AND is_priority = $2
                    AND (
                        room_id = $1 -- Bệnh nhân được chỉ định đích danh phòng này
                        OR 
                        (dept_code = $3 AND (room_id IS NULL OR room_id = 0 OR room_id != $1)) -- Hoặc bệnh nhân cùng khoa
                    )
                    AND kiosk_type = 'EXECUTION'
                    ORDER BY 
                        CASE WHEN room_id = $1 THEN 0 ELSE 1 END,
                        id ASC
                    LIMIT 1
                    FOR UPDATE SKIP LOCKED
                `, [counterId, isPriority === true, deptCode]);
            } else {
                // Counter-based: Hoạt động như cũ
                nextPatient = await client.query(`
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
                    AND ($4::text IS NULL OR kiosk_type = $4) -- Lọc theo loại nghiệp vụ
                    ORDER BY 
                        CASE WHEN room_id = $1 THEN 0 ELSE 1 END, -- Ưu tiên số 1 cho phiếu của mình
                        id ASC
                    LIMIT 1
                    FOR UPDATE SKIP LOCKED
                `, [counterId, isPriority === true, areaId, type]);
            }

            if (nextPatient.rows.length === 0) {
                await client.query('COMMIT');
                return null;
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
            
            // Phát tín hiệu Real-time
            broadcast({ 
                type: 'NEW_CALL', 
                areaId: areaId, 
                ticket: calledTicket, 
                counterId: counterId,
                counterName: counterName
            }, areaId || 'global');

            // Đồng thời báo cho global để Monitor tổng thấy
            broadcast({ 
                type: 'QUEUE_UPDATED',
                areaId: areaId
            }, 'global');

            return calledTicket;
        } catch (e) {
            await client.query('ROLLBACK');
            throw e;
        } finally {
            if (client) client.release();
        }
    }
    static async complete(counterId) {
        await pool.query("UPDATE kiosk_quick_tickets SET status = 'SERVED', served_at = NOW() WHERE room_id = $1 AND status = 'CALLING'", [counterId]);
        broadcast({ type: 'QUEUE_UPDATED', counterId }, 'global');
    }

    static async skip(ticketId) {
        await pool.query("UPDATE kiosk_quick_tickets SET status = 'SKIPPED' WHERE id = $1", [ticketId]);
        broadcast({ type: 'QUEUE_UPDATED' }, 'global');
    }

    static async transfer(ticketId, targetRoomId, targetAreaId, notes) {
        await pool.query(`
            UPDATE kiosk_quick_tickets 
            SET room_id = $1, area_id = $2, status = 'WAITING', notes = COALESCE($3, notes), called_at = NULL
            WHERE id = $4
        `, [targetRoomId || 0, targetAreaId || 0, notes || null, ticketId]);
        broadcast({ type: 'QUEUE_UPDATED' }, 'global');
    }

    static async callAgain(ticketId) {
        const result = await pool.query(`
            UPDATE kiosk_quick_tickets 
            SET status = 'CALLING', called_at = NOW() 
            WHERE id = $1 RETURNING *
        `, [ticketId]);
        
        if (result.rows.length === 0) return null;
        const ticket = result.rows[0];
        
        broadcast({ 
            type: 'NEW_CALL', 
            ticket: ticket,
            areaId: ticket.area_id, 
            counterId: ticket.room_id,
            counterName: 'Quầy ' + ticket.room_id
        }, ticket.area_id);

        return ticket;
    }
}

module.exports = QueueManager;
