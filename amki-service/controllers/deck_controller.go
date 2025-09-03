package controllers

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
	keycloakUserID, _ := c.Get("user_id")
	orgID, _ := c.Get("org_id")
	log.Printf("GetDecks called for keycloak_user_id: %v", keycloakUserID)

	// Get user's own decks
	var ownDecks []models.Deck
	if err := database.DB.Where("keycloak_user_id = ? AND org_id = ?", keycloakUserID, orgID).Find(&ownDecks).Error; err != nil {
		log.Printf("Error fetching own decks: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch own decks"})
		return
	}
	log.Printf("Found %d own decks for user %v", len(ownDecks), keycloakUserID)

	// Get public decks added by user
	var userDecks []models.UserDeck
	if err := database.DB.Where("keycloak_user_id = ? AND org_id = ?", keycloakUserID, orgID).Preload("Deck").Find(&userDecks).Error; err != nil {
		log.Printf("Error fetching added decks: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch added decks"})
		return
	}
	log.Printf("Found %d user decks for user %v", len(userDecks), keycloakUserID)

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
	keycloakUserID, _ := c.Get("user_id")
	orgID, _ := c.Get("org_id")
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
	if err := database.DB.Where("id = ? AND keycloak_user_id = ? AND org_id = ?", deckID, keycloakUserID, orgID).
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
		if err := database.DB.Where("keycloak_user_id = ? AND deck_id = ? AND org_id = ?", keycloakUserID, deckID, orgID).First(&userDeck).Error; err == nil {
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
	keycloakUserID, _ := c.Get("user_id")
	orgID, _ := c.Get("org_id")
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
	if err := database.DB.Where("id = ? AND keycloak_user_id = ? AND org_id = ?", deckID, keycloakUserID, orgID).First(&deck).Error; err != nil {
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
	keycloakUserID, _ := c.Get("user_id")
	orgID, _ := c.Get("org_id")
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
	if err := database.DB.Where("id = ? AND keycloak_user_id = ? AND org_id = ?", deckID, keycloakUserID, orgID).First(&deck).Error; err != nil {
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
	keycloakUserID, _ := c.Get("user_id")
	orgID, _ := c.Get("org_id")
	deckIDStr := c.Param("id")
	
	deckID, err := strconv.Atoi(deckIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid deck ID"})
		return
	}

	// Verify deck belongs to user and delete it
	if err := database.DB.Where("id = ? AND keycloak_user_id = ? AND org_id = ?", deckID, keycloakUserID, orgID).Delete(&models.Deck{}).Error; err != nil {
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

	offset := (page - 1) * limit

	// Only show public decks (created by admin)
	query := database.DB.Model(&models.Deck{}).Where("is_public = ?", true)
	
	// Apply search filter
	if search != "" {
		query = query.Where("name LIKE ? OR description LIKE ?", "%"+search+"%", "%"+search+"%")
	}

	var total int64
	query.Count(&total)

	var decks []models.Deck
	if err := query.Order("created_at DESC").
		Offset(offset).Limit(limit).Find(&decks).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch public decks"})
		return
	}

	// Return simple deck info for users
	var publicDecks []gin.H
	for _, deck := range decks {
		// Get word count for this deck
		var wordCount int64
		database.DB.Model(&models.DeckWord{}).Where("deck_id = ?", deck.ID).Count(&wordCount)
		
		// Count how many users have copied this public deck
		var usageCount int64
		database.DB.Model(&models.UserDeck{}).Where("deck_id = ?", deck.ID).Count(&usageCount)

		publicDeck := gin.H{
			"id":          deck.ID,
			"name":        deck.Name,
			"description": deck.Description,
			"word_count":  wordCount,
			"usage_count": usageCount,
			"created_at":  deck.CreatedAt,
		}
		publicDecks = append(publicDecks, publicDeck)
	}

	c.JSON(http.StatusOK, gin.H{
		"decks": publicDecks,
		"total": total,
		"page":  page,
		"limit": limit,
	})
}

type CopyDeckRequest struct {
	Name        string `json:"name" binding:"required"`
	Description string `json:"description"`
}

// AddPublicDeckToUser copies a public deck to user's personal deck collection
func AddPublicDeckToUser(c *gin.Context) {
	keycloakUserID, _ := c.Get("user_id")
	orgID, _ := c.Get("org_id")
	deckIDStr := c.Param("id")
	
	deckID, err := strconv.Atoi(deckIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid deck ID"})
		return
	}

	// Verify the deck is public
	var publicDeck models.Deck
	if err := database.DB.Where("id = ? AND is_public = ?", deckID, true).First(&publicDeck).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Public deck not found"})
		return
	}

	// Get custom name/description from request (optional)
	var req CopyDeckRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		// If no custom name provided, use original name
		req.Name = publicDeck.Name + " (Copy)"
		req.Description = publicDeck.Description
	}

	// Create a new personal deck for the user
	newDeck := models.Deck{
		KeycloakUserID: keycloakUserID.(string),
		OrgID:         orgID.(string),
		Name:          req.Name,
		Description:   req.Description,
		IsPublic:      false, // User's deck is always private
		CreatedAt:     time.Now(),
		UpdatedAt:     time.Now(),
	}

	// Create the new deck
	if err := database.DB.Create(&newDeck).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create personal deck"})
		return
	}

	// Copy all words from public deck to the new personal deck
	var publicDeckWords []models.DeckWord
	if err := database.DB.Where("deck_id = ?", deckID).Find(&publicDeckWords).Error; err != nil {
		log.Printf("Failed to fetch public deck words: %v", err)
	} else {
		// Prepare word IDs for batch operations
		wordIDs := make([]uint, len(publicDeckWords))
		for i, publicWord := range publicDeckWords {
			wordIDs[i] = publicWord.WordID
		}

		// Get existing user words in one query to avoid N+1 problem
		var existingUserWords []models.UserWord
		if len(wordIDs) > 0 {
			database.DB.Where("keycloak_user_id = ? AND org_id = ? AND word_id IN ?", keycloakUserID, orgID, wordIDs).Find(&existingUserWords)
		}
		
		// Create a map of existing user word IDs for quick lookup
		existingWordMap := make(map[uint]bool)
		for _, userWord := range existingUserWords {
			existingWordMap[userWord.WordID] = true
		}

		// Prepare batch operations
		var newDeckWords []models.DeckWord
		var newUserWords []models.UserWord
		now := time.Now()

		// Copy each word to the new deck and prepare user words
		for _, publicWord := range publicDeckWords {
			// Add to deck
			newDeckWord := models.DeckWord{
				DeckID:    newDeck.ID,
				WordID:    publicWord.WordID,
				Order:     publicWord.Order,
				CreatedAt: now,
			}
			newDeckWords = append(newDeckWords, newDeckWord)

			// Add to user collection only if not already exists
			if !existingWordMap[publicWord.WordID] {
				userWord := models.UserWord{
					KeycloakUserID: keycloakUserID.(string),
					OrgID:          orgID.(string),
					WordID:         publicWord.WordID,
					Familiarity:    0,
					NextReview:     &now,
					ReviewCount:    0,
					CreatedAt:      now,
					UpdatedAt:      now,
				}
				newUserWords = append(newUserWords, userWord)
			}
		}

		// Batch insert deck words
		if len(newDeckWords) > 0 {
			if err := database.DB.Create(&newDeckWords).Error; err != nil {
				log.Printf("Failed to copy words to new deck: %v", err)
			}
		}

		// Batch insert new user words
		if len(newUserWords) > 0 {
			if err := database.DB.Create(&newUserWords).Error; err != nil {
				log.Printf("Failed to add words to user collection: %v", err)
			}
		}
	}

	// Get word count for response
	var wordCount int64
	database.DB.Model(&models.DeckWord{}).Where("deck_id = ?", newDeck.ID).Count(&wordCount)

	c.JSON(http.StatusCreated, gin.H{
		"message": "Public deck copied to your personal collection successfully",
		"deck": gin.H{
			"id":               newDeck.ID,
			"name":             newDeck.Name,
			"description":      newDeck.Description,
			"word_count":       wordCount,
			"is_public":        false,
			"original_deck_id": publicDeck.ID,
			"created_at":       newDeck.CreatedAt,
		},
	})
}

// RemovePublicDeckFromUser removes a public deck from user's collection
func RemovePublicDeckFromUser(c *gin.Context) {
	keycloakUserID, _ := c.Get("user_id")
	orgID, _ := c.Get("org_id")
	deckIDStr := c.Param("id")
	
	deckID, err := strconv.Atoi(deckIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid deck ID"})
		return
	}

	// Remove deck from user's collection
	if err := database.DB.Where("keycloak_user_id = ? AND deck_id = ? AND org_id = ?", keycloakUserID, deckID, orgID).Delete(&models.UserDeck{}).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Deck not found in your collection"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Deck removed from your collection successfully"})
}