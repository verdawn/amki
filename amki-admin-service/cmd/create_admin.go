package main

import (
	"log"
	"golang.org/x/crypto/bcrypt"
	"amki-backend/database"
	"amki-backend/models"
)

func main() {
	// Initialize database
	database.InitDatabase()
	
	// Create default admin account
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte("admin123"), bcrypt.DefaultCost)
	if err != nil {
		log.Fatal("Failed to hash password:", err)
	}
	
	admin := models.Admin{
		Username: "admin",
		Email:    "admin@amki.com",
		Password: string(hashedPassword),
		Role:     "super_admin",
		IsActive: true,
	}
	
	if err := database.DB.Create(&admin).Error; err != nil {
		log.Fatal("Failed to create admin:", err)
	}
	
	log.Printf("Admin created successfully:")
	log.Printf("Username: admin")
	log.Printf("Password: admin123")
	log.Printf("Email: admin@amki.com")
	log.Printf("Role: super_admin")
}