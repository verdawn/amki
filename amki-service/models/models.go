package models

import (
	"time"
)

// User represents a user account
type User struct {
	ID        uint      `json:"id" gorm:"primaryKey"`
	Username  string    `json:"username" gorm:"uniqueIndex;not null"`
	Email     string    `json:"email" gorm:"uniqueIndex;not null"`
	Password  string    `json:"-" gorm:"not null"`
	IsActive  bool      `json:"is_active" gorm:"default:true"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
	
	// Relations - Note: Direct relations removed due to Keycloak migration
	// UserWords, Decks, UserDecks now use KeycloakUserID for associations
}

// Word represents an English word with definitions
type Word struct {
	ID           uint      `json:"id" gorm:"primaryKey"`
	Word         string    `json:"word" gorm:"uniqueIndex;not null"`
	KoreanDef    string    `json:"korean_def" gorm:"type:text"`
	EnglishDef   string    `json:"english_def" gorm:"type:text"`
	Pronunciation string   `json:"pronunciation"`
	Etymology    string    `json:"etymology" gorm:"type:text"`
	Status       string    `json:"status" gorm:"default:pending"` // pending, complete, error
	ErrorMessage string    `json:"error_message" gorm:"type:text"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
	
	// Relations
	UserWords    []UserWord    `json:"user_words"`
	DeckWords    []DeckWord    `json:"deck_words"`
	Synonyms     []Synonym     `json:"synonyms"`
	Antonyms     []Antonym     `json:"antonyms"`
	Derivatives  []Derivative  `json:"derivatives"`
	WordTypes    []WordType    `json:"word_types" gorm:"foreignKey:WordID"`
	WordMetadata *WordMetadata `json:"word_metadata"`
	LearningStats []LearningStat `json:"learning_stats"`
}

// UserWord represents user-specific word progress
type UserWord struct {
	ID              uint      `json:"id" gorm:"primaryKey"`
	KeycloakUserID  string    `json:"keycloak_user_id" gorm:"column:keycloak_user_id;type:uuid;not null"`
	OrgID           string    `json:"org_id" gorm:"column:org_id;default:default"`
	WordID          uint      `json:"word_id" gorm:"not null"`
	Familiarity     int       `json:"familiarity" gorm:"default:0"` // 0-5 scale
	LastReviewed    *time.Time `json:"last_reviewed"`
	NextReview      *time.Time `json:"next_review"`
	ReviewCount     int       `json:"review_count" gorm:"default:0"`
	CorrectCount    int       `json:"correct_count" gorm:"default:0"`
	IntervalDays    float64   `json:"interval_days" gorm:"default:0.5"` // Days until next review
	EaseFactor      float64   `json:"ease_factor" gorm:"default:2.5"`   // Spaced repetition ease factor
	MasteryLevel    float64   `json:"mastery_level" gorm:"default:0"`   // 0-100 scale
	ConfidenceScore float64   `json:"confidence_score" gorm:"default:0"`// 0-100 scale
	LearningMethod  string    `json:"learning_method" gorm:"default:flashcard"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
	
	// Relations
	Word Word `json:"word"`
}

// Deck represents a collection of words
type Deck struct {
	ID             uint      `json:"id" gorm:"primaryKey"`
	KeycloakUserID string    `json:"keycloak_user_id" gorm:"column:keycloak_user_id;type:uuid;not null"`
	OrgID          string    `json:"org_id" gorm:"column:org_id;default:default"`
	Name           string    `json:"name" gorm:"not null"`
	Description    string    `json:"description"`
	IsPublic       bool      `json:"is_public" gorm:"default:false"`
	Hash           string    `json:"hash"`                                // Hash value for txt file extraction tracking
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
	
	// Relations
	DeckWords []DeckWord `json:"deck_words"`
	UserDecks []UserDeck `json:"user_decks"` // Users who added this deck to their collection
}

// UserDeck represents users adding public decks to their personal collection
type UserDeck struct {
	ID             uint      `json:"id" gorm:"primaryKey"`
	KeycloakUserID string    `json:"keycloak_user_id" gorm:"column:keycloak_user_id;type:uuid;not null"`
	OrgID          string    `json:"org_id" gorm:"column:org_id;default:default"`
	DeckID         uint      `json:"deck_id" gorm:"not null"`
	AddedAt        time.Time `json:"added_at"`
	
	// Relations
	Deck Deck `json:"deck"`
}

// DeckWord represents the relationship between decks and words
type DeckWord struct {
	ID       uint      `json:"id" gorm:"primaryKey"`
	DeckID   uint      `json:"deck_id" gorm:"not null"`
	WordID   uint      `json:"word_id" gorm:"not null"`
	Order    int       `json:"order" gorm:"default:0"`
	CreatedAt time.Time `json:"created_at"`
	
	// Relations
	Deck Deck `json:"deck"`
	Word Word `json:"word"`
}

// Synonym represents synonyms for words
type Synonym struct {
	ID       uint   `json:"id" gorm:"primaryKey"`
	WordID   uint   `json:"word_id" gorm:"not null"`
	Synonym  string `json:"synonym" gorm:"not null"`
	
	// Relations
	Word Word `json:"word"`
}

// Antonym represents antonyms for words
type Antonym struct {
	ID      uint   `json:"id" gorm:"primaryKey"`
	WordID  uint   `json:"word_id" gorm:"not null"`
	Antonym string `json:"antonym" gorm:"not null"`
	
	// Relations
	Word Word `json:"word"`
}

// Derivative represents word derivatives
type Derivative struct {
	ID         uint   `json:"id" gorm:"primaryKey"`
	WordID     uint   `json:"word_id" gorm:"not null"`
	Derivative string `json:"derivative" gorm:"not null"`
	Type       string `json:"type"` // noun, verb, adjective, adverb, etc.
	
	// Relations
	Word Word `json:"word"`
}

// StudySession represents a learning session
type StudySession struct {
	ID              uint      `json:"id" gorm:"primaryKey"`
	UserID          uint      `json:"user_id" gorm:"not null"`
	DeckID          uint      `json:"deck_id" gorm:"not null"`
	Mode            string    `json:"mode" gorm:"not null"` // "korean" or "english"
	WordsStudied    int       `json:"words_studied" gorm:"default:0"`
	CorrectAnswers  int       `json:"correct_answers" gorm:"default:0"`
	SessionDuration int       `json:"session_duration" gorm:"default:0"` // in seconds
	StartedAt       time.Time `json:"started_at"`
	CompletedAt     *time.Time `json:"completed_at"`
	
	// Relations
	User User `json:"user"`
	Deck Deck `json:"deck"`
}

// WordStudyRecord represents individual word study records for analytics
type WordStudyRecord struct {
	ID             uint      `json:"id" gorm:"primaryKey"`
	KeycloakUserID string    `json:"keycloak_user_id" gorm:"column:keycloak_user_id;type:uuid;not null"`
	OrgID          string    `json:"org_id" gorm:"column:org_id;default:default"`
	WordID         uint      `json:"word_id" gorm:"not null"`
	IsCorrect    bool      `json:"is_correct"`
	Confidence   int       `json:"confidence" gorm:"default:3"` // 1-5 scale
	StudyMode    string    `json:"study_mode" gorm:"not null"`  // "korean", "english", etc.
	ResponseTime int       `json:"response_time"`               // milliseconds
	MasteryAfter float64   `json:"mastery_after"`               // mastery level after this study
	CreatedAt    time.Time `json:"created_at"`
	
	// Relations
	Word Word `json:"word"` // User relation removed due to Keycloak migration
}

// Admin represents an administrator account
type Admin struct {
	ID        uint      `json:"id" gorm:"primaryKey"`
	Username  string    `json:"username" gorm:"uniqueIndex;not null"`
	Email     string    `json:"email" gorm:"uniqueIndex;not null"`
	Password  string    `json:"-" gorm:"not null"`
	Role      string    `json:"role" gorm:"default:admin"` // admin, super_admin
	IsActive  bool      `json:"is_active" gorm:"default:true"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

// WordType represents the part of speech for words
type WordType struct {
	ID        uint      `json:"id" gorm:"primaryKey"`
	WordID    uint      `json:"word_id" gorm:"not null"`
	Type      string    `json:"type" gorm:"not null"` // noun, verb, adjective, etc.
	IsPrimary bool      `json:"is_primary" gorm:"default:false"`
	CreatedAt time.Time `json:"created_at"`
	
	// Relations
	Word Word `json:"word"`
}

// WordMetadata represents enhanced metadata for words
type WordMetadata struct {
	ID               uint      `json:"id" gorm:"primaryKey"`
	WordID           uint      `json:"word_id" gorm:"uniqueIndex;not null"`
	DifficultyLevel  *int      `json:"difficulty_level"` // 1-10 scale
	FrequencyRank    *int      `json:"frequency_rank"`   // Word frequency ranking
	Category         string    `json:"category"`         // academic, business, casual, etc.
	Tags             string    `json:"tags"`             // JSON array of tags
	PhoneticIPA      string    `json:"phonetic_ipa"`     // IPA pronunciation
	AudioURL         string    `json:"audio_url"`        // Audio file URL
	ExampleSentences string    `json:"example_sentences"`// JSON array of examples
	Notes            string    `json:"notes"`            // Additional notes
	Source           string    `json:"source" gorm:"default:manual"`
	WordLength       *int      `json:"word_length"`
	SyllableCount    *int      `json:"syllable_count"`
	IsCompound       bool      `json:"is_compound" gorm:"default:false"`
	RootWord         string    `json:"root_word"`
	LanguageOrigin   string    `json:"language_origin"`
	CreatedAt        time.Time `json:"created_at"`
	UpdatedAt        time.Time `json:"updated_at"`
	
	// Relations
	Word Word `json:"word"`
}

// LearningStat represents enhanced learning statistics
type LearningStat struct {
	ID               uint       `json:"id" gorm:"primaryKey"`
	KeycloakUserID   string     `json:"keycloak_user_id" gorm:"column:keycloak_user_id;type:uuid;not null"`
	OrgID            string     `json:"org_id" gorm:"column:org_id;default:default"`
	WordID           uint       `json:"word_id" gorm:"not null"`
	TotalReviews     int        `json:"total_reviews" gorm:"default:0"`
	CorrectReviews   int        `json:"correct_reviews" gorm:"default:0"`
	IncorrectReviews int        `json:"incorrect_reviews" gorm:"default:0"`
	AvgResponseTime  float64    `json:"avg_response_time" gorm:"default:0"`
	LongestStreak    int        `json:"longest_streak" gorm:"default:0"`
	CurrentStreak    int        `json:"current_streak" gorm:"default:0"`
	MasteryScore     float64    `json:"mastery_score" gorm:"default:0"`      // 0-100 calculated score
	ConfidenceScore  float64    `json:"confidence_score" gorm:"default:0"`   // 0-100 calculated score
	LearningMethod   string     `json:"learning_method" gorm:"default:flashcard"`
	FirstSeen        *time.Time `json:"first_seen"`
	LastReviewed     *time.Time `json:"last_reviewed"`
	LastMastered     *time.Time `json:"last_mastered"`
	CreatedAt        time.Time  `json:"created_at"`
	UpdatedAt        time.Time  `json:"updated_at"`
	
	// Relations
	Word Word `json:"word"` // User relation removed due to Keycloak migration
}

// StudySession represents a daily learning session for consistent card delivery
type StudySession struct {
	ID             uint      `json:"id" gorm:"primaryKey"`
	KeycloakUserID string    `json:"keycloak_user_id" gorm:"column:keycloak_user_id;type:uuid;not null"`
	OrgID          string    `json:"org_id" gorm:"column:org_id;default:default"`
	SessionDate    time.Time `json:"session_date" gorm:"not null"` // Session date (5am KST reset)
	StudyMode      string    `json:"study_mode" gorm:"default:mixed"` // mixed, korean, english
	DeckFilter     string    `json:"deck_filter"` // Comma-separated deck IDs or "all"
	NewCardsLimit  int       `json:"new_cards_limit" gorm:"default:20"`
	ReviewLimit    int       `json:"review_limit" gorm:"default:50"`
	TotalCards     int       `json:"total_cards" gorm:"default:0"`
	StudiedCards   int       `json:"studied_cards" gorm:"default:0"`
	CorrectCount   int       `json:"correct_count" gorm:"default:0"`
	SessionSeed    int64     `json:"session_seed" gorm:"not null"` // For consistent randomization
	IsCompleted    bool      `json:"is_completed" gorm:"default:false"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
	
	// Relations
	SessionCards []SessionCard `json:"session_cards"`
}

// SessionCard represents individual cards within a study session
type SessionCard struct {
	ID               uint      `json:"id" gorm:"primaryKey"`
	StudySessionID   uint      `json:"study_session_id" gorm:"not null"`
	WordID           uint      `json:"word_id" gorm:"not null"`
	CardOrder        int       `json:"card_order" gorm:"not null"` // Order within session
	CardType         string    `json:"card_type" gorm:"not null"`  // new, review
	IsReviewed       bool      `json:"is_reviewed" gorm:"default:false"`
	IsCorrect        *bool     `json:"is_correct"` // null if not reviewed yet
	ReviewedAt       *time.Time `json:"reviewed_at"`
	Confidence       *int      `json:"confidence"` // 1-5 scale
	ResponseTimeMs   *int      `json:"response_time_ms"`
	CreatedAt        time.Time `json:"created_at"`
	
	// Relations
	StudySession StudySession `json:"study_session"`
	Word         Word         `json:"word"`
}

// MigrationLog tracks database migrations
type MigrationLog struct {
	ID          uint      `json:"id" gorm:"primaryKey"`
	Version     string    `json:"version" gorm:"not null"`
	Description string    `json:"description"`
	ExecutedAt  time.Time `json:"executed_at"`
	Success     bool      `json:"success" gorm:"default:true"`
}