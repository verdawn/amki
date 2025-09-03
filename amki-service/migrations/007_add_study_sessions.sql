-- Migration 007: Add Study Session Management Tables
-- Purpose: Implement DB-based study session management for consistent daily learning experience

-- Enable RLS on new tables
-- Note: RLS policies will be applied after table creation

-- 1. StudySession table for tracking daily learning sessions
CREATE TABLE IF NOT EXISTS study_sessions (
    id SERIAL PRIMARY KEY,
    keycloak_user_id UUID NOT NULL,
    org_id VARCHAR(255) NOT NULL DEFAULT 'default',
    session_date TIMESTAMP WITH TIME ZONE NOT NULL, -- Session date (5am KST reset)
    study_mode VARCHAR(50) NOT NULL DEFAULT 'mixed', -- mixed, korean, english
    deck_filter TEXT, -- Comma-separated deck IDs or "all"
    new_cards_limit INTEGER NOT NULL DEFAULT 20,
    review_limit INTEGER NOT NULL DEFAULT 50,
    total_cards INTEGER NOT NULL DEFAULT 0,
    studied_cards INTEGER NOT NULL DEFAULT 0,
    correct_count INTEGER NOT NULL DEFAULT 0,
    session_seed BIGINT NOT NULL, -- For consistent randomization
    is_completed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. SessionCard table for individual cards within study sessions
CREATE TABLE IF NOT EXISTS session_cards (
    id SERIAL PRIMARY KEY,
    study_session_id INTEGER NOT NULL REFERENCES study_sessions(id) ON DELETE CASCADE,
    word_id INTEGER NOT NULL REFERENCES words(id) ON DELETE CASCADE,
    card_order INTEGER NOT NULL, -- Order within session (1-based)
    card_type VARCHAR(20) NOT NULL CHECK (card_type IN ('new', 'review')),
    is_reviewed BOOLEAN NOT NULL DEFAULT FALSE,
    is_correct BOOLEAN, -- NULL if not reviewed yet
    reviewed_at TIMESTAMP WITH TIME ZONE,
    confidence INTEGER CHECK (confidence >= 1 AND confidence <= 5), -- 1-5 scale
    response_time_ms INTEGER CHECK (response_time_ms >= 0), -- Response time in milliseconds
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Indexes for performance optimization
CREATE INDEX IF NOT EXISTS idx_study_sessions_user_date 
    ON study_sessions(keycloak_user_id, org_id, session_date);

CREATE INDEX IF NOT EXISTS idx_study_sessions_session_date 
    ON study_sessions(session_date);

CREATE INDEX IF NOT EXISTS idx_session_cards_session_id 
    ON session_cards(study_session_id);

CREATE INDEX IF NOT EXISTS idx_session_cards_word_id 
    ON session_cards(word_id);

CREATE INDEX IF NOT EXISTS idx_session_cards_order 
    ON session_cards(study_session_id, card_order);

-- 4. Enable RLS on new tables
ALTER TABLE study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_cards ENABLE ROW LEVEL SECURITY;

-- 5. RLS policies for study_sessions table
-- SELECT policy
CREATE POLICY study_sessions_isolation_select ON study_sessions
    FOR SELECT
    USING (org_id::text = current_setting('app.org_id', true));

-- INSERT policy
CREATE POLICY study_sessions_isolation_insert ON study_sessions
    FOR INSERT
    WITH CHECK (org_id::text = current_setting('app.org_id', true));

-- UPDATE policy
CREATE POLICY study_sessions_isolation_update ON study_sessions
    FOR UPDATE
    USING (org_id::text = current_setting('app.org_id', true))
    WITH CHECK (org_id::text = current_setting('app.org_id', true));

-- DELETE policy
CREATE POLICY study_sessions_isolation_delete ON study_sessions
    FOR DELETE
    USING (org_id::text = current_setting('app.org_id', true));

-- 6. RLS policies for session_cards table (inherit org_id from parent session)
-- SELECT policy - join with study_sessions to check org_id
CREATE POLICY session_cards_isolation_select ON session_cards
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM study_sessions ss 
            WHERE ss.id = session_cards.study_session_id 
            AND ss.org_id::text = current_setting('app.org_id', true)
        )
    );

-- INSERT policy - ensure parent session belongs to same org
CREATE POLICY session_cards_isolation_insert ON session_cards
    FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM study_sessions ss 
            WHERE ss.id = session_cards.study_session_id 
            AND ss.org_id::text = current_setting('app.org_id', true)
        )
    );

-- UPDATE policy
CREATE POLICY session_cards_isolation_update ON session_cards
    FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM study_sessions ss 
            WHERE ss.id = session_cards.study_session_id 
            AND ss.org_id::text = current_setting('app.org_id', true)
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM study_sessions ss 
            WHERE ss.id = session_cards.study_session_id 
            AND ss.org_id::text = current_setting('app.org_id', true)
        )
    );

-- DELETE policy
CREATE POLICY session_cards_isolation_delete ON session_cards
    FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM study_sessions ss 
            WHERE ss.id = session_cards.study_session_id 
            AND ss.org_id::text = current_setting('app.org_id', true)
        )
    );

-- 7. Trigger to automatically set org_id for study_sessions
CREATE OR REPLACE FUNCTION enforce_study_sessions_org_id()
RETURNS TRIGGER AS $$
BEGIN
    NEW.org_id := current_setting('app.org_id', true);
    NEW.updated_at := CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER study_sessions_enforce_org_id
    BEFORE INSERT OR UPDATE ON study_sessions
    FOR EACH ROW EXECUTE FUNCTION enforce_study_sessions_org_id();

-- 8. Unique constraint to prevent duplicate sessions per user per day
CREATE UNIQUE INDEX IF NOT EXISTS idx_study_sessions_unique_user_date 
    ON study_sessions(keycloak_user_id, org_id, session_date);

-- 9. Add comments for documentation
COMMENT ON TABLE study_sessions IS 'Daily learning sessions for consistent card delivery and analytics';
COMMENT ON TABLE session_cards IS 'Individual cards within study sessions with review tracking';

COMMENT ON COLUMN study_sessions.session_date IS '5am KST reset time for daily sessions';
COMMENT ON COLUMN study_sessions.session_seed IS 'Seed for consistent daily randomization';
COMMENT ON COLUMN study_sessions.deck_filter IS 'Comma-separated deck IDs for session scope';

COMMENT ON COLUMN session_cards.card_order IS 'Order of cards within session for consistent delivery';
COMMENT ON COLUMN session_cards.card_type IS 'new = first time learning, review = spaced repetition';
COMMENT ON COLUMN session_cards.confidence IS 'User self-reported confidence (1=very hard, 5=very easy)';
COMMENT ON COLUMN session_cards.response_time_ms IS 'Time taken to respond in milliseconds';