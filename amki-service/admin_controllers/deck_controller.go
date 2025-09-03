package admin_controllers

import (
	"log"
	"net/http"
	"strconv"
	"time"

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

	keycloakUserID, _ := c.Get("user_id")
	orgID, _ := c.Get("org_id")

	deck := models.Deck{
		KeycloakUserID: keycloakUserID.(string),
		OrgID:          orgID.(string),
		Name:           req.Name,
		Description:    req.Description,
		IsPublic:       req.IsPublic,
	}

	if err := database.DB.Create(&deck).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create deck"})
		return
	}

	c.JSON(http.StatusCreated, deck)
}

// GetDecks returns all decks for the current user (own decks + added public decks)
func GetDecks(c *gin.Context) {
	userID, _ := c.Get("user_id")
	log.Printf("GetDecks called for user_id: %v", userID)

	// Get user's own decks
	var ownDecks []models.Deck
	if err := database.DB.Where("user_id = ?", userID).Find(&ownDecks).Error; err != nil {
		log.Printf("Error fetching own decks: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch own decks"})
		return
	}
	log.Printf("Found %d own decks for user %v", len(ownDecks), userID)

	// Get public decks added by user
	var userDecks []models.UserDeck
	if err := database.DB.Where("user_id = ?", userID).Preload("Deck").Preload("Deck.User").Find(&userDecks).Error; err != nil {
		log.Printf("Error fetching added decks: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch added decks"})
		return
	}
	log.Printf("Found %d user decks for user %v", len(userDecks), userID)

	// Combine results
	allDecks := make([]gin.H, 0, len(ownDecks)+len(userDecks))
	
	// Add own decks
	for _, deck := range ownDecks {
		// Get word count for this deck
		var wordCount int64
		database.DB.Table("deck_words").Where("deck_id = ?", deck.ID).Count(&wordCount)
		
		allDecks = append(allDecks, gin.H{
			"id":          deck.ID,
			"name":        deck.Name,
			"description": deck.Description,
			"is_public":   deck.IsPublic,
			"keycloak_user_id": deck.KeycloakUserID,
			"org_id":           deck.OrgID,
			"created_at":  deck.CreatedAt,
			"updated_at":  deck.UpdatedAt,
			"word_count":  wordCount,
			"is_own":      true,
			"original_creator": "",
		})
	}
	
	// Add public decks added by user
	for _, userDeck := range userDecks {
		// Get word count for this deck
		var wordCount int64
		database.DB.Table("deck_words").Where("deck_id = ?", userDeck.Deck.ID).Count(&wordCount)
		
		allDecks = append(allDecks, gin.H{
			"id":          userDeck.Deck.ID,
			"name":        userDeck.Deck.Name,
			"description": userDeck.Deck.Description,
			"is_public":   userDeck.Deck.IsPublic,
			"keycloak_user_id": userDeck.Deck.KeycloakUserID,
			"org_id":           userDeck.Deck.OrgID,
			"created_at":  userDeck.Deck.CreatedAt,
			"updated_at":  userDeck.Deck.UpdatedAt,
			"added_at":    userDeck.AddedAt,
			"word_count":  wordCount,
			"is_own":      false,
			"original_creator": "",
		})
	}

	c.JSON(http.StatusOK, allDecks)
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
	var isOwner bool = false
	var isAdded bool = false

	// Check if it's user's own deck
	if err := database.DB.Where("id = ? AND user_id = ?", deckID, userID).
		Preload("DeckWords").
		Preload("DeckWords.Word").
		Preload("DeckWords.Word.Synonyms").
		Preload("DeckWords.Word.Antonyms").
		Preload("DeckWords.Word.Derivatives").
		First(&deck).Error; err == nil {
		isOwner = true
	} else {
		// Check if it's a public deck added by user
		var userDeck models.UserDeck
		if err := database.DB.Where("user_id = ? AND deck_id = ?", userID, deckID).First(&userDeck).Error; err == nil {
			// User has added this public deck, load it
			if err := database.DB.Where("id = ? AND is_public = ?", deckID, true).
				Preload("DeckWords").
				Preload("DeckWords.Word").
				Preload("DeckWords.Word.Synonyms").
				Preload("DeckWords.Word.Antonyms").
				Preload("DeckWords.Word.Derivatives").
				Preload("User").
				First(&deck).Error; err != nil {
				c.JSON(http.StatusNotFound, gin.H{"error": "Deck not found"})
				return
			}
			isAdded = true
		} else {
			c.JSON(http.StatusNotFound, gin.H{"error": "Deck not found"})
			return
		}
	}

	response := gin.H{
		"id":          deck.ID,
		"name":        deck.Name,
		"description": deck.Description,
		"is_public":   deck.IsPublic,
		"keycloak_user_id": deck.KeycloakUserID,
		"org_id":           deck.OrgID,
		"created_at":  deck.CreatedAt,
		"updated_at":  deck.UpdatedAt,
		"deck_words":  deck.DeckWords,
		"is_owner":    isOwner,
		"is_added":    isAdded,
	}

	// TODO: Get original creator username from Keycloak if needed
	if isAdded {
		response["original_creator"] = ""
	}

	c.JSON(http.StatusOK, response)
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

// GetPublicDecks returns all public decks for users to copy
func GetPublicDecks(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "20"))
	search := c.Query("search")
	category := c.Query("category")

	offset := (page - 1) * limit

	query := database.DB.Model(&models.Deck{}).Where("is_public = ?", true)
	
	// Apply search filter
	if search != "" {
		query = query.Where("name LIKE ? OR description LIKE ?", "%"+search+"%", "%"+search+"%")
	}
	
	// Apply category filter if needed (could be added later)
	if category != "" {
		// TODO: Implement category filtering based on deck content
	}

	var total int64
	query.Count(&total)

	var decks []models.Deck
	if err := query.Preload("User").Preload("DeckWords.Word").
		Order("created_at DESC").
		Offset(offset).Limit(limit).Find(&decks).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch public decks"})
		return
	}

	// Add statistics for each deck
	var decksWithStats []gin.H
	for _, deck := range decks {
		// Get deck statistics (similar to admin API but for public view)
		wordCount := len(deck.DeckWords)
		var usageCount int64
		// Count how many users have added this public deck
		database.DB.Model(&models.UserDeck{}).Where("deck_id = ?", deck.ID).Count(&usageCount)

		deckWithStats := gin.H{
			"id":          deck.ID,
			"name":        deck.Name,
			"description": deck.Description,
			"is_public":   deck.IsPublic,
			"created_at":  deck.CreatedAt,
			"updated_at":  deck.UpdatedAt,
			"creator":     "", // TODO: Get creator from Keycloak
			"word_count":  wordCount,
			"usage_count": usageCount,
			"deck_words":  deck.DeckWords,
		}
		decksWithStats = append(decksWithStats, deckWithStats)
	}

	c.JSON(http.StatusOK, gin.H{
		"decks": decksWithStats,
		"total": total,
		"page":  page,
		"limit": limit,
	})
}

type CopyDeckRequest struct {
	Name        string `json:"name" binding:"required"`
	Description string `json:"description"`
}

// AddPublicDeckToUser adds a public deck to user's deck collection
func AddPublicDeckToUser(c *gin.Context) {
	userID, _ := c.Get("user_id")
	deckIDStr := c.Param("id")
	
	deckID, err := strconv.Atoi(deckIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid deck ID"})
		return
	}

	// Verify the deck is public
	var publicDeck models.Deck
	if err := database.DB.Preload("User").Where("id = ? AND is_public = ?", deckID, true).First(&publicDeck).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Public deck not found"})
		return
	}

	// Check if user already added this deck
	var existingUserDeck models.UserDeck
	if err := database.DB.Where("user_id = ? AND deck_id = ?", userID, deckID).First(&existingUserDeck).Error; err == nil {
		c.JSON(http.StatusConflict, gin.H{"error": "Deck already added to your collection"})
		return
	}

	// Add deck to user's collection
	keycloakUserID, _ := c.Get("user_id")
	orgID, _ := c.Get("org_id")
	
	userDeck := models.UserDeck{
		KeycloakUserID: keycloakUserID.(string),
		OrgID:          orgID.(string),
		DeckID:         uint(deckID),
		AddedAt:        time.Now(),
	}

	if err := database.DB.Create(&userDeck).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to add deck to collection"})
		return
	}

	// Get all words from the deck
	var deckWords []models.DeckWord
	if err := database.DB.Where("deck_id = ?", deckID).Find(&deckWords).Error; err != nil {
		log.Printf("Failed to fetch deck words: %v", err)
	} else {
		// Add each word to user's word collection if not already exists
		for _, deckWord := range deckWords {
			var existingUserWord models.UserWord
			if err := database.DB.Where("keycloak_user_id = ? AND org_id = ? AND word_id = ?", keycloakUserID, orgID, deckWord.WordID).First(&existingUserWord).Error; err != nil {
				// Word doesn't exist for this user, add it
				now := time.Now()
				userWord := models.UserWord{
					KeycloakUserID: keycloakUserID.(string),
					OrgID:          orgID.(string),
					WordID:         deckWord.WordID,
					Familiarity: 0,
					NextReview:  &now,
					ReviewCount: 0,
					CreatedAt:   now,
					UpdatedAt:   now,
				}
				if err := database.DB.Create(&userWord).Error; err != nil {
					log.Printf("Failed to add word %d to user %d: %v", deckWord.WordID, userID, err)
				}
			}
		}
	}

	// Get word count for response
	var wordCount int64
	database.DB.Model(&models.DeckWord{}).Where("deck_id = ?", deckID).Count(&wordCount)

	c.JSON(http.StatusCreated, gin.H{
		"message": "Deck added to your collection successfully",
		"deck": gin.H{
			"id":               publicDeck.ID,
			"name":             publicDeck.Name,
			"description":      publicDeck.Description,
			"word_count":       wordCount,
			"original_creator": "", // TODO: Get creator from Keycloak
			"added_at":         userDeck.AddedAt,
		},
	})
}

// RemovePublicDeckFromUser removes a public deck from user's collection
func RemovePublicDeckFromUser(c *gin.Context) {
	userID, _ := c.Get("user_id")
	deckIDStr := c.Param("id")
	
	deckID, err := strconv.Atoi(deckIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid deck ID"})
		return
	}

	// Remove deck from user's collection
	if err := database.DB.Where("user_id = ? AND deck_id = ?", userID, deckID).Delete(&models.UserDeck{}).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Deck not found in your collection"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Deck removed from your collection successfully"})
}