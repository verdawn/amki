-- 04-schema-migration.sql  
-- Complete schema migration matching the SQLite structure

\c amki_main;

-- Drop existing tables if they exist (clean slate)
DROP TABLE IF EXISTS user_decks CASCADE;
DROP TABLE IF EXISTS word_study_records CASCADE;
DROP TABLE IF EXISTS learning_stats CASCADE;
DROP TABLE IF EXISTS word_metadata CASCADE;
DROP TABLE IF EXISTS word_types CASCADE;
DROP TABLE IF EXISTS admins CASCADE;
DROP TABLE IF EXISTS study_sessions CASCADE;
DROP TABLE IF EXISTS derivatives CASCADE;
DROP TABLE IF EXISTS antonyms CASCADE;
DROP TABLE IF EXISTS synonyms CASCADE;
DROP TABLE IF EXISTS deck_words CASCADE;
DROP TABLE IF EXISTS user_words CASCADE;
DROP TABLE IF EXISTS decks CASCADE;
DROP TABLE IF EXISTS words CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS migration_log CASCADE;

-- Users table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT true,
    org_id TEXT DEFAULT 'default'
);

-- Words table (main vocabulary)
CREATE TABLE words (
    id SERIAL PRIMARY KEY,
    word TEXT UNIQUE NOT NULL,
    korean_def TEXT,
    english_def TEXT,
    pronunciation TEXT,
    etymology TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    status TEXT DEFAULT 'pending',
    error_message TEXT
);

-- Decks table
CREATE TABLE decks (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    is_public BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    hash TEXT,
    org_id TEXT DEFAULT 'default'
);

-- Deck words (many-to-many relationship)
CREATE TABLE deck_words (
    id SERIAL PRIMARY KEY,
    deck_id INTEGER NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
    word_id INTEGER NOT NULL REFERENCES words(id) ON DELETE CASCADE,
    "order" INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Synonyms
CREATE TABLE synonyms (
    id SERIAL PRIMARY KEY,
    word_id INTEGER NOT NULL REFERENCES words(id) ON DELETE CASCADE,
    synonym TEXT NOT NULL
);

-- Antonyms  
CREATE TABLE antonyms (
    id SERIAL PRIMARY KEY,
    word_id INTEGER NOT NULL REFERENCES words(id) ON DELETE CASCADE,
    antonym TEXT NOT NULL
);

-- Derivatives
CREATE TABLE derivatives (
    id SERIAL PRIMARY KEY,
    word_id INTEGER NOT NULL REFERENCES words(id) ON DELETE CASCADE,
    derivative TEXT NOT NULL,
    type TEXT
);

-- Study sessions
CREATE TABLE study_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    deck_id INTEGER NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
    mode TEXT NOT NULL,
    words_studied INTEGER DEFAULT 0,
    correct_answers INTEGER DEFAULT 0,
    session_duration INTEGER DEFAULT 0,
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    org_id TEXT DEFAULT 'default'
);

-- Admins table
CREATE TABLE admins (
    id SERIAL PRIMARY KEY,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT DEFAULT 'admin',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Word types
CREATE TABLE word_types (
    id SERIAL PRIMARY KEY,
    word_id INTEGER NOT NULL REFERENCES words(id) ON DELETE CASCADE,
    type VARCHAR(20) NOT NULL CHECK (type IN (
        'noun', 'verb', 'adjective', 'adverb', 'pronoun', 
        'preposition', 'conjunction', 'interjection', 'determiner'
    )),
    is_primary BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Word metadata
CREATE TABLE word_metadata (
    id SERIAL PRIMARY KEY,
    word_id INTEGER UNIQUE NOT NULL REFERENCES words(id) ON DELETE CASCADE,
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
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Learning statistics
CREATE TABLE learning_stats (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    word_id INTEGER NOT NULL REFERENCES words(id) ON DELETE CASCADE,
    total_reviews INTEGER DEFAULT 0,
    correct_reviews INTEGER DEFAULT 0,
    incorrect_reviews INTEGER DEFAULT 0,
    avg_response_time REAL DEFAULT 0.0,
    longest_streak INTEGER DEFAULT 0,
    current_streak INTEGER DEFAULT 0,
    mastery_score REAL DEFAULT 0.0 CHECK (mastery_score >= 0 AND mastery_score <= 100),
    confidence_score REAL DEFAULT 0.0 CHECK (confidence_score >= 0 AND confidence_score <= 100),
    learning_method VARCHAR(50) DEFAULT 'flashcard',
    first_seen TIMESTAMP WITH TIME ZONE,
    last_reviewed TIMESTAMP WITH TIME ZONE,
    last_mastered TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    org_id TEXT DEFAULT 'default',
    UNIQUE(user_id, word_id)
);

-- Migration log
CREATE TABLE migration_log (
    id SERIAL PRIMARY KEY,
    version VARCHAR(10) NOT NULL,
    description TEXT,
    executed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    success BOOLEAN DEFAULT true
);

-- User words (spaced repetition data)
CREATE TABLE user_words (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    word_id INTEGER NOT NULL REFERENCES words(id) ON DELETE CASCADE,
    familiarity INTEGER DEFAULT 0,
    last_reviewed TIMESTAMP WITH TIME ZONE,
    next_review TIMESTAMP WITH TIME ZONE,
    review_count INTEGER DEFAULT 0,
    correct_count INTEGER DEFAULT 0,
    interval_days REAL DEFAULT 0.5,
    ease_factor REAL DEFAULT 2.5,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    mastery_level INTEGER DEFAULT 0,
    confidence_score REAL DEFAULT 0,
    learning_method TEXT DEFAULT 'flashcard',
    org_id TEXT DEFAULT 'default'
);

-- Word study records
CREATE TABLE word_study_records (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    word_id INTEGER NOT NULL REFERENCES words(id) ON DELETE CASCADE,
    is_correct BOOLEAN NOT NULL,
    confidence INTEGER DEFAULT 3 CHECK(confidence >= 1 AND confidence <= 5),
    study_mode VARCHAR(20) NOT NULL,
    response_time INTEGER DEFAULT 0,
    mastery_after REAL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    org_id TEXT DEFAULT 'default'
);

-- User decks (many-to-many user-deck relationship)
CREATE TABLE user_decks (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    deck_id INTEGER NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
    added_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    org_id TEXT DEFAULT 'default'
);

-- Create indexes for performance
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_org_id ON users(org_id);

CREATE INDEX idx_words_word ON words(word);

CREATE INDEX idx_admins_email ON admins(email);
CREATE INDEX idx_admins_username ON admins(username);

CREATE INDEX idx_word_types_word_id ON word_types(word_id);
CREATE INDEX idx_word_types_type ON word_types(type);
CREATE INDEX idx_word_types_primary ON word_types(word_id, is_primary) WHERE is_primary = true;

CREATE INDEX idx_word_metadata_difficulty ON word_metadata(difficulty_level);
CREATE INDEX idx_word_metadata_category ON word_metadata(category);
CREATE INDEX idx_word_metadata_frequency ON word_metadata(frequency_rank);
CREATE INDEX idx_word_metadata_compound ON word_metadata(is_compound);

CREATE INDEX idx_learning_stats_user_word ON learning_stats(user_id, word_id);
CREATE INDEX idx_learning_stats_mastery ON learning_stats(mastery_score);
CREATE INDEX idx_learning_stats_last_reviewed ON learning_stats(last_reviewed);
CREATE INDEX idx_learning_stats_streak ON learning_stats(current_streak);
CREATE INDEX idx_learning_stats_org_id ON learning_stats(org_id);

CREATE INDEX idx_word_study_records_user_id ON word_study_records(user_id);
CREATE INDEX idx_word_study_records_word_id ON word_study_records(word_id);
CREATE INDEX idx_word_study_records_created_at ON word_study_records(created_at);
CREATE INDEX idx_word_study_records_user_word ON word_study_records(user_id, word_id);
CREATE INDEX idx_word_study_records_org_id ON word_study_records(org_id);

CREATE INDEX idx_user_words_org_id ON user_words(org_id);
CREATE INDEX idx_study_sessions_org_id ON study_sessions(org_id);
CREATE INDEX idx_decks_org_id ON decks(org_id);
CREATE INDEX idx_user_decks_org_id ON user_decks(org_id);

-- Enable Row Level Security for multi-tenancy
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_words ENABLE ROW LEVEL SECURITY;
ALTER TABLE study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE decks ENABLE ROW LEVEL SECURITY;
ALTER TABLE learning_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE word_study_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_decks ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for org_id isolation
CREATE POLICY users_org_isolation ON users
    USING (org_id = current_setting('app.org_id', true));

CREATE POLICY user_words_org_isolation ON user_words  
    USING (org_id = current_setting('app.org_id', true));

CREATE POLICY study_sessions_org_isolation ON study_sessions
    USING (org_id = current_setting('app.org_id', true));

CREATE POLICY decks_org_isolation ON decks
    USING (org_id = current_setting('app.org_id', true));

CREATE POLICY learning_stats_org_isolation ON learning_stats
    USING (org_id = current_setting('app.org_id', true));

CREATE POLICY word_study_records_org_isolation ON word_study_records
    USING (org_id = current_setting('app.org_id', true));

CREATE POLICY user_decks_org_isolation ON user_decks
    USING (org_id = current_setting('app.org_id', true));