package admin_controllers

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"amki-backend/models"
	"amki-backend/database"
	"amki-backend/services"
)

// GetDueWords returns words that are due for review
func GetDueWords(c *gin.Context) {
	userIDInterface, _ := c.Get("user_id")
	userID, ok := userIDInterface.(string)
	if !ok || userID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "User ID not found"})
		return
	}
	
	var userWords []models.UserWord
	if err := database.DB.Where("keycloak_user_id = ?", userID).
		Preload("Word").
		Preload("Word.Synonyms").
		Preload("Word.Antonyms").
		Preload("Word.Derivatives").
		Find(&userWords).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch words"})
		return
	}

	// Convert to service format
	var progressList []services.UserWordProgress
	for _, userWord := range userWords {
		progressList = append(progressList, services.UserWordProgress{
			ID:             userWord.ID,
			KeycloakUserID: userWord.KeycloakUserID,
			OrgID:          userWord.OrgID,
			WordID:         userWord.WordID,
			Familiarity:  userWord.Familiarity,
			LastReviewed: userWord.LastReviewed,
			NextReview:   userWord.NextReview,
			ReviewCount:  userWord.ReviewCount,
			CorrectCount: userWord.CorrectCount,
			CreatedAt:    userWord.CreatedAt,
		})
	}

	// TODO: Fix spaced repetition service to use string userID
	// Temporary workaround - return user words directly
	var words []models.Word
	if err := database.DB.Joins("JOIN user_words ON words.id = user_words.word_id").
		Where("user_words.keycloak_user_id = ?", userID).
		Limit(20).Find(&words).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get words"})
		return
	}
	
	// Convert words to response format
	var wordsToStudy []WordResponse
	for _, word := range words {
		var userWord models.UserWord
		database.DB.Where("keycloak_user_id = ? AND word_id = ?", userID, word.ID).First(&userWord)
		
		response := WordResponse{
			Word: word,
		}
		if userWord.ID != 0 {
			response.UserProgress = &userWord
		}
		wordsToStudy = append(wordsToStudy, response)
	}

	c.JSON(http.StatusOK, wordsToStudy)
}

// GetStudyStats returns study statistics for the user
func GetStudyStats(c *gin.Context) {
	userIDInterface, _ := c.Get("user_id")
	userID, ok := userIDInterface.(string)
	if !ok || userID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "User ID not found"})
		return
	}
	
	var userWords []models.UserWord
	if err := database.DB.Where("keycloak_user_id = ?", userID).Find(&userWords).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch words"})
		return
	}

	// Convert to service format
	var progressList []services.UserWordProgress
	for _, userWord := range userWords {
		progressList = append(progressList, services.UserWordProgress{
			ID:             userWord.ID,
			KeycloakUserID: userWord.KeycloakUserID,
			OrgID:          userWord.OrgID,
			WordID:         userWord.WordID,
			Familiarity:  userWord.Familiarity,
			LastReviewed: userWord.LastReviewed,
			NextReview:   userWord.NextReview,
			ReviewCount:  userWord.ReviewCount,
			CorrectCount: userWord.CorrectCount,
			CreatedAt:    userWord.CreatedAt,
		})
	}

	spacedRepetition := services.NewSpacedRepetitionService()
	
	// Calculate statistics
	retentionRate := spacedRepetition.CalculateRetentionRate(progressList)
	// TODO: Fix spaced repetition service to use string userID
	// dueWords, _ := spacedRepetition.GetDueWords(userID.(uint), 100)
	var dueWordsCount int64
	database.DB.Model(&models.UserWord{}).Where("keycloak_user_id = ? AND next_review <= ?", userID, time.Now()).Count(&dueWordsCount)
	
	// Count words by familiarity level
	familiarityStats := make(map[int]int)
	totalWords := len(userWords)
	masteredWords := 0
	
	for _, userWord := range userWords {
		familiarityStats[userWord.Familiarity]++
		if userWord.Familiarity >= 5 {
			masteredWords++
		}
	}
	
	// Count recent activity (last 7 days)
	weekAgo := time.Now().AddDate(0, 0, -7)
	var recentSessions []models.StudySession
	database.DB.Where("keycloak_user_id = ? AND started_at >= ?", userID, weekAgo).Find(&recentSessions)
	
	weeklyStats := gin.H{
		"sessions": len(recentSessions),
		"words_studied": 0,
		"correct_answers": 0,
	}
	
	for _, session := range recentSessions {
		weeklyStats["words_studied"] = weeklyStats["words_studied"].(int) + session.WordsStudied
		weeklyStats["correct_answers"] = weeklyStats["correct_answers"].(int) + session.CorrectAnswers
	}

	c.JSON(http.StatusOK, gin.H{
		"total_words": totalWords,
		"mastered_words": masteredWords,
		"due_words": int(dueWordsCount),
		"retention_rate": retentionRate,
		"familiarity_distribution": familiarityStats,
		"weekly_stats": weeklyStats,
	})
}

// StartStudySession creates a new study session
func StartStudySession(c *gin.Context) {
	userIDInterface, _ := c.Get("user_id")
	userID, ok := userIDInterface.(string)
	if !ok || userID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "User ID not found"})
		return
	}
	
	var req struct {
		DeckID uint   `json:"deck_id"`
		Mode   string `json:"mode" binding:"required,oneof=korean english"`
	}
	
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Create study session
	// TODO: Fix StudySession model to use keycloak_user_id instead of UserID
	session := models.StudySession{
		UserID:    0, // Temporary workaround
		DeckID:    req.DeckID,
		Mode:      req.Mode,
		StartedAt: time.Now(),
	}

	if err := database.DB.Create(&session).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create study session"})
		return
	}

	c.JSON(http.StatusCreated, session)
}

// CompleteStudySession completes a study session
func CompleteStudySession(c *gin.Context) {
	userIDInterface, _ := c.Get("user_id")
	userID, ok := userIDInterface.(string)
	if !ok || userID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "User ID not found"})
		return
	}
	sessionID := c.Param("id")
	
	var req struct {
		WordsStudied   int `json:"words_studied"`
		CorrectAnswers int `json:"correct_answers"`
	}
	
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Find the session
	var session models.StudySession
	if err := database.DB.Where("id = ? AND keycloak_user_id = ?", sessionID, userID).First(&session).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Study session not found"})
		return
	}

	// Update session
	now := time.Now()
	session.CompletedAt = &now
	session.WordsStudied = req.WordsStudied
	session.CorrectAnswers = req.CorrectAnswers
	session.SessionDuration = int(now.Sub(session.StartedAt).Seconds())

	if err := database.DB.Save(&session).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to complete study session"})
		return
	}

	c.JSON(http.StatusOK, session)
}