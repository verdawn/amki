package database

import (
	"log"
	
	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"amki-backend/models"
)

var DB *gorm.DB

func InitDatabase() {
	var err error
	
	// Connect to SQLite database
	DB, err = gorm.Open(sqlite.Open("amki.db"), &gorm.Config{})
	if err != nil {
		log.Fatal("Failed to connect to database:", err)
	}
	
	// Auto migrate all models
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
	
	log.Println("Database initialized successfully")
}