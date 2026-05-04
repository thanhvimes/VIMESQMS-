-- Add docno column to kiosk_payment_transactions if it doesn't exist
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'kiosk_payment_transactions' AND column_name = 'docno') THEN
        ALTER TABLE kiosk_payment_transactions ADD COLUMN docno VARCHAR(50);
        
        -- Copy value from bill_id to docno for existing records (temporary migration)
        UPDATE kiosk_payment_transactions SET docno = bill_id WHERE docno IS NULL;
    END IF;
END $$;
