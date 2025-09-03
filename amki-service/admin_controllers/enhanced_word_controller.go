package admin_controllers

import (
	"net/http"
	"strconv"
	"encoding/json"

	"github.com/gin-gonic/gin"
	"amki-backend/models"
	"amki-backend/database"
)

// AddWordTypeRequest represents request to add word type
type AddWordTypeRequest struct {
	Type      string `json:"type" binding:"required"`
	IsPrimary bool   `json:"is_primary"`
}

// UpdateWordMetadataRequest represents request to update word metadata
type UpdateWordMetadataRequest struct {
	DifficultyLevel  *int     `json:"difficulty_level"`
	FrequencyRank    *int     `json:"frequency_rank"`
	Category         string   `json:"category"`
	Tags             []string `json:"tags"`
	PhoneticIPA      string   `json:"phonetic_ipa"`
	AudioURL         string   `json:"audio_url"`
	ExampleSentences []string `json:"example_sentences"`
	Notes            string   `json:"notes"`
	WordLength       *int     `json:"word_length"`
	SyllableCount    *int     `json:"syllable_count"`
	IsCompound       bool     `json:"is_compound"`
	RootWord         string   `json:"root_word"`
	LanguageOrigin   string   `json:"language_origin"`
}

// EnhancedWordResponse includes all related data
type EnhancedWordResponse struct {
	models.Word
	UserProgress  *models.UserWord    `json:"user_progress,omitempty"`
	WordTypes     []models.WordType   `json:"word_types"`
	WordMetadata  *models.WordMetadata `json:"word_metadata,omitempty"`
	LearningStats *models.LearningStat `json:"learning_stats,omitempty"`
}

// GetEnhancedWord returns word with all metadata and user progress
func GetEnhancedWord(c *gin.Context) {
	wordID, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid word ID"})
		return
	}

	userID, _ := c.Get("user_id")

	var word models.Word
	if err := database.DB.Preload("Synonyms").Preload("Antonyms").Preload("Derivatives").
		Preload("WordTypes").Preload("WordMetadata").
		First(&word, wordID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Word not found"})
		return
	}

	response := EnhancedWordResponse{
		Word:      word,
		WordTypes: word.WordTypes,
	}

	if word.WordMetadata != nil {
		response.WordMetadata = word.WordMetadata
	}

	// Get user progress if user is authenticated
	if userID != nil {
		var userWord models.UserWord
		database.DB.Where("user_id = ? AND word_id = ?", userID, wordID).First(&userWord)
		if userWord.ID != 0 {
			response.UserProgress = &userWord
		}

		// Get learning stats
		var learningStats models.LearningStat
		database.DB.Where("user_id = ? AND word_id = ?", userID, wordID).First(&learningStats)
		if learningStats.ID != 0 {
			response.LearningStats = &learningStats
		}
	}

	c.JSON(http.StatusOK, response)
}

// AddWordType adds a part of speech to a word
func AddWordType(c *gin.Context) {
	wordID, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid word ID"})
		return
	}

	var req AddWordTypeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Validate word type
	validTypes := map[string]bool{
		"noun": true, "verb": true, "adjective": true, "adverb": true,
		"pronoun": true, "preposition": true, "conjunction": true,
		"interjection": true, "determiner": true,
	}
	if !validTypes[req.Type] {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid word type"})
		return
	}

	// Check if word exists
	var word models.Word
	if err := database.DB.First(&word, wordID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Word not found"})
		return
	}

	// If this is primary, unset other primary types
	if req.IsPrimary {
		database.DB.Model(&models.WordType{}).Where("word_id = ?", wordID).Update("is_primary", false)
	}

	// Check if word type already exists
	var existingType models.WordType
	if err := database.DB.Where("word_id = ? AND type = ?", wordID, req.Type).First(&existingType).Error; err == nil {
		// Update existing
		existingType.IsPrimary = req.IsPrimary
		database.DB.Save(&existingType)
		c.JSON(http.StatusOK, existingType)
		return
	}

	// Create new word type
	wordType := models.WordType{
		WordID:    uint(wordID),
		Type:      req.Type,
		IsPrimary: req.IsPrimary,
	}

	if err := database.DB.Create(&wordType).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create word type"})
		return
	}

	c.JSON(http.StatusCreated, wordType)
}

// UpdateWordMetadata updates or creates word metadata
func UpdateWordMetadata(c *gin.Context) {
	wordID, err := strconv.ParseUint(c.Param("id"), 10, 32)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid word ID"})
		return
	}

	var req UpdateWordMetadataRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Check if word exists
	var word models.Word
	if err := database.DB.First(&word, wordID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Word not found"})
		return
	}

	// Convert arrays to JSON strings
	tagsJSON := ""
	if len(req.Tags) > 0 {
		if tagsBytes, err := json.Marshal(req.Tags); err == nil {
			tagsJSON = string(tagsBytes)
		}
	}

	examplesJSON := ""
	if len(req.ExampleSentences) > 0 {
		if examplesBytes, err := json.Marshal(req.ExampleSentences); err == nil {
			examplesJSON = string(examplesBytes)
		}
	}

	// Find or create metadata
	var metadata models.WordMetadata
	if err := database.DB.Where("word_id = ?", wordID).First(&metadata).Error; err != nil {
		// Create new metadata
		metadata = models.WordMetadata{
			WordID: uint(wordID),
		}
	}

	// Update fields
	if req.DifficultyLevel != nil {
		metadata.DifficultyLevel = req.DifficultyLevel
	}
	if req.FrequencyRank != nil {
		metadata.FrequencyRank = req.FrequencyRank
	}
	if req.Category != "" {
		metadata.Category = req.Category
	}
	if tagsJSON != "" {
		metadata.Tags = tagsJSON
	}
	if req.PhoneticIPA != "" {
		metadata.PhoneticIPA = req.PhoneticIPA
	}
	if req.AudioURL != "" {
		metadata.AudioURL = req.AudioURL
	}
	if examplesJSON != "" {
		metadata.ExampleSentences = examplesJSON
	}
	if req.Notes != "" {
		metadata.Notes = req.Notes
	}
	if req.WordLength != nil {
		metadata.WordLength = req.WordLength
	}
	if req.SyllableCount != nil {
		metadata.SyllableCount = req.SyllableCount
	}
	metadata.IsCompound = req.IsCompound
	if req.RootWord != "" {
		metadata.RootWord = req.RootWord
	}
	if req.LanguageOrigin != "" {
		metadata.LanguageOrigin = req.LanguageOrigin
	}

	// Save metadata
	if err := database.DB.Save(&metadata).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update metadata"})
		return
	}

	c.JSON(http.StatusOK, metadata)
}

// GetWordsByFilter returns words filtered by various criteria
func GetWordsByFilter(c *gin.Context) {
	userID, _ := c.Get("user_id")

	// Parse query parameters
	wordType := c.Query("type")
	category := c.Query("category")
	difficulty := c.Query("difficulty")
	minMastery := c.Query("min_mastery")
	maxMastery := c.Query("max_mastery")
	limit := c.DefaultQuery("limit", "20")
	offset := c.DefaultQuery("offset", "0")

	// Build query
	query := database.DB.Table("words w").
		Select(`w.*, 
			wm.difficulty_level, wm.category, wm.frequency_rank,
			uw.familiarity, uw.mastery_level,
			ls.mastery_score, ls.current_streak,
			(SELECT type FROM word_types wt WHERE wt.word_id = w.id AND wt.is_primary = true) as primary_type`).
		Joins("LEFT JOIN word_metadata wm ON w.id = wm.word_id").
		Joins("LEFT JOIN user_words uw ON w.id = uw.word_id AND uw.keycloak_user_id = ?", userID).
		Joins("LEFT JOIN learning_stats ls ON w.id = ls.word_id AND ls.keycloak_user_id = ?", userID)

	// Apply filters
	if wordType != "" {
		query = query.Joins("JOIN word_types wt ON w.id = wt.word_id").Where("wt.type = ?", wordType)
	}
	if category != "" {
		query = query.Where("wm.category = ?", category)
	}
	if difficulty != "" {
		if diffLevel, err := strconv.Atoi(difficulty); err == nil {
			query = query.Where("wm.difficulty_level = ?", diffLevel)
		}
	}
	if minMastery != "" {
		if minMast, err := strconv.ParseFloat(minMastery, 64); err == nil {
			query = query.Where("ls.mastery_score >= ?", minMast)
		}
	}
	if maxMastery != "" {
		if maxMast, err := strconv.ParseFloat(maxMastery, 64); err == nil {
			query = query.Where("ls.mastery_score <= ?", maxMast)
		}
	}

	// Apply pagination
	if limitInt, err := strconv.Atoi(limit); err == nil {
		query = query.Limit(limitInt)
	}
	if offsetInt, err := strconv.Atoi(offset); err == nil {
		query = query.Offset(offsetInt)
	}

	// Execute query
	var results []map[string]interface{}
	if err := query.Find(&results).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch words"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"words": results,
		"count": len(results),
	})
}

// GetLearningAnalytics returns user learning analytics
func GetLearningAnalytics(c *gin.Context) {
	userID, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "User not authenticated"})
		return
	}

	// Get overall stats
	var totalWords int64
	var studiedWords int64
	var masteredWords int64
	
	database.DB.Model(&models.UserWord{}).Where("keycloak_user_id = ?", userID).Count(&studiedWords)
	database.DB.Model(&models.UserWord{}).Where("keycloak_user_id = ? AND mastery_level >= 8", userID).Count(&masteredWords)
	database.DB.Model(&models.Word{}).Count(&totalWords)

	// Get category breakdown
	var categoryStats []map[string]interface{}
	database.DB.Table("user_words uw").
		Select("wm.category, COUNT(*) as word_count, AVG(ls.mastery_score) as avg_mastery").
		Joins("JOIN words w ON uw.word_id = w.id").
		Joins("LEFT JOIN word_metadata wm ON w.id = wm.word_id").
		Joins("LEFT JOIN learning_stats ls ON uw.keycloak_user_id = ls.keycloak_user_id AND uw.word_id = ls.word_id").
		Where("uw.keycloak_user_id = ? AND wm.category IS NOT NULL", userID).
		Group("wm.category").
		Find(&categoryStats)


	// Get recent progress
	var recentProgress []map[string]interface{}
	database.DB.Table("learning_stats ls").
		Select("w.word, ls.mastery_score, ls.last_reviewed").
		Joins("JOIN words w ON ls.word_id = w.id").
		Where("ls.keycloak_user_id = ? AND ls.last_reviewed IS NOT NULL", userID).
		Order("ls.last_reviewed DESC").
		Limit(10).
		Find(&recentProgress)

	// Calculate progress rate safely to avoid NaN/Inf
	var progressRate float64
	if totalWords > 0 {
		progressRate = float64(studiedWords) / float64(totalWords) * 100
	} else {
		progressRate = 0.0
	}

	response := gin.H{
		"overview": gin.H{
			"total_words":    totalWords,
			"studied_words":  studiedWords,
			"mastered_words": masteredWords,
			"progress_rate":  progressRate,
		},
		"category_stats":  categoryStats,
		"recent_progress": recentProgress,
	}

	c.JSON(http.StatusOK, response)
}