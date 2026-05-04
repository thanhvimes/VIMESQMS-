-- Bảng lưu trữ giao dịch thanh toán
CREATE TABLE IF NOT EXISTS kiosk_payment_transactions (
    transaction_id SERIAL PRIMARY KEY,
    bill_id VARCHAR(50) NOT NULL,
    patient_id VARCHAR(20),
    patient_name VARCHAR(255),
    amount DECIMAL(15,2) NOT NULL,
    payment_method VARCHAR(20) DEFAULT 'VIETQR',
    status VARCHAR(20) DEFAULT 'PENDING', -- PENDING, PROCESSING, PAID, FAILED, CANCELLED
    qr_content TEXT,
    bank_transaction_id VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    paid_at TIMESTAMP,
    kiosk_id VARCHAR(50),
    session_id VARCHAR(100),
    error_message TEXT,
    metadata JSONB -- Lưu thông tin bổ sung
);

-- Indexes để tìm kiếm nhanh
CREATE INDEX IF NOT EXISTS idx_payment_bill_id ON kiosk_payment_transactions(bill_id);
CREATE INDEX IF NOT EXISTS idx_payment_patient_id ON kiosk_payment_transactions(patient_id);
CREATE INDEX IF NOT EXISTS idx_payment_status ON kiosk_payment_transactions(status);
CREATE INDEX IF NOT EXISTS idx_payment_created_at ON kiosk_payment_transactions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_paid_at ON kiosk_payment_transactions(paid_at DESC);

-- Bảng thống kê thanh toán theo ngày
CREATE TABLE IF NOT EXISTS kiosk_payment_stats (
    stat_id SERIAL PRIMARY KEY,
    stat_date DATE NOT NULL UNIQUE,
    total_transactions INTEGER DEFAULT 0,
    total_amount DECIMAL(15,2) DEFAULT 0,
    paid_transactions INTEGER DEFAULT 0,
    paid_amount DECIMAL(15,2) DEFAULT 0,
    failed_transactions INTEGER DEFAULT 0,
    avg_amount DECIMAL(15,2),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Function tự động cập nhật thống kê thanh toán
CREATE OR REPLACE FUNCTION update_payment_stats()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO kiosk_payment_stats (
        stat_date,
        total_transactions,
        total_amount,
        paid_transactions,
        paid_amount,
        failed_transactions,
        avg_amount
    )
    SELECT 
        DATE(NEW.created_at),
        COUNT(*),
        SUM(amount),
        SUM(CASE WHEN status = 'PAID' THEN 1 ELSE 0 END),
        SUM(CASE WHEN status = 'PAID' THEN amount ELSE 0 END),
        SUM(CASE WHEN status = 'FAILED' THEN 1 ELSE 0 END),
        AVG(amount)
    FROM kiosk_payment_transactions
    WHERE DATE(created_at) = DATE(NEW.created_at)
    ON CONFLICT (stat_date) 
    DO UPDATE SET
        total_transactions = EXCLUDED.total_transactions,
        total_amount = EXCLUDED.total_amount,
        paid_transactions = EXCLUDED.paid_transactions,
        paid_amount = EXCLUDED.paid_amount,
        failed_transactions = EXCLUDED.failed_transactions,
        avg_amount = EXCLUDED.avg_amount,
        updated_at = CURRENT_TIMESTAMP;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger tự động cập nhật stats khi có giao dịch mới hoặc cập nhật
CREATE TRIGGER trigger_update_payment_stats
AFTER INSERT OR UPDATE ON kiosk_payment_transactions
FOR EACH ROW
EXECUTE FUNCTION update_payment_stats();

-- Comments cho documentation
COMMENT ON TABLE kiosk_payment_transactions IS 'Lưu trữ tất cả giao dịch thanh toán qua Kiosk';
COMMENT ON COLUMN kiosk_payment_transactions.status IS 'PENDING: Chờ thanh toán, PROCESSING: Đang xử lý, PAID: Đã thanh toán, FAILED: Thất bại, CANCELLED: Đã hủy';
COMMENT ON COLUMN kiosk_payment_transactions.payment_method IS 'VIETQR, CASH, CARD, EWALLET';
COMMENT ON TABLE kiosk_payment_stats IS 'Thống kê giao dịch thanh toán theo ngày';
