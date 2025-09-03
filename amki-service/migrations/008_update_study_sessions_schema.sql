-- Migration 008: Update Study Session Schema for DB-based Session Management
-- Purpose: Add missing columns to existing study_sessions table and update structure

-- 1. Add missing columns to study_sessions table
ALTER TABLE study_sessions 
ADD COLUMN IF NOT EXISTS session_date TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS study_mode VARCHAR(50) DEFAULT 'mixed',
ADD COLUMN IF NOT EXISTS deck_filter TEXT,
ADD COLUMN IF NOT EXISTS new_cards_limit INTEGER DEFAULT 20,
ADD COLUMN IF NOT EXISTS review_limit INTEGER DEFAULT 50,
ADD COLUMN IF NOT EXISTS total_cards INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS studied_cards INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS correct_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS session_seed BIGINT,
ADD COLUMN IF NOT EXISTS is_completed BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;

-- 2. Update mode column to study_mode type if needed
UPDATE study_sessions SET study_mode = mode WHERE study_mode IS NULL;

-- 3. Set default session_date for existing records (use started_at if available)
UPDATE study_sessions 
SET session_date = started_at 
WHERE session_date IS NULL AND started_at IS NOT NULL;

-- Set default session_date to created_at for records without started_at
UPDATE study_sessions 
SET session_date = created_at 
WHERE session_date IS NULL AND created_at IS NOT NULL;

-- Set default session_date to current time for any remaining null records
UPDATE study_sessions 
SET session_date = CURRENT_TIMESTAMP 
WHERE session_date IS NULL;

-- 4. Generate session_seed for existing records
UPDATE study_sessions 
SET session_seed = FLOOR(EXTRACT(EPOCH FROM COALESCE(session_date, CURRENT_TIMESTAMP)) * 1000000)::BIGINT
WHERE session_seed IS NULL;

-- 5. Make session_date NOT NULL after setting defaults
ALTER TABLE study_sessions 
ALTER COLUMN session_date SET NOT NULL,
ALTER COLUMN session_seed SET NOT NULL;

-- 6. Create new indexes for the updated schema
CREATE INDEX IF NOT EXISTS idx_study_sessions_user_session_date 
    ON study_sessions(keycloak_user_id, org_id, session_date);

CREATE INDEX IF NOT EXISTS idx_study_sessions_session_date_only
    ON study_sessions(session_date);

-- 7. Create unique constraint for user+date combination (allowing multiple sessions per user per day for now)
-- Note: We'll enforce uniqueness in application logic, not database constraint for flexibility

-- 8. Update triggers to handle new columns
CREATE OR REPLACE FUNCTION enforce_study_sessions_org_id_updated()
RETURNS TRIGGER AS $$
BEGIN
    NEW.org_id := current_setting('app.org_id', true);
    NEW.updated_at := CURRENT_TIMESTAMP;
    
    -- Set session_date to 5am KST if not provided
    IF NEW.session_date IS NULL THEN
        -- Calculate 5am KST for today or yesterday based on current time
        IF EXTRACT(HOUR FROM (NOW() AT TIME ZONE 'Asia/Seoul')) >= 5 THEN
            NEW.session_date := (CURRENT_DATE AT TIME ZONE 'Asia/Seoul' + INTERVAL '5 hours') AT TIME ZONE 'Asia/Seoul';
        ELSE
            NEW.session_date := ((CURRENT_DATE - INTERVAL '1 day') AT TIME ZONE 'Asia/Seoul' + INTERVAL '5 hours') AT TIME ZONE 'Asia/Seoul';
        END IF;
    END IF;
    
    -- Generate session_seed if not provided
    IF NEW.session_seed IS NULL THEN
        NEW.session_seed := FLOOR(EXTRACT(EPOCH FROM NEW.session_date) * 1000000)::BIGINT;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Update trigger
DROP TRIGGER IF EXISTS study_sessions_enforce_org_id ON study_sessions;
CREATE TRIGGER study_sessions_enforce_org_id_updated
    BEFORE INSERT OR UPDATE ON study_sessions
    FOR EACH ROW EXECUTE FUNCTION enforce_study_sessions_org_id_updated();

-- 9. Add comments for new columns
COMMENT ON COLUMN study_sessions.session_date IS 'Session date (5am KST reset time for daily sessions)';
COMMENT ON COLUMN study_sessions.study_mode IS 'Study mode: mixed, korean, english';
COMMENT ON COLUMN study_sessions.deck_filter IS 'Comma-separated deck IDs for session scope';
COMMENT ON COLUMN study_sessions.new_cards_limit IS 'Maximum new cards per session';
COMMENT ON COLUMN study_sessions.review_limit IS 'Maximum review cards per session';
COMMENT ON COLUMN study_sessions.total_cards IS 'Total cards in this session';
COMMENT ON COLUMN study_sessions.studied_cards IS 'Number of cards studied so far';
COMMENT ON COLUMN study_sessions.correct_count IS 'Number of correct answers so far';
COMMENT ON COLUMN study_sessions.session_seed IS 'Seed for consistent daily randomization';
COMMENT ON COLUMN study_sessions.is_completed IS 'Whether session is completed';