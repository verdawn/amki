package database

import (
	"log"
	"os"
	
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	// "amki-backend/models" // temporarily commented out
)

var DB *gorm.DB

func InitDatabase() {
	var err error
	
	// Get PostgreSQL connection string from environment
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		dbURL = "host=localhost port=5433 user=amki_admin_service dbname=amki_main password=amki_admin_service_2025 sslmode=disable TimeZone=Asia/Seoul"
	}
	
	// Connect to PostgreSQL database
	DB, err = gorm.Open(postgres.Open(dbURL), &gorm.Config{})
	if err != nil {
		log.Fatal("Failed to connect to PostgreSQL database:", err)
	}
	
	// Auto migrate all models - temporarily disabled for PostgreSQL migration
	/*
	err = DB.AutoMigrate(
		&models.User{},
		&models.Word{},
		&models.UserWord{},
		&models.Deck{},
		&models.DeckWord{},
		&models.UserDeck{},
		&models.Synonym{},
		&models.Antonym{},
		&models.Derivative{},
		&models.StudySession{},
		&models.Admin{},
	)
	
	if err != nil {
		log.Fatal("Failed to auto migrate:", err)
	}
	*/
	
	log.Println("Database initialized successfully")
}