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
	
	// Relations
	UserWords []UserWord `json:"user_words"`
	Decks     []Deck     `json:"decks"`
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
	UserWords []UserWord `json:"user_words"`
	DeckWords []DeckWord `json:"deck_words"`
	Synonyms  []Synonym  `json:"synonyms"`
	Antonyms  []Antonym  `json:"antonyms"`
	Derivatives []Derivative `json:"derivatives"`
}

// UserWord represents user-specific word progress
type UserWord struct {
	ID           uint      `json:"id" gorm:"primaryKey"`
	UserID       uint      `json:"user_id" gorm:"not null"`
	WordID       uint      `json:"word_id" gorm:"not null"`
	Familiarity  int       `json:"familiarity" gorm:"default:0"` // 0-5 scale
	LastReviewed *time.Time `json:"last_reviewed"`
	NextReview   *time.Time `json:"next_review"`
	ReviewCount  int       `json:"review_count" gorm:"default:0"`
	CorrectCount int       `json:"correct_count" gorm:"default:0"`
	IntervalDays float64   `json:"interval_days" gorm:"default:0.5"` // Days until next review
	EaseFactor   float64   `json:"ease_factor" gorm:"default:2.5"`   // Spaced repetition ease factor
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
	
	// Relations
	User User `json:"user"`
	Word Word `json:"word"`
}

// Deck represents a collection of words
type Deck struct {
	ID          uint      `json:"id" gorm:"primaryKey"`
	UserID      uint      `json:"user_id" gorm:"not null"`
	Name        string    `json:"name" gorm:"not null"`
	Description string    `json:"description"`
	IsPublic    bool      `json:"is_public" gorm:"default:false"`
	Hash        string    `json:"hash"`                                // Hash value for txt file extraction tracking
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
	
	// Relations
	User      User       `json:"user"`
	DeckWords []DeckWord `json:"deck_words"`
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