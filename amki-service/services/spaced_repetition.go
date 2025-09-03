package services

import (
	"math"
	"time"
	"amki-backend/models"
	"amki-backend/database"
)

// SpacedRepetitionService implements exponential spaced repetition algorithm
type SpacedRepetitionService struct{}

func NewSpacedRepetitionService() *SpacedRepetitionService {
	return &SpacedRepetitionService{}
}

// CalculateNextReview calculates the next review date using exponential spacing
func (s *SpacedRepetitionService) CalculateNextReview(userWord *models.UserWord, correct bool) {
	now := time.Now()
	
	// If this is the first review
	if userWord.LastReviewed == nil {
		userWord.IntervalDays = 0.5 // Start with 12 hours
		userWord.EaseFactor = 2.5
	} else if correct {
		// If answer was correct, increase interval exponentially
		if userWord.ReviewCount == 1 {
			userWord.IntervalDays = 0.5 // First correct: 12 hours
		} else if userWord.ReviewCount == 2 {
			userWord.IntervalDays = 1.0 // Second correct: 1 day
		} else {
			// Exponential growth: double the interval each time
			userWord.IntervalDays = userWord.IntervalDays * 2.0
		}
		
		// Increase familiarity (max 5)
		if userWord.Familiarity < 5 {
			userWord.Familiarity++
		}
		userWord.CorrectCount++
		
		// Slightly adjust ease factor based on performance
		userWord.EaseFactor = math.Min(3.0, userWord.EaseFactor + 0.1)
	} else {
		// If answer was wrong, reset interval to start
		userWord.IntervalDays = 0.5 // Reset to 12 hours
		userWord.EaseFactor = math.Max(1.3, userWord.EaseFactor - 0.2)
		
		// Decrease familiarity (min 0)
		if userWord.Familiarity > 0 {
			userWord.Familiarity--
		}
	}
	
	// Cap maximum interval at 180 days (6 months)
	userWord.IntervalDays = math.Min(userWord.IntervalDays, 180.0)
	
	// Update timestamps
	userWord.LastReviewed = &now
	nextReview := now.Add(time.Duration(userWord.IntervalDays * 24 * float64(time.Hour)))
	userWord.NextReview = &nextReview
	userWord.ReviewCount++
}

// GetDueWords returns words that are due for review, prioritizing by familiarity
// Only returns words that the user has added to their personal vocabulary
func (s *SpacedRepetitionService) GetDueWords(userID uint, limit int) ([]models.Word, error) {
	var words []models.Word
	now := time.Now()
	
	// Get words that belong to the user and are due for review or have never been reviewed
	// Uses INNER JOIN to only include words the user has added to their vocabulary
	query := `
		SELECT DISTINCT w.* FROM words w
		INNER JOIN user_words uw ON w.id = uw.word_id AND uw.keycloak_user_id = ?
		WHERE uw.next_review IS NULL OR uw.next_review <= ?
		ORDER BY 
			CASE WHEN uw.next_review IS NULL THEN 0 ELSE 1 END,
			COALESCE(uw.familiarity, 0) ASC,
			uw.last_reviewed ASC NULLS FIRST
		LIMIT ?
	`
	
	if err := database.DB.Raw(query, userID, now, limit).Scan(&words).Error; err != nil {
		return nil, err
	}
	
	return words, nil
}

// GetWordsByFamiliarity returns words filtered by familiarity level for targeted practice
func (s *SpacedRepetitionService) GetWordsByFamiliarity(userID uint, maxFamiliarity int, limit int) ([]models.Word, error) {
	var words []models.Word
	
	query := `
		SELECT w.* FROM words w
		INNER JOIN user_words uw ON w.id = uw.word_id
		WHERE uw.user_id = ? AND uw.familiarity <= ?
		ORDER BY uw.familiarity ASC, RANDOM()
		LIMIT ?
	`
	
	if err := database.DB.Raw(query, userID, maxFamiliarity, limit).Scan(&words).Error; err != nil {
		return nil, err
	}
	
	return words, nil
}

// PrioritizeWords sorts words by priority (most urgent first)
func (s *SpacedRepetitionService) PrioritizeWords(userWords []UserWordProgress) []UserWordProgress {
	now := time.Now()
	
	// Create a copy to avoid modifying the original slice
	words := make([]UserWordProgress, len(userWords))
	copy(words, userWords)
	
	// Sort by priority score (higher score = higher priority)
	for i := 0; i < len(words)-1; i++ {
		for j := i + 1; j < len(words); j++ {
			score1 := s.calculatePriorityScore(words[i], now)
			score2 := s.calculatePriorityScore(words[j], now)
			
			if score1 < score2 {
				words[i], words[j] = words[j], words[i]
			}
		}
	}
	
	return words
}

// calculatePriorityScore calculates priority score for a word
func (s *SpacedRepetitionService) calculatePriorityScore(userWord UserWordProgress, now time.Time) float64 {
	score := 0.0
	
	// Words with lower familiarity get higher priority
	score += float64(5 - userWord.Familiarity) * 10
	
	// Words that are overdue get higher priority
	if userWord.NextReview != nil && userWord.NextReview.Before(now) {
		overdueDays := now.Sub(*userWord.NextReview).Hours() / 24
		score += overdueDays * 5
	}
	
	// Words with poor success rate get higher priority
	if userWord.ReviewCount > 0 {
		successRate := float64(userWord.CorrectCount) / float64(userWord.ReviewCount)
		score += (1 - successRate) * 15
	}
	
	// Newer words get slightly higher priority
	daysSinceCreated := now.Sub(userWord.CreatedAt).Hours() / 24
	if daysSinceCreated < 7 {
		score += (7 - daysSinceCreated) * 2
	}
	
	return score
}

// GetOptimalStudyCount returns the optimal number of words to study
func (s *SpacedRepetitionService) GetOptimalStudyCount(totalWords int) int {
	// Recommend studying 20 words max per session
	if totalWords <= 20 {
		return totalWords
	}
	return 20
}

// UserWordProgress represents user progress data needed for spaced repetition
type UserWordProgress struct {
	ID              uint
	KeycloakUserID  string
	OrgID           string
	WordID          uint
	Familiarity     int
	LastReviewed    *time.Time
	NextReview   *time.Time
	ReviewCount  int
	CorrectCount int
	CreatedAt    time.Time
}

// CalculateRetentionRate calculates the user's overall retention rate
func (s *SpacedRepetitionService) CalculateRetentionRate(userWords []UserWordProgress) float64 {
	if len(userWords) == 0 {
		return 0.0
	}
	
	totalReviews := 0
	correctReviews := 0
	
	for _, userWord := range userWords {
		totalReviews += userWord.ReviewCount
		correctReviews += userWord.CorrectCount
	}
	
	if totalReviews == 0 {
		return 0.0
	}
	
	return float64(correctReviews) / float64(totalReviews)
}

// EstimateTimeToMastery estimates days to reach familiarity level 5
func (s *SpacedRepetitionService) EstimateTimeToMastery(currentFamiliarity int, retentionRate float64) int {
	if currentFamiliarity >= 5 {
		return 0
	}
	
	// Base intervals for each familiarity level
	intervals := []int{1, 3, 7, 14, 30}
	
	totalDays := 0
	familiarity := currentFamiliarity
	
	for familiarity < 5 {
		baseInterval := intervals[familiarity]
		
		// Adjust based on retention rate
		if retentionRate < 0.7 {
			// Poor retention - might need multiple attempts
			attempts := int(math.Ceil(1.0 / math.Max(retentionRate, 0.1)))
			totalDays += baseInterval * attempts
		} else {
			totalDays += baseInterval
		}
		
		familiarity++
	}
	
	return totalDays
}