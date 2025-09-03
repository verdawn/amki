package controllers

import (
	"net/http"
	"strconv"
	"time"

	"amki-backend/database"
	"amki-backend/models"
	"amki-backend/services"
	"github.com/gin-gonic/gin"
)

// EnhancedStudyController handles enhanced study sessions with improved spaced repetition
type EnhancedStudyController struct {
	spacedRepetitionService *services.EnhancedSpacedRepetitionService
}

// NewEnhancedStudyController creates a new enhanced study controller
func NewEnhancedStudyController() *EnhancedStudyController {
	return &EnhancedStudyController{
		spacedRepetitionService: services.NewEnhancedSpacedRepetitionService(),
	}
}

// GetDueWords returns words that are due for review
func (sc *EnhancedStudyController) GetDueWords(c *gin.Context) {
	userIDInterface, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	userID, ok := userIDInterface.(string)
	if !ok || userID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	orgID, _ := c.Get("org_id")
	
	// Get limit from query params (default 20)
	limitStr := c.DefaultQuery("limit", "20")
	limit, err := strconv.Atoi(limitStr)
	if err != nil || limit < 1 {
		limit = 20
	}

	// Use regular database query instead of enhanced service for now
	var userWords []models.UserWord
	err = database.DB.Where("keycloak_user_id = ? AND org_id = ? AND next_review <= ?", userID, orgID, time.Now()).
		Preload("Word").
		Limit(limit).
		Find(&userWords).Error
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get due words", "details": err.Error()})
		return
	}

	// Format response similar to regular study controller
	var words []gin.H
	for _, userWord := range userWords {
		words = append(words, gin.H{
			"id":          userWord.Word.ID,
			"word":        userWord.Word.Word,
			"korean_def":  userWord.Word.KoreanDef,
			"english_def": userWord.Word.EnglishDef,
			"due_date":    userWord.NextReview,
			"familiarity": userWord.Familiarity,
		})
	}

	c.JSON(http.StatusOK, gin.H{
		"words":     words,
		"count":     len(words),
		"limit":     limit,
		"total_due": len(userWords),
	})
}

// SubmitStudyResult processes a study session result
func (sc *EnhancedStudyController) SubmitStudyResult(c *gin.Context) {
	userID, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	var request struct {
		WordID       uint   `json:"word_id" binding:"required"`
		IsCorrect    bool   `json:"is_correct"`
		Confidence   int    `json:"confidence" binding:"min=1,max=5"`
		StudyMode    string `json:"study_mode" binding:"required"`
		ResponseTime int    `json:"response_time"` // milliseconds
	}

	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid request", "details": err.Error()})
		return
	}

	// Get org_id from context
	orgID, _ := c.Get("org_id")
	
	// Convert to service request
	studyRequest := services.StudySessionRequest{
		KeycloakUserID: userID.(string),
		OrgID:          orgID.(string),
		WordID:         request.WordID,
		IsCorrect:    request.IsCorrect,
		Confidence:   request.Confidence,
		StudyMode:    request.StudyMode,
		ResponseTime: time.Duration(request.ResponseTime) * time.Millisecond,
	}

	response, err := sc.spacedRepetitionService.ProcessStudySession(studyRequest)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to process study session", "details": err.Error()})
		return
	}

	c.JSON(http.StatusOK, response)
}

// GetUserStatistics returns comprehensive learning statistics for the user
func (sc *EnhancedStudyController) GetUserStatistics(c *gin.Context) {
	userIDInterface, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	userID, ok := userIDInterface.(string)
	if !ok || userID == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	orgID, _ := c.Get("org_id")

	// Use database queries to get statistics
	var totalWords int64
	var studiedWords int64
	var masteredWords int64

	database.DB.Model(&models.UserWord{}).Where("keycloak_user_id = ? AND org_id = ?", userID, orgID).Count(&totalWords)
	database.DB.Model(&models.UserWord{}).Where("keycloak_user_id = ? AND org_id = ? AND review_count > 0", userID, orgID).Count(&studiedWords)
	database.DB.Model(&models.UserWord{}).Where("keycloak_user_id = ? AND org_id = ? AND familiarity >= 5", userID, orgID).Count(&masteredWords)

	// Calculate progress rate
	var progressRate float64
	if totalWords > 0 {
		progressRate = float64(studiedWords) / float64(totalWords) * 100
	}

	// Get weekly activity
	weekAgo := time.Now().AddDate(0, 0, -7)
	var weeklyStudyCount int64
	database.DB.Model(&models.UserWord{}).Where("keycloak_user_id = ? AND org_id = ? AND last_reviewed >= ?", userID, orgID, weekAgo).Count(&weeklyStudyCount)

	stats := gin.H{
		"total_words":     totalWords,
		"studied_words":   studiedWords,
		"mastered_words":  masteredWords,
		"progress_rate":   progressRate,
		"weekly_activity": weeklyStudyCount,
		"accuracy_rate":   0.0, // TODO: Calculate from study sessions
		"daily_streak":    0,   // TODO: Calculate daily streak
	}

	c.JSON(http.StatusOK, stats)
}

// GetAlgorithmInfo returns information about the spaced repetition algorithm
func (sc *EnhancedStudyController) GetAlgorithmInfo(c *gin.Context) {
	userID, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	info := sc.spacedRepetitionService.GetAlgorithmInfo(userID.(uint))
	c.JSON(http.StatusOK, info)
}

// ConfigureAlgorithm allows users to configure their spaced repetition algorithm
func (sc *EnhancedStudyController) ConfigureAlgorithm(c *gin.Context) {
	userID, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	var params map[string]interface{}
	if err := c.ShouldBindJSON(&params); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid parameters", "details": err.Error()})
		return
	}

	err := sc.spacedRepetitionService.ConfigureAlgorithm(userID.(uint), params)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Failed to configure algorithm", "details": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Algorithm configured successfully"})
}

// GetRecommendedStudySettings returns recommended study settings based on user performance
func (sc *EnhancedStudyController) GetRecommendedStudySettings(c *gin.Context) {
	userID, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	stats, err := sc.spacedRepetitionService.GetUserStatistics(userID.(uint))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to get statistics", "details": err.Error()})
		return
	}

	// Generate recommendations based on statistics
	recommendations := generateStudyRecommendations(stats)
	
	c.JSON(http.StatusOK, gin.H{
		"recommendations": recommendations,
		"based_on_stats":  stats,
	})
}

// Helper function to generate study recommendations
func generateStudyRecommendations(stats map[string]interface{}) map[string]interface{} {
	recommendations := make(map[string]interface{})
	
	// Extract statistics
	totalWords, _ := stats["total_words"].(int)
	retentionRate, _ := stats["retention_rate"].(float64)
	avgMastery, _ := stats["average_mastery"].(float64)
	dueCount, _ := stats["due_count"].(int)
	
	// Recommended daily study count
	dailyRecommendation := 20
	if totalWords < 50 {
		dailyRecommendation = 10
	} else if totalWords > 500 {
		dailyRecommendation = 30
	}
	recommendations["daily_words"] = dailyRecommendation
	
	// Session duration based on performance
	sessionMinutes := 15
	if retentionRate < 0.7 {
		sessionMinutes = 10 // Shorter sessions for struggling users
	} else if retentionRate > 0.9 {
		sessionMinutes = 25 // Longer sessions for high performers
	}
	recommendations["session_minutes"] = sessionMinutes
	
	// Study frequency
	if avgMastery < 40 {
		recommendations["study_frequency"] = "Focus on daily review sessions"
		recommendations["priority"] = "Concentrate on basic vocabulary first"
	} else if avgMastery < 70 {
		recommendations["study_frequency"] = "Maintain regular 5-6 days per week"
		recommendations["priority"] = "Balance review and new words"
	} else {
		recommendations["study_frequency"] = "3-4 times per week is sufficient"
		recommendations["priority"] = "Focus on advanced vocabulary and edge cases"
	}
	
	// Immediate action
	if dueCount > 50 {
		recommendations["immediate_action"] = "You have many overdue words. Consider a intensive review session."
	} else if dueCount == 0 {
		recommendations["immediate_action"] = "Great job! Consider adding new words to your vocabulary."
	} else {
		recommendations["immediate_action"] = "Continue with regular study routine."
	}
	
	// Study mode recommendation
	if retentionRate < 0.6 {
		recommendations["study_mode"] = "Focus on Korean mode (English→Korean) for better retention"
	} else {
		recommendations["study_mode"] = "Mix Korean and English modes for comprehensive learning"
	}
	
	return recommendations
}