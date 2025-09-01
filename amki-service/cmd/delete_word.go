package main

import (
	"log"
	"os"
	"amki-backend/database"
)

func main() {
	if len(os.Args) < 2 {
		log.Fatal("Usage: go run delete_word.go <word>")
	}
	
	word := os.Args[1]
	
	// Initialize database
	database.InitDatabase()
	
	// Delete word and related data
	result := database.DB.Exec("DELETE FROM synonyms WHERE word_id IN (SELECT id FROM words WHERE word = ?)", word)
	log.Printf("Deleted synonyms: %d rows affected", result.RowsAffected)
	
	result = database.DB.Exec("DELETE FROM antonyms WHERE word_id IN (SELECT id FROM words WHERE word = ?)", word)
	log.Printf("Deleted antonyms: %d rows affected", result.RowsAffected)
	
	result = database.DB.Exec("DELETE FROM derivatives WHERE word_id IN (SELECT id FROM words WHERE word = ?)", word)
	log.Printf("Deleted derivatives: %d rows affected", result.RowsAffected)
	
	result = database.DB.Exec("DELETE FROM user_words WHERE word_id IN (SELECT id FROM words WHERE word = ?)", word)
	log.Printf("Deleted user_words: %d rows affected", result.RowsAffected)
	
	result = database.DB.Exec("DELETE FROM words WHERE word = ?", word)
	log.Printf("Deleted word '%s': %d rows affected", word, result.RowsAffected)
	
	log.Printf("Successfully deleted word '%s' and all related data", word)
}