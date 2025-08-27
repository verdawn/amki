-- AMKI Database Enhancement Migration
-- Version: 001
-- Description: Add word types, metadata, and learning statistics
-- Date: 2025-08-22

-- =====================================================
-- 1. CREATE NEW TABLES
-- =====================================================

-- Word types (품사) table
CREATE TABLE IF NOT EXISTS word_types (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    word_id INTEGER NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN (
        'noun', 'verb', 'adjective', 'adverb', 'pronoun', 
        'preposition', 'conjunction', 'interjection', 'determiner'
    )),
    is_primary BOOLEAN DEFAULT false,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_word_types_word FOREIGN KEY (word_id) REFERENCES words(id) ON DELETE CASCADE
);

-- Word metadata table
CREATE TABLE IF NOT EXISTS word_metadata (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    word_id INTEGER UNIQUE NOT NULL,
    difficulty_level INTEGER CHECK (difficulty_level >= 1 AND difficulty_level <= 10),
    frequency_rank INTEGER,
    category VARCHAR(50) CHECK (category IN (
        'academic', 'business', 'casual', 'technical', 'medical', 
        'legal', 'scientific', 'literary', 'colloquial'
    )),
    tags TEXT, -- JSON array of tags
    phonetic_ipa VARCHAR(100),
    audio_url VARCHAR(255),
    example_sentences TEXT, -- JSON array of examples
    notes TEXT,
    source VARCHAR(100) DEFAULT 'manual',
    word_length INTEGER,
    syllable_count INTEGER,
    is_compound BOOLEAN DEFAULT false,
    root_word VARCHAR(100),
    language_origin VARCHAR(50),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_word_metadata_word FOREIGN KEY (word_id) REFERENCES words(id) ON DELETE CASCADE
);

-- Enhanced learning statistics table
CREATE TABLE IF NOT EXISTS learning_stats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    word_id INTEGER NOT NULL,
    total_reviews INTEGER DEFAULT 0,
    correct_reviews INTEGER DEFAULT 0,
    incorrect_reviews INTEGER DEFAULT 0,
    avg_response_time REAL DEFAULT 0.0, -- in seconds
    longest_streak INTEGER DEFAULT 0,
    current_streak INTEGER DEFAULT 0,
    mastery_score REAL DEFAULT 0.0 CHECK (mastery_score >= 0 AND mastery_score <= 100),
    confidence_score REAL DEFAULT 0.0 CHECK (confidence_score >= 0 AND confidence_score <= 100),
    learning_method VARCHAR(50) DEFAULT 'flashcard',
    first_seen DATETIME,
    last_reviewed DATETIME,
    last_mastered DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_learning_stats_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_learning_stats_word FOREIGN KEY (word_id) REFERENCES words(id) ON DELETE CASCADE,
    UNIQUE(user_id, word_id)
);

-- =====================================================
-- 2. CREATE INDEXES FOR PERFORMANCE
-- =====================================================

-- Word types indexes
CREATE INDEX IF NOT EXISTS idx_word_types_word_id ON word_types(word_id);
CREATE INDEX IF NOT EXISTS idx_word_types_type ON word_types(type);
CREATE INDEX IF NOT EXISTS idx_word_types_primary ON word_types(word_id, is_primary) WHERE is_primary = true;

-- Word metadata indexes
CREATE INDEX IF NOT EXISTS idx_word_metadata_difficulty ON word_metadata(difficulty_level);
CREATE INDEX IF NOT EXISTS idx_word_metadata_category ON word_metadata(category);
CREATE INDEX IF NOT EXISTS idx_word_metadata_frequency ON word_metadata(frequency_rank);
CREATE INDEX IF NOT EXISTS idx_word_metadata_compound ON word_metadata(is_compound);

-- Learning stats indexes
CREATE INDEX IF NOT EXISTS idx_learning_stats_user_word ON learning_stats(user_id, word_id);
CREATE INDEX IF NOT EXISTS idx_learning_stats_mastery ON learning_stats(mastery_score);
CREATE INDEX IF NOT EXISTS idx_learning_stats_last_reviewed ON learning_stats(last_reviewed);
CREATE INDEX IF NOT EXISTS idx_learning_stats_streak ON learning_stats(current_streak);

-- Enhanced existing indexes
CREATE INDEX IF NOT EXISTS idx_words_length ON words(LENGTH(word));
CREATE INDEX IF NOT EXISTS idx_user_words_next_review ON user_words(next_review);
CREATE INDEX IF NOT EXISTS idx_user_words_familiarity ON user_words(familiarity);

-- =====================================================
-- 3. ADD COLUMNS TO EXISTING TABLES (SAFE)
-- =====================================================

-- Add mastery level to user_words table
ALTER TABLE user_words ADD COLUMN mastery_level INTEGER DEFAULT 0 CHECK (mastery_level >= 0 AND mastery_level <= 10);

-- Add confidence score to user_words table  
ALTER TABLE user_words ADD COLUMN confidence_score REAL DEFAULT 0.0 CHECK (confidence_score >= 0 AND confidence_score <= 100);

-- Add learning method to user_words table
ALTER TABLE user_words ADD COLUMN learning_method VARCHAR(50) DEFAULT 'flashcard';

-- =====================================================
-- 4. CREATE VIEWS FOR ENHANCED QUERIES
-- =====================================================

-- Enhanced word view with metadata
CREATE VIEW IF NOT EXISTS enhanced_words AS
SELECT 
    w.*,
    wm.difficulty_level,
    wm.frequency_rank,
    wm.category,
    wm.phonetic_ipa,
    wm.word_length,
    wm.syllable_count,
    wm.is_compound,
    wm.language_origin,
    GROUP_CONCAT(wt.type, ',') as word_types,
    (SELECT wt2.type FROM word_types wt2 WHERE wt2.word_id = w.id AND wt2.is_primary = true) as primary_type
FROM words w
LEFT JOIN word_metadata wm ON w.id = wm.word_id
LEFT JOIN word_types wt ON w.id = wt.word_id
GROUP BY w.id;

-- User learning progress view
CREATE VIEW IF NOT EXISTS user_learning_progress AS
SELECT 
    uw.*,
    w.word,
    w.korean_def,
    w.english_def,
    ls.mastery_score,
    ls.confidence_score as stats_confidence,
    ls.total_reviews as stats_reviews,
    ls.current_streak,
    ls.avg_response_time,
    wm.difficulty_level,
    wm.category,
    (SELECT wt.type FROM word_types wt WHERE wt.word_id = w.id AND wt.is_primary = true) as word_type
FROM user_words uw
JOIN words w ON uw.word_id = w.id
LEFT JOIN learning_stats ls ON uw.user_id = ls.user_id AND uw.word_id = ls.word_id
LEFT JOIN word_metadata wm ON w.id = wm.word_id;

-- =====================================================
-- 5. CREATE TRIGGERS FOR DATA CONSISTENCY
-- =====================================================

-- Trigger to update learning stats when user_words is updated
CREATE TRIGGER IF NOT EXISTS update_learning_stats_on_review
AFTER UPDATE ON user_words
FOR EACH ROW
WHEN NEW.last_reviewed > OLD.last_reviewed
BEGIN
    INSERT OR REPLACE INTO learning_stats (
        user_id, word_id, total_reviews, correct_reviews, 
        last_reviewed, updated_at, first_seen
    ) VALUES (
        NEW.user_id, 
        NEW.word_id,
        COALESCE((SELECT total_reviews FROM learning_stats WHERE user_id = NEW.user_id AND word_id = NEW.word_id), 0) + 1,
        CASE WHEN NEW.familiarity > OLD.familiarity 
             THEN COALESCE((SELECT correct_reviews FROM learning_stats WHERE user_id = NEW.user_id AND word_id = NEW.word_id), 0) + 1
             ELSE COALESCE((SELECT correct_reviews FROM learning_stats WHERE user_id = NEW.user_id AND word_id = NEW.word_id), 0)
        END,
        NEW.last_reviewed,
        CURRENT_TIMESTAMP,
        COALESCE((SELECT first_seen FROM learning_stats WHERE user_id = NEW.user_id AND word_id = NEW.word_id), NEW.created_at)
    );
END;

-- Trigger to calculate mastery score
CREATE TRIGGER IF NOT EXISTS calculate_mastery_score
AFTER UPDATE ON learning_stats
FOR EACH ROW
BEGIN
    UPDATE learning_stats 
    SET mastery_score = CASE 
        WHEN NEW.total_reviews = 0 THEN 0
        ELSE (
            (CAST(NEW.correct_reviews AS REAL) / NEW.total_reviews * 50) + 
            (NEW.current_streak * 2) + 
            (CASE WHEN NEW.avg_response_time < 3 THEN 10 ELSE 0 END)
        )
    END,
    updated_at = CURRENT_TIMESTAMP
    WHERE id = NEW.id AND mastery_score != NEW.mastery_score;
END;

-- =====================================================
-- 6. MIGRATION COMPLETION LOG
-- =====================================================

-- Create migration log table if it doesn't exist
CREATE TABLE IF NOT EXISTS migration_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    version VARCHAR(10) NOT NULL,
    description TEXT,
    executed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    success BOOLEAN DEFAULT true
);

-- Log this migration
INSERT INTO migration_log (version, description) 
VALUES ('001', 'Enhanced word schema with types, metadata, and learning statistics');

-- Migration completed successfully
-- Run PRAGMA integrity_check; after execution to verify database integrity