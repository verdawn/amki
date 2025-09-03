package services

import (
	"errors"
	"fmt"
	"log"
	"math"
	"time"

	"amki-backend/algorithms"
	"amki-backend/database"
	"amki-backend/models"
	"gorm.io/gorm"
)

// EnhancedSpacedRepetitionService provides improved spaced repetition with multiple algorithms
type EnhancedSpacedRepetitionService struct {
	algorithmManager *algorithms.AlgorithmManager
}

// StudySessionRequest represents a study session request
type StudySessionRequest struct {
	KeycloakUserID string `json:"keycloak_user_id"`
	OrgID          string `json:"org_id"`
	WordID         uint   `json:"word_id"`
	IsCorrect      bool   `json:"is_correct"`
	Confidence     int    `json:"confidence"` // 1-5 scale
	StudyMode      string `json:"study_mode"` // "korean", "english", etc.
	ResponseTime   time.Duration `json:"response_time"`
}

// StudySessionResponse represents the response after processing a study session
type StudySessionResponse struct {
	NextReviewDate time.Time `json:"next_review_date"`
	IntervalDays   float64   `json:"interval_days"`
	MasteryLevel   float64   `json:"mastery_level"`
	Message        string    `json:"message"`
}

// NewEnhancedSpacedRepetitionService creates a new enhanced spaced repetition service
func NewEnhancedSpacedRepetitionService() *EnhancedSpacedRepetitionService {
	// Create algorithm manager and register algorithms
	manager := algorithms.NewAlgorithmManager()
	
	// Register Anki algorithm as default
	ankiAlg := algorithms.NewAnkiAlgorithm()
	manager.RegisterAlgorithm(ankiAlg)
	
	return &EnhancedSpacedRepetitionService{
		algorithmManager: manager,
	}
}

// ProcessStudySession processes a study session and updates the user's progress
func (s *EnhancedSpacedRepetitionService) ProcessStudySession(req StudySessionRequest) (*StudySessionResponse, error) {
	if req.KeycloakUserID == "" || req.WordID == 0 {
		return nil, errors.New("keycloak_user_id and word_id are required")
	}

	// Get or create user word progress
	userWord, err := s.getOrCreateUserWord(req.KeycloakUserID, req.OrgID, req.WordID)
	if err != nil {
		return nil, fmt.Errorf("failed to get user word: %v", err)
	}

	// Convert to algorithm format
	progress := s.convertToAlgorithmProgress(userWord)
	
	performance := algorithms.StudyPerformance{
		IsCorrect:      req.IsCorrect,
		ResponseTime:   req.ResponseTime,
		ConfidenceLevel: req.Confidence,
		StudyMode:      req.StudyMode,
		Timestamp:      time.Now(),
	}

	// Get appropriate algorithm for user
	// TODO: Use a hash of keycloak user ID for algorithm selection
	var algorithmUserID uint = 0
	algorithm := s.algorithmManager.GetAlgorithm(algorithmUserID)
	if algorithm == nil {
		return nil, errors.New("no algorithm available")
	}

	// Update progress using algorithm
	updatedProgress := algorithm.UpdateProgress(progress, performance)

	// Convert back and save to database
	err = s.updateUserWordFromProgress(userWord, updatedProgress)
	if err != nil {
		return nil, fmt.Errorf("failed to save progress: %v", err)
	}

	// Record study session
	err = s.recordStudySession(req, updatedProgress)
	if err != nil {
		log.Printf("Failed to record study session: %v", err)
		// Don't fail the request, just log the error
	}

	// Generate response message
	message := s.generateProgressMessage(req.IsCorrect, updatedProgress)

	return &StudySessionResponse{
		NextReviewDate: updatedProgress.NextReview,
		IntervalDays:   updatedProgress.IntervalDays,
		MasteryLevel:   updatedProgress.MasteryLevel,
		Message:        message,
	}, nil
}

// GetDueWords returns words due for review with enhanced prioritization
func (s *EnhancedSpacedRepetitionService) GetDueWords(userID uint, limit int) ([]models.Word, error) {
	now := time.Now()
	
	// Get user words with progress
	var userWordProgresses []algorithms.UserProgress
	query := `
		SELECT uw.user_id, uw.word_id, uw.review_count, uw.correct_count,
			   uw.interval_days, uw.ease_factor, uw.mastery_level, 
			   uw.confidence_score, uw.last_reviewed, uw.next_review,
			   uw.created_at, uw.updated_at
		FROM user_words uw
		WHERE uw.user_id = ? AND (uw.next_review IS NULL OR uw.next_review <= ?)
		ORDER BY uw.next_review ASC NULLS FIRST
	`
	
	err := database.DB.Raw(query, userID, now).Scan(&userWordProgresses).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get due words: %v", err)
	}

	if len(userWordProgresses) == 0 {
		return []models.Word{}, nil
	}

	// Get algorithm for prioritization
	algorithm := s.algorithmManager.GetAlgorithm(userID)
	if algorithm == nil {
		return nil, errors.New("no algorithm available")
	}

	// Sort by priority
	prioritized := s.prioritizeWords(userWordProgresses, algorithm, now)

	// Limit results
	if limit > 0 && len(prioritized) > limit {
		prioritized = prioritized[:limit]
	}

	// Get actual word data
	wordIDs := make([]uint, len(prioritized))
	for i, progress := range prioritized {
		wordIDs[i] = progress.WordID
	}

	var words []models.Word
	err = database.DB.Where("id IN ?", wordIDs).
		Preload("Synonyms").
		Preload("Antonyms").
		Preload("Derivatives").
		Preload("WordTypes").
		Find(&words).Error
	if err != nil {
		return nil, fmt.Errorf("failed to load words: %v", err)
	}

	// Maintain priority order
	orderedWords := make([]models.Word, len(prioritized))
	wordMap := make(map[uint]models.Word)
	for _, word := range words {
		wordMap[word.ID] = word
	}
	for i, progress := range prioritized {
		if word, exists := wordMap[progress.WordID]; exists {
			orderedWords[i] = word
		}
	}

	return orderedWords, nil
}

// GetUserStatistics returns comprehensive user learning statistics
func (s *EnhancedSpacedRepetitionService) GetUserStatistics(userID uint) (map[string]interface{}, error) {
	// Get all user words
	var userWords []models.UserWord
	err := database.DB.Where("user_id = ?", userID).Find(&userWords).Error
	if err != nil {
		return nil, fmt.Errorf("failed to get user words: %v", err)
	}

	// Convert to algorithm format for metrics
	progresses := make([]algorithms.UserProgress, len(userWords))
	for i, uw := range userWords {
		progresses[i] = s.convertToAlgorithmProgress(&uw)
	}

	// Get algorithm metrics
	algorithm := s.algorithmManager.GetAlgorithm(userID)
	if algorithm == nil {
		return nil, errors.New("no algorithm available")
	}

	metrics := algorithm.GetMetrics(progresses)

	// Calculate additional statistics
	stats := map[string]interface{}{
		"total_words":       len(userWords),
		"retention_rate":    sanitizeFloat(metrics.RetentionRate),
		"average_interval":  sanitizeFloat(metrics.AverageInterval),
		"study_efficiency":  sanitizeFloat(metrics.StudyEfficiency),
		"algorithm_name":    algorithm.GetName(),
		"algorithm_version": algorithm.GetVersion(),
	}

	// Calculate mastery distribution
	masteryDistribution := make(map[string]int)
	masteryDistribution["beginner"] = 0    // 0-30
	masteryDistribution["intermediate"] = 0 // 31-70
	masteryDistribution["advanced"] = 0    // 71-100

	totalMastery := 0.0
	dueCount := 0
	now := time.Now()

	for _, uw := range userWords {
		mastery := int(uw.MasteryLevel)
		totalMastery += uw.MasteryLevel

		if mastery <= 30 {
			masteryDistribution["beginner"]++
		} else if mastery <= 70 {
			masteryDistribution["intermediate"]++
		} else {
			masteryDistribution["advanced"]++
		}

		// Count due words
		if uw.NextReview == nil || uw.NextReview.Before(now) {
			dueCount++
		}
	}

	stats["mastery_distribution"] = masteryDistribution
	if len(userWords) > 0 {
		stats["average_mastery"] = sanitizeFloat(totalMastery / float64(len(userWords)))
	} else {
		stats["average_mastery"] = 0.0
	}
	stats["due_count"] = dueCount

	return stats, nil
}

// sanitizeFloat removes NaN and Inf values, returning 0.0 instead
func sanitizeFloat(val float64) float64 {
	if math.IsNaN(val) || math.IsInf(val, 0) {
		return 0.0
	}
	return val
}

// Helper methods

// getOrCreateUserWord gets existing UserWord or creates a new one
func (s *EnhancedSpacedRepetitionService) getOrCreateUserWord(keycloakUserID, orgID string, wordID uint) (*models.UserWord, error) {
	var userWord models.UserWord
	
	err := database.DB.Where("keycloak_user_id = ? AND org_id = ? AND word_id = ?", keycloakUserID, orgID, wordID).First(&userWord).Error
	if err != nil {
		// Create new UserWord if not exists
		if errors.Is(err, gorm.ErrRecordNotFound) {
			userWord = models.UserWord{
				KeycloakUserID:  keycloakUserID,
				OrgID:           orgID,
				WordID:          wordID,
				Familiarity:     0,
				ReviewCount:     0,
				CorrectCount:    0,
				IntervalDays:    0,
				EaseFactor:      2.5,
				MasteryLevel:    0,
				ConfidenceScore: 50,
				CreatedAt:       time.Now(),
				UpdatedAt:       time.Now(),
			}
			
			err = database.DB.Create(&userWord).Error
			if err != nil {
				return nil, fmt.Errorf("failed to create user word: %v", err)
			}
		} else {
			return nil, fmt.Errorf("database error: %v", err)
		}
	}
	
	return &userWord, nil
}

// convertToAlgorithmProgress converts UserWord to algorithm UserProgress
func (s *EnhancedSpacedRepetitionService) convertToAlgorithmProgress(userWord *models.UserWord) algorithms.UserProgress {
	return algorithms.UserProgress{
		WordID:          userWord.WordID,
		ReviewCount:     userWord.ReviewCount,
		CorrectCount:    userWord.CorrectCount,
		IntervalDays:    userWord.IntervalDays,
		EaseFactor:      userWord.EaseFactor,
		MasteryLevel:    userWord.MasteryLevel,
		ConfidenceScore: userWord.ConfidenceScore,
		LastReviewed:    getTimeValue(userWord.LastReviewed),
		NextReview:      getTimeValue(userWord.NextReview),
		CreatedAt:       userWord.CreatedAt,
		UpdatedAt:       userWord.UpdatedAt,
	}
}

// updateUserWordFromProgress updates UserWord from algorithm UserProgress
func (s *EnhancedSpacedRepetitionService) updateUserWordFromProgress(userWord *models.UserWord, progress algorithms.UserProgress) error {
	userWord.ReviewCount = progress.ReviewCount
	userWord.CorrectCount = progress.CorrectCount
	userWord.IntervalDays = progress.IntervalDays
	userWord.EaseFactor = progress.EaseFactor
	userWord.MasteryLevel = progress.MasteryLevel
	userWord.ConfidenceScore = progress.ConfidenceScore
	userWord.LastReviewed = &progress.LastReviewed
	userWord.NextReview = &progress.NextReview
	userWord.UpdatedAt = time.Now()

	// Update familiarity based on mastery level
	if progress.MasteryLevel >= 90 {
		userWord.Familiarity = 5
	} else if progress.MasteryLevel >= 70 {
		userWord.Familiarity = 4
	} else if progress.MasteryLevel >= 50 {
		userWord.Familiarity = 3
	} else if progress.MasteryLevel >= 30 {
		userWord.Familiarity = 2
	} else if progress.MasteryLevel >= 10 {
		userWord.Familiarity = 1
	} else {
		userWord.Familiarity = 0
	}

	return database.DB.Save(userWord).Error
}

// prioritizeWords sorts words by review priority
func (s *EnhancedSpacedRepetitionService) prioritizeWords(progresses []algorithms.UserProgress, algorithm algorithms.SpacedRepetitionAlgorithm, now time.Time) []algorithms.UserProgress {
	// Calculate priority for each word
	type wordWithPriority struct {
		progress algorithms.UserProgress
		priority int
	}

	wordsWithPriority := make([]wordWithPriority, len(progresses))
	for i, progress := range progresses {
		priority := algorithm.GetReviewPriority(progress, now)
		wordsWithPriority[i] = wordWithPriority{
			progress: progress,
			priority: priority,
		}
	}

	// Sort by priority (higher priority first)
	for i := 0; i < len(wordsWithPriority)-1; i++ {
		for j := i + 1; j < len(wordsWithPriority); j++ {
			if wordsWithPriority[i].priority < wordsWithPriority[j].priority {
				wordsWithPriority[i], wordsWithPriority[j] = wordsWithPriority[j], wordsWithPriority[i]
			}
		}
	}

	// Extract sorted progresses
	result := make([]algorithms.UserProgress, len(progresses))
	for i, wp := range wordsWithPriority {
		result[i] = wp.progress
	}

	return result
}

// recordStudySession creates a study session record for analytics
func (s *EnhancedSpacedRepetitionService) recordStudySession(req StudySessionRequest, progress algorithms.UserProgress) error {
	// TODO: Update WordStudyRecord model to use KeycloakUserID instead of UserID
	// For now, skip recording
	return nil
	/*record := models.WordStudyRecord{
		KeycloakUserID: req.KeycloakUserID,
		OrgID:          req.OrgID,
		WordID:         req.WordID,
		IsCorrect:    req.IsCorrect,
		Confidence:   req.Confidence,
		StudyMode:    req.StudyMode,
		ResponseTime: int(req.ResponseTime.Milliseconds()),
		MasteryAfter: progress.MasteryLevel,
		CreatedAt:    time.Now(),
	}

	return database.DB.Create(&record).Error*/
}

// generateProgressMessage creates encouraging messages based on performance
func (s *EnhancedSpacedRepetitionService) generateProgressMessage(isCorrect bool, progress algorithms.UserProgress) string {
	if !isCorrect {
		return "Don't worry! This word will come back for review soon."
	}

	mastery := progress.MasteryLevel
	interval := progress.IntervalDays

	if mastery >= 90 {
		return fmt.Sprintf("Excellent! You've mastered this word. Next review in %.0f days.", interval)
	} else if mastery >= 70 {
		return fmt.Sprintf("Great job! Your mastery is strong. Next review in %.0f days.", interval)
	} else if mastery >= 50 {
		return fmt.Sprintf("Good progress! Getting better. Next review in %.0f days.", interval)
	} else {
		return fmt.Sprintf("Keep practicing! Next review in %.0f days.", interval)
	}
}

// getTimeValue safely converts time pointer to time value
func getTimeValue(t *time.Time) time.Time {
	if t == nil {
		return time.Time{}
	}
	return *t
}

// ConfigureAlgorithm allows runtime algorithm configuration
func (s *EnhancedSpacedRepetitionService) ConfigureAlgorithm(userID uint, params map[string]interface{}) error {
	algorithm := s.algorithmManager.GetAlgorithm(userID)
	if algorithm == nil {
		return errors.New("no algorithm available for user")
	}
	
	return algorithm.Configure(params)
}

// GetAlgorithmInfo returns information about the current algorithm
func (s *EnhancedSpacedRepetitionService) GetAlgorithmInfo(userID uint) map[string]interface{} {
	algorithm := s.algorithmManager.GetAlgorithm(userID)
	if algorithm == nil {
		return map[string]interface{}{
			"error": "no algorithm available",
		}
	}

	return map[string]interface{}{
		"name":    algorithm.GetName(),
		"version": algorithm.GetVersion(),
		"available_algorithms": s.algorithmManager.GetAvailableAlgorithms(),
	}
}