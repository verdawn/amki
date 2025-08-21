package controllers

import (
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"amki-backend/models"
	"amki-backend/database"
)

type CreateDeckRequest struct {
	Name        string `json:"name" binding:"required"`
	Description string `json:"description"`
	IsPublic    bool   `json:"is_public"`
}

type AddWordToDeckRequest struct {
	WordID uint `json:"word_id" binding:"required"`
}

// CreateDeck creates a new deck for the user
func CreateDeck(c *gin.Context) {
	var req CreateDeckRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	userID, _ := c.Get("user_id")

	deck := models.Deck{
		UserID:      userID.(uint),
		Name:        req.Name,
		Description: req.Description,
		IsPublic:    req.IsPublic,
	}

	if err := database.DB.Create(&deck).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create deck"})
		return
	}

	c.JSON(http.StatusCreated, deck)
}

// GetDecks returns all decks for the current user
func GetDecks(c *gin.Context) {
	userID, _ := c.Get("user_id")

	var decks []models.Deck
	if err := database.DB.Where("user_id = ?", userID).Find(&decks).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch decks"})
		return
	}

	c.JSON(http.StatusOK, decks)
}

// GetDeck returns a specific deck with its words
func GetDeck(c *gin.Context) {
	userID, _ := c.Get("user_id")
	deckIDStr := c.Param("id")
	
	deckID, err := strconv.Atoi(deckIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid deck ID"})
		return
	}

	var deck models.Deck
	if err := database.DB.Where("id = ? AND user_id = ?", deckID, userID).
		Preload("DeckWords").
		Preload("DeckWords.Word").
		Preload("DeckWords.Word.Synonyms").
		Preload("DeckWords.Word.Antonyms").
		Preload("DeckWords.Word.Derivatives").
		First(&deck).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Deck not found"})
		return
	}

	c.JSON(http.StatusOK, deck)
}

// AddWordToDeck adds a word to a deck
func AddWordToDeck(c *gin.Context) {
	userID, _ := c.Get("user_id")
	deckIDStr := c.Param("id")
	
	deckID, err := strconv.Atoi(deckIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid deck ID"})
		return
	}

	var req AddWordToDeckRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Verify deck belongs to user
	var deck models.Deck
	if err := database.DB.Where("id = ? AND user_id = ?", deckID, userID).First(&deck).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Deck not found"})
		return
	}

	// Check if word exists
	var word models.Word
	if err := database.DB.Where("id = ?", req.WordID).First(&word).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Word not found"})
		return
	}

	// Check if word is already in deck
	var existingDeckWord models.DeckWord
	if err := database.DB.Where("deck_id = ? AND word_id = ?", deckID, req.WordID).First(&existingDeckWord).Error; err == nil {
		c.JSON(http.StatusConflict, gin.H{"error": "Word already in deck"})
		return
	}

	// Add word to deck
	deckWord := models.DeckWord{
		DeckID: uint(deckID),
		WordID: req.WordID,
	}

	if err := database.DB.Create(&deckWord).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to add word to deck"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{"message": "Word added to deck successfully"})
}

// RemoveWordFromDeck removes a word from a deck
func RemoveWordFromDeck(c *gin.Context) {
	userID, _ := c.Get("user_id")
	deckIDStr := c.Param("id")
	wordIDStr := c.Param("word_id")
	
	deckID, err := strconv.Atoi(deckIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid deck ID"})
		return
	}

	wordID, err := strconv.Atoi(wordIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid word ID"})
		return
	}

	// Verify deck belongs to user
	var deck models.Deck
	if err := database.DB.Where("id = ? AND user_id = ?", deckID, userID).First(&deck).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Deck not found"})
		return
	}

	// Remove word from deck
	if err := database.DB.Where("deck_id = ? AND word_id = ?", deckID, wordID).Delete(&models.DeckWord{}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to remove word from deck"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Word removed from deck successfully"})
}

// DeleteDeck deletes a deck
func DeleteDeck(c *gin.Context) {
	userID, _ := c.Get("user_id")
	deckIDStr := c.Param("id")
	
	deckID, err := strconv.Atoi(deckIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid deck ID"})
		return
	}

	// Verify deck belongs to user and delete it
	if err := database.DB.Where("id = ? AND user_id = ?", deckID, userID).Delete(&models.Deck{}).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Deck not found"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Deck deleted successfully"})
}