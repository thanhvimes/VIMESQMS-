-- Bảng lưu đánh giá từ người dùng
CREATE TABLE IF NOT EXISTS kiosk_feedback (
    feedback_id SERIAL PRIMARY KEY,
    patient_id VARCHAR(20),
    patient_name VARCHAR(255),
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    categories TEXT[], -- Mảng các danh mục đánh giá
    comment TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    kiosk_id VARCHAR(50),
    session_id VARCHAR(100)
);

-- Index để tìm kiếm nhanh
CREATE INDEX IF NOT EXISTS idx_feedback_created_at ON kiosk_feedback(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_rating ON kiosk_feedback(rating);
CREATE INDEX IF NOT EXISTS idx_feedback_patient_id ON kiosk_feedback(patient_id);

-- Bảng thống kê đánh giá theo ngày
CREATE TABLE IF NOT EXISTS kiosk_feedback_stats (
    stat_id SERIAL PRIMARY KEY,
    stat_date DATE NOT NULL UNIQUE,
    total_feedbacks INTEGER DEFAULT 0,
    avg_rating DECIMAL(3,2),
    rating_1_count INTEGER DEFAULT 0,
    rating_2_count INTEGER DEFAULT 0,
    rating_3_count INTEGER DEFAULT 0,
    rating_4_count INTEGER DEFAULT 0,
    rating_5_count INTEGER DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Function tự động cập nhật thống kê
CREATE OR REPLACE FUNCTION update_feedback_stats()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO kiosk_feedback_stats (
        stat_date,
        total_feedbacks,
        avg_rating,
        rating_1_count,
        rating_2_count,
        rating_3_count,
        rating_4_count,
        rating_5_count
    )
    SELECT 
        DATE(NEW.created_at),
        COUNT(*),
        AVG(rating),
        SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END),
        SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END),
        SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END),
        SUM(CASE WHEN rating = 4 THEN 1 ELSE 0 END),
        SUM(CASE WHEN rating = 5 THEN 1 ELSE 0 END)
    FROM kiosk_feedback
    WHERE DATE(created_at) = DATE(NEW.created_at)
    ON CONFLICT (stat_date) 
    DO UPDATE SET
        total_feedbacks = EXCLUDED.total_feedbacks,
        avg_rating = EXCLUDED.avg_rating,
        rating_1_count = EXCLUDED.rating_1_count,
        rating_2_count = EXCLUDED.rating_2_count,
        rating_3_count = EXCLUDED.rating_3_count,
        rating_4_count = EXCLUDED.rating_4_count,
        rating_5_count = EXCLUDED.rating_5_count,
        updated_at = CURRENT_TIMESTAMP;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger tự động cập nhật stats khi có feedback mới
CREATE TRIGGER trigger_update_feedback_stats
AFTER INSERT ON kiosk_feedback
FOR EACH ROW
EXECUTE FUNCTION update_feedback_stats();

-- Comment cho documentation
COMMENT ON TABLE kiosk_feedback IS 'Lưu trữ đánh giá từ người dùng sử dụng Kiosk';
COMMENT ON COLUMN kiosk_feedback.rating IS 'Điểm đánh giá từ 1-5 sao';
COMMENT ON COLUMN kiosk_feedback.categories IS 'Các danh mục đánh giá (vd: Thái độ, Tốc độ, Tiện lợi)';
COMMENT ON TABLE kiosk_feedback_stats IS 'Thống kê đánh giá theo ngày';
