/**
 * VIMES QMS - Server-Sent Events (SSE) Manager
 * Upgraded to Channel-based Pub/Sub architecture.
 */

// Format: { channelId: [{ id: clientId, res: Response }] }
const channels = {};

/**
 * Broadcasts an event to a specific channel or globally.
 * @param {Object} data The event payload
 * @param {String|Number} channelId Optional. The areaId or 'global'
 */
function broadcast(data, channelId = 'global') {
    // Tự động chuẩn hóa dữ liệu nếu Frontend gửi thiếu (phòng lỗi kẹt cache Frontend)
    if (data.type === 'CALL_AGAIN' || data.type === 'NEW_CALL') {
        if (typeof data.ticket !== 'object' && data.ticket) {
            const ticketNum = data.ticket;
            data.ticket = {
                ticket_number: ticketNum,
                patient_name: data.patientName || 'Khách lẻ'
            };
            data.type = 'NEW_CALL';
        }
    }
    
    // Nếu channelId là 'ALL' (Broadcast toàn viện)
    if (channelId === 'ALL') {
        let totalClients = 0;
        Object.keys(channels).forEach(ch => {
            channels[ch].forEach(client => {
                try { 
                    client.res.write(`data: ${JSON.stringify(data)}\n\n`); 
                    totalClients++;
                } catch(e) {}
            });
        });
        console.log(`[Broadcast] Sending ${data.type} to ALL (${totalClients} clients)`);
        return;
    }

    // Nếu không có channel hoặc không có client trong channel
    const targetChannel = String(channelId);
    if (!channels[targetChannel] || channels[targetChannel].length === 0) {
        // Fallback: Nếu không tìm thấy channel cụ thể, ta có thể log ra để debug.
        // console.log(`[Broadcast] No clients in channel ${targetChannel} for event ${data.type}`);
        return;
    }
    
    console.log(`[Broadcast] Sending ${data.type} to channel [${targetChannel}] (${channels[targetChannel].length} clients)`);
    
    // Cleanup mảng sau khi lặp (loại bỏ những client bị lỗi ghi)
    channels[targetChannel] = channels[targetChannel].filter(client => {
        try { 
            client.res.write(`data: ${JSON.stringify(data)}\n\n`); 
            return true; // Giữ lại
        } catch(e) {
            console.error(`[Broadcast Error] Client ${client.id} disconnected:`, e.message);
            return false; // Loại bỏ khỏi mảng
        }
    });
}

/**
 * Adds a client to a specific channel.
 * @param {Response} res 
 * @param {String|Number} channelId 
 */
function addClient(res, channelId = 'global') {
    const clientId = Date.now().toString() + Math.random().toString(36).substr(2, 5);
    const targetChannel = String(channelId);
    
    if (!channels[targetChannel]) {
        channels[targetChannel] = [];
    }
    
    channels[targetChannel].push({ id: clientId, res });
    console.log(`[SSE] Client ${clientId} subscribed to channel [${targetChannel}]`);
    return { clientId, channelId: targetChannel };
}

/**
 * Removes a client from a specific channel.
 * @param {String} clientId 
 * @param {String|Number} channelId 
 */
function removeClient(clientId, channelId = 'global') {
    const targetChannel = String(channelId);
    if (channels[targetChannel]) {
        channels[targetChannel] = channels[targetChannel].filter(c => c.id !== clientId);
        console.log(`[SSE] Client ${clientId} unsubscribed from channel [${targetChannel}]`);
        // Dọn dẹp RAM nếu channel rỗng
        if (channels[targetChannel].length === 0) {
            delete channels[targetChannel];
        }
    }
}

module.exports = {
    broadcast,
    addClient,
    removeClient
};
