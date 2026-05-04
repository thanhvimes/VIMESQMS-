const { Pool } = require('pg');
const pool = new Pool({
    user: 'vimes',
    host: '10.1.3.200',
    database: 'vimes_test',
    password: 'vimesjsc2009',
    port: 5432
});

async function seed() {
    try {
        const names = ['Nguyễn Văn An', 'Trần Thị Bình', 'Lê Văn Cường', 'Phạm Thị Dung', 'Hoàng Văn Em'];
        for (let i = 0; i < names.length; i++) {
            await pool.query(
                'INSERT INTO kiosk_quick_tickets (ticket_number, patient_name, status, is_priority, room_id, counter_key, created_at) VALUES ($1, $2, $3, $4, $5, $6, NOW())',
                [2001 + i, names[i], 'WAITING', i === 0, 10, 'KIOSK_TEST']
            );
        }
        console.log('Successfully seeded 5 tickets for Counter 10!');
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}

seed();
