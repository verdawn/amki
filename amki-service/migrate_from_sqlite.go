package main

import (
	"database/sql"
	"fmt"
	"log"
	"os"

	_ "github.com/mattn/go-sqlite3"
	_ "github.com/lib/pq"
)

type SQLiteUser struct {
	ID       int    `json:"id"`
	Username string `json:"username"`
	Email    string `json:"email"`
}

type SQLiteWord struct {
	ID           int    `json:"id"`
	Word         string `json:"word"`
	KoreanDef    string `json:"korean_def"`
	EnglishDef   string `json:"english_def"`
	Pronunciation string `json:"pronunciation"`
	Etymology    string `json:"etymology"`
	Status       string `json:"status"`
	ErrorMessage string `json:"error_message"`
	CreatedAt    string `json:"created_at"`
	UpdatedAt    string `json:"updated_at"`
}

type SQLiteUserWord struct {
	ID              int     `json:"id"`
	UserID          int     `json:"user_id"`
	WordID          int     `json:"word_id"`
	Familiarity     int     `json:"familiarity"`
	LastReviewed    *string `json:"last_reviewed"`
	NextReview      *string `json:"next_review"`
	ReviewCount     int     `json:"review_count"`
	CorrectCount    int     `json:"correct_count"`
	IntervalDays    float64 `json:"interval_days"`
	EaseFactor      float64 `json:"ease_factor"`
	MasteryLevel    float64 `json:"mastery_level"`
	ConfidenceScore float64 `json:"confidence_score"`
	LearningMethod  string  `json:"learning_method"`
	CreatedAt       string  `json:"created_at"`
	UpdatedAt       string  `json:"updated_at"`
}

func main() {
	if len(os.Args) < 2 {
		log.Fatal("Usage: go run migrate_from_sqlite.go <sqlite_backup_file>")
	}

	sqliteFile := os.Args[1]
	
	// Open SQLite database
	sqliteDB, err := sql.Open("sqlite3", sqliteFile)
	if err != nil {
		log.Fatal("Failed to open SQLite database:", err)
	}
	defer sqliteDB.Close()

	// Open PostgreSQL database
	pgConnStr := os.Getenv("DATABASE_URL")
	if pgConnStr == "" {
		pgConnStr = "host=localhost port=5433 user=amki_user_service dbname=amki_main password=amki_user_service_2025 sslmode=disable"
	}
	
	pgDB, err := sql.Open("postgres", pgConnStr)
	if err != nil {
		log.Fatal("Failed to open PostgreSQL database:", err)
	}
	defer pgDB.Close()

	fmt.Println("🚀 Starting migration from SQLite to PostgreSQL...")

	// Create word mapping first
	wordMapping, err := createWordMapping(sqliteDB, pgDB)
	if err != nil {
		log.Fatal("Failed to create word mapping:", err)
	}

	// Migrate UserWords for kyusik.shin only
	if err := migrateUserWords(sqliteDB, pgDB, wordMapping); err != nil {
		log.Fatal("Failed to migrate user words:", err)
	}

	fmt.Println("✅ Migration completed successfully!")
}

func createWordMapping(sqliteDB, pgDB *sql.DB) (map[int]int, error) {
	fmt.Println("📚 Creating word mapping...")
	
	// Get words from SQLite
	rows, err := sqliteDB.Query("SELECT id, word FROM words")
	if err != nil {
		return nil, fmt.Errorf("failed to query SQLite words: %w", err)
	}
	defer rows.Close()

	mapping := make(map[int]int)
	
	for rows.Next() {
		var sqliteID int
		var word string
		if err := rows.Scan(&sqliteID, &word); err != nil {
			return nil, fmt.Errorf("failed to scan word: %w", err)
		}

		// Find corresponding PostgreSQL word ID
		var pgID int
		err = pgDB.QueryRow("SELECT id FROM words WHERE word = $1", word).Scan(&pgID)
		if err == sql.ErrNoRows {
			fmt.Printf("⚠️  Word '%s' not found in PostgreSQL, skipping\n", word)
			continue
		} else if err != nil {
			return nil, fmt.Errorf("failed to query PostgreSQL word: %w", err)
		}

		mapping[sqliteID] = pgID
	}

	fmt.Printf("✅ Created mapping for %d words\n", len(mapping))
	return mapping, nil
}

func migrateUserWords(sqliteDB, pgDB *sql.DB, wordMapping map[int]int) error {
	fmt.Println("🔗 Migrating user-word relationships for kyusik.shin...")
	
	// Get kyusik.shin user_words only with correct column order
	rows, err := sqliteDB.Query(`
		SELECT uw.id, uw.user_id, uw.word_id, uw.familiarity, uw.last_reviewed, uw.next_review,
		       uw.review_count, uw.correct_count, uw.interval_days, uw.ease_factor, 
		       uw.created_at, uw.updated_at, uw.mastery_level, uw.confidence_score, uw.learning_method
		FROM user_words uw 
		JOIN users u ON uw.user_id = u.id
		WHERE u.username = 'kyusik.shin'
	`)
	if err != nil {
		return fmt.Errorf("failed to query SQLite user_words: %w", err)
	}
	defer rows.Close()

	// kyusik.shin's Keycloak user ID from JWT
	keycloakUserID := "7b1a57f8-54d7-4bdc-b16e-11e5fa63a5c2"

	count := 0
	skipped := 0
	
	for rows.Next() {
		var uw SQLiteUserWord
		var lastReviewed, nextReview, createdAt, updatedAt sql.NullString
		
		if err := rows.Scan(
			&uw.ID, &uw.UserID, &uw.WordID, &uw.Familiarity,
			&lastReviewed, &nextReview, &uw.ReviewCount, &uw.CorrectCount,
			&uw.IntervalDays, &uw.EaseFactor, &createdAt, &updatedAt,
			&uw.MasteryLevel, &uw.ConfidenceScore, &uw.LearningMethod,
		); err != nil {
			return fmt.Errorf("failed to scan user_word: %w", err)
		}

		// Get PostgreSQL word ID from mapping
		pgWordID, exists := wordMapping[uw.WordID]
		if !exists {
			skipped++
			continue
		}

		// Insert into PostgreSQL user_words
		_, err = pgDB.Exec(`
			INSERT INTO user_words (
				keycloak_user_id, org_id, word_id, familiarity, last_reviewed, next_review,
				review_count, correct_count, interval_days, ease_factor, mastery_level,
				confidence_score, learning_method, created_at, updated_at
			) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), NOW())
		`, keycloakUserID, "default", pgWordID, uw.Familiarity,
			nullTimeString(lastReviewed), nullTimeString(nextReview),
			uw.ReviewCount, uw.CorrectCount, uw.IntervalDays, uw.EaseFactor,
			uw.MasteryLevel, uw.ConfidenceScore, uw.LearningMethod)
		
		if err != nil {
			return fmt.Errorf("failed to insert user_word: %w", err)
		}

		count++
		if count%500 == 0 {
			fmt.Printf("Migrated %d user-word relationships...\n", count)
		}
	}

	fmt.Printf("✅ Migrated %d user-word relationships (%d skipped)\n", count, skipped)
	return nil
}

func nullTimeString(s sql.NullString) interface{} {
	if !s.Valid || s.String == "" {
		return nil
	}
	return s.String
}