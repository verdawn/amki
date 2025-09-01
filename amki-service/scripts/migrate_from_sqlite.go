package main

import (
	"database/sql"
	"fmt"
	"log"
	"os"
	"strings"
	"time"

	_ "github.com/mattn/go-sqlite3"
	"github.com/lib/pq"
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

	// Migrate Users
	if err := migrateUsers(sqliteDB, pgDB); err != nil {
		log.Fatal("Failed to migrate users:", err)
	}

	// Migrate Words
	if err := migrateWords(sqliteDB, pgDB); err != nil {
		log.Fatal("Failed to migrate words:", err)
	}

	// Migrate UserWords
	if err := migrateUserWords(sqliteDB, pgDB); err != nil {
		log.Fatal("Failed to migrate user words:", err)
	}

	fmt.Println("✅ Migration completed successfully!")
}

func migrateUsers(sqliteDB, pgDB *sql.DB) error {
	fmt.Println("📊 Migrating users...")
	
	// Get users from SQLite
	rows, err := sqliteDB.Query("SELECT id, username, email FROM users")
	if err != nil {
		return fmt.Errorf("failed to query SQLite users: %w", err)
	}
	defer rows.Close()

	var users []SQLiteUser
	for rows.Next() {
		var user SQLiteUser
		if err := rows.Scan(&user.ID, &user.Username, &user.Email); err != nil {
			return fmt.Errorf("failed to scan user: %w", err)
		}
		users = append(users, user)
	}

	fmt.Printf("Found %d users in SQLite\n", len(users))

	// Map usernames to Keycloak user IDs (UUID format)
	userMapping := map[string]string{
		"kyusik.shin": "7b1a57f8-54d7-4bdc-b16e-11e5fa63a5c2", // From JWT sub claim
	}

	// Insert users into PostgreSQL users table (for reference)
	for _, user := range users {
		keycloakUserID, exists := userMapping[user.Username]
		if !exists {
			// Generate a UUID for unknown users (you may want to handle this differently)
			keycloakUserID = fmt.Sprintf("00000000-0000-0000-0000-%012d", user.ID)
		}

		// Check if user already exists
		var count int
		err = pgDB.QueryRow("SELECT COUNT(*) FROM users WHERE email = $1", user.Email).Scan(&count)
		if err != nil {
			return fmt.Errorf("failed to check existing user: %w", err)
		}

		if count == 0 {
			_, err = pgDB.Exec(`
				INSERT INTO users (keycloak_user_id, org_id, username, email, name, is_active, created_at) 
				VALUES ($1, $2, $3, $4, $5, $6, $7)
			`, keycloakUserID, "default", user.Username, user.Email, user.Username, true, time.Now())
			
			if err != nil {
				return fmt.Errorf("failed to insert user %s: %w", user.Username, err)
			}
			fmt.Printf("✅ Migrated user: %s -> %s\n", user.Username, keycloakUserID)
		} else {
			fmt.Printf("⚠️  User %s already exists, skipping\n", user.Username)
		}
	}

	return nil
}

func migrateWords(sqliteDB, pgDB *sql.DB) error {
	fmt.Println("📚 Migrating words...")
	
	// Get words from SQLite
	rows, err := sqliteDB.Query(`
		SELECT id, word, korean_def, english_def, pronunciation, etymology, status, error_message, created_at, updated_at 
		FROM words
	`)
	if err != nil {
		return fmt.Errorf("failed to query SQLite words: %w", err)
	}
	defer rows.Close()

	var words []SQLiteWord
	for rows.Next() {
		var word SQLiteWord
		var koreanDef, englishDef, pronunciation, etymology, errorMessage sql.NullString
		
		if err := rows.Scan(
			&word.ID, &word.Word, &koreanDef, &englishDef, 
			&pronunciation, &etymology, &word.Status, &errorMessage,
			&word.CreatedAt, &word.UpdatedAt,
		); err != nil {
			return fmt.Errorf("failed to scan word: %w", err)
		}
		
		if koreanDef.Valid {
			word.KoreanDef = koreanDef.String
		}
		if englishDef.Valid {
			word.EnglishDef = englishDef.String
		}
		if pronunciation.Valid {
			word.Pronunciation = pronunciation.String
		}
		if etymology.Valid {
			word.Etymology = etymology.String
		}
		if errorMessage.Valid {
			word.ErrorMessage = errorMessage.String
		}
		
		words = append(words, word)
	}

	fmt.Printf("Found %d words in SQLite\n", len(words))

	// Insert words into PostgreSQL
	for _, word := range words {
		// Check if word already exists
		var count int
		err = pgDB.QueryRow("SELECT COUNT(*) FROM words WHERE word = $1", word.Word).Scan(&count)
		if err != nil {
			return fmt.Errorf("failed to check existing word: %w", err)
		}

		if count == 0 {
			_, err = pgDB.Exec(`
				INSERT INTO words (org_id, word, korean_def, english_def, pronunciation, etymology, status, error_message, created_at, updated_at) 
				VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
			`, "default", word.Word, nullString(word.KoreanDef), nullString(word.EnglishDef),
				nullString(word.Pronunciation), nullString(word.Etymology), 
				word.Status, nullString(word.ErrorMessage), word.CreatedAt, word.UpdatedAt)
			
			if err != nil {
				return fmt.Errorf("failed to insert word %s: %w", word.Word, err)
			}
		}
	}

	fmt.Printf("✅ Migrated %d words\n", len(words))
	return nil
}

func migrateUserWords(sqliteDB, pgDB *sql.DB) error {
	fmt.Println("🔗 Migrating user-word relationships...")
	
	// Get user-words from SQLite with user info
	rows, err := sqliteDB.Query(`
		SELECT uw.*, u.username 
		FROM user_words uw 
		JOIN users u ON uw.user_id = u.id
	`)
	if err != nil {
		return fmt.Errorf("failed to query SQLite user_words: %w", err)
	}
	defer rows.Close()

	userMapping := map[string]string{
		"kyusik.shin": "7b1a57f8-54d7-4bdc-b16e-11e5fa63a5c2", // From JWT sub claim
	}

	count := 0
	for rows.Next() {
		var uw SQLiteUserWord
		var username string
		var lastReviewed, nextReview, createdAt, updatedAt sql.NullString
		
		if err := rows.Scan(
			&uw.ID, &uw.UserID, &uw.WordID, &uw.Familiarity,
			&lastReviewed, &nextReview, &uw.ReviewCount, &uw.CorrectCount,
			&uw.IntervalDays, &uw.EaseFactor, &uw.MasteryLevel, &uw.ConfidenceScore,
			&uw.LearningMethod, &createdAt, &updatedAt, &username,
		); err != nil {
			return fmt.Errorf("failed to scan user_word: %w", err)
		}

		if lastReviewed.Valid {
			uw.LastReviewed = &lastReviewed.String
		}
		if nextReview.Valid {
			uw.NextReview = &nextReview.String
		}
		if createdAt.Valid {
			uw.CreatedAt = createdAt.String
		}
		if updatedAt.Valid {
			uw.UpdatedAt = updatedAt.String
		}

		// Map username to Keycloak user ID
		keycloakUserID, exists := userMapping[username]
		if !exists {
			// Generate a UUID for unknown users
			keycloakUserID = fmt.Sprintf("00000000-0000-0000-0000-%012d", uw.UserID)
		}

		// Get PostgreSQL word ID
		var pgWordID int
		err = pgDB.QueryRow("SELECT id FROM words WHERE word = (SELECT word FROM words WHERE id = $1)", uw.WordID).Scan(&pgWordID)
		if err != nil {
			// Try direct lookup by old ID
			err = pgDB.QueryRow("SELECT id FROM words LIMIT 1 OFFSET $1", uw.WordID-1).Scan(&pgWordID)
			if err != nil {
				fmt.Printf("⚠️  Skipping user_word for missing word ID %d\n", uw.WordID)
				continue
			}
		}

		// Insert into PostgreSQL user_words
		_, err = pgDB.Exec(`
			INSERT INTO user_words (
				keycloak_user_id, org_id, word_id, familiarity, last_reviewed, next_review,
				review_count, correct_count, interval_days, ease_factor, mastery_level,
				confidence_score, learning_method, created_at, updated_at
			) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
		`, keycloakUserID, "default", pgWordID, uw.Familiarity,
			nullTimeString(uw.LastReviewed), nullTimeString(uw.NextReview),
			uw.ReviewCount, uw.CorrectCount, uw.IntervalDays, uw.EaseFactor,
			uw.MasteryLevel, uw.ConfidenceScore, uw.LearningMethod,
			uw.CreatedAt, uw.UpdatedAt)
		
		if err != nil {
			if !strings.Contains(err.Error(), "duplicate key") {
				return fmt.Errorf("failed to insert user_word for user %s: %w", username, err)
			}
		}

		count++
		if count%500 == 0 {
			fmt.Printf("Migrated %d user-word relationships...\n", count)
		}
	}

	fmt.Printf("✅ Migrated %d user-word relationships\n", count)
	return nil
}

func nullString(s string) sql.NullString {
	if s == "" {
		return sql.NullString{Valid: false}
	}
	return sql.NullString{String: s, Valid: true}
}

func nullTimeString(s *string) sql.NullString {
	if s == nil || *s == "" {
		return sql.NullString{Valid: false}
	}
	return sql.NullString{String: *s, Valid: true}
}