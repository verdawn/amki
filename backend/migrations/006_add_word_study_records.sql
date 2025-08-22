-- Add WordStudyRecord table for individual study analytics
CREATE TABLE IF NOT EXISTS word_study_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    word_id INTEGER NOT NULL,
    is_correct BOOLEAN NOT NULL,
    confidence INTEGER DEFAULT 3 CHECK(confidence >= 1 AND confidence <= 5),
    study_mode VARCHAR(20) NOT NULL,
    response_time INTEGER DEFAULT 0, -- milliseconds
    mastery_after REAL DEFAULT 0,   -- mastery level after this study
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (word_id) REFERENCES words(id) ON DELETE CASCADE
);

-- Add index for efficient queries
CREATE INDEX IF NOT EXISTS idx_word_study_records_user_id ON word_study_records(user_id);
CREATE INDEX IF NOT EXISTS idx_word_study_records_word_id ON word_study_records(word_id);
CREATE INDEX IF NOT EXISTS idx_word_study_records_created_at ON word_study_records(created_at);
CREATE INDEX IF NOT EXISTS idx_word_study_records_user_word ON word_study_records(user_id, word_id);

-- Update user_words table to support enhanced spaced repetition
-- Change mastery_level from INTEGER to REAL for more precise tracking
-- Note: SQLite doesn't support ALTER COLUMN, so we'll add a comment for manual migration
-- ALTER TABLE user_words ALTER COLUMN mastery_level TYPE REAL;

-- Add comment for manual migration note
-- Users should run: UPDATE user_words SET mastery_level = mastery_level * 10.0; 
-- to convert from 0-10 scale to 0-100 scale if needed