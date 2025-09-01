// Package algorithms provides spaced repetition learning algorithms
package algorithms

import (
	"fmt"
	"math"
	"time"
)

// StudyPerformance represents a single study session result
type StudyPerformance struct {
	IsCorrect     bool          `json:"is_correct"`
	ResponseTime  time.Duration `json:"response_time"`
	ConfidenceLevel int         `json:"confidence_level"` // 1-5 scale
	StudyMode     string        `json:"study_mode"`       // "korean", "english", etc.
	Timestamp     time.Time     `json:"timestamp"`
}

// UserProgress represents current learning progress for a word
type UserProgress struct {
	WordID          uint      `json:"word_id"`
	UserID          uint      `json:"user_id"`
	ReviewCount     int       `json:"review_count"`
	CorrectCount    int       `json:"correct_count"`
	IntervalDays    float64   `json:"interval_days"`
	EaseFactor      float64   `json:"ease_factor"`
	MasteryLevel    float64   `json:"mastery_level"`   // 0-100
	ConfidenceScore float64   `json:"confidence_score"` // 0-100
	LastReviewed    time.Time `json:"last_reviewed"`
	NextReview      time.Time `json:"next_review"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
}

// AlgorithmMetrics provides performance metrics for algorithm comparison
type AlgorithmMetrics struct {
	RetentionRate    float64 `json:"retention_rate"`
	AverageInterval  float64 `json:"average_interval"`
	StudyEfficiency  float64 `json:"study_efficiency"`
	UserSatisfaction float64 `json:"user_satisfaction"`
	LastCalculated   time.Time `json:"last_calculated"`
}

// SpacedRepetitionAlgorithm defines the interface for all spaced repetition algorithms
type SpacedRepetitionAlgorithm interface {
	// GetName returns the algorithm name for identification
	GetName() string
	
	// GetVersion returns the algorithm version
	GetVersion() string
	
	// CalculateNextReview determines when the word should be reviewed next
	CalculateNextReview(progress UserProgress, performance StudyPerformance) time.Time
	
	// UpdateProgress updates the user's progress based on study performance
	UpdateProgress(progress UserProgress, performance StudyPerformance) UserProgress
	
	// GetReviewPriority calculates review priority (higher = more urgent)
	GetReviewPriority(progress UserProgress, currentTime time.Time) int
	
	// CalculateMastery estimates current mastery level (0-100)
	CalculateMastery(progress UserProgress) float64
	
	// GetRecommendedStudyTime suggests optimal study duration for this word
	GetRecommendedStudyTime(progress UserProgress) time.Duration
	
	// GetMetrics returns algorithm performance metrics
	GetMetrics(userProgresses []UserProgress) AlgorithmMetrics
	
	// Configure allows runtime algorithm configuration
	Configure(params map[string]interface{}) error
}

// AlgorithmManager manages multiple algorithms and A/B testing
type AlgorithmManager struct {
	algorithms map[string]SpacedRepetitionAlgorithm
	defaultAlg string
	userAlgAssignments map[uint]string // user_id -> algorithm_name
}

// NewAlgorithmManager creates a new algorithm manager
func NewAlgorithmManager() *AlgorithmManager {
	return &AlgorithmManager{
		algorithms: make(map[string]SpacedRepetitionAlgorithm),
		userAlgAssignments: make(map[uint]string),
		defaultAlg: "anki", // Default to Anki algorithm
	}
}

// RegisterAlgorithm adds a new algorithm to the manager
func (am *AlgorithmManager) RegisterAlgorithm(alg SpacedRepetitionAlgorithm) {
	am.algorithms[alg.GetName()] = alg
}

// GetAlgorithm returns the algorithm for a specific user
func (am *AlgorithmManager) GetAlgorithm(userID uint) SpacedRepetitionAlgorithm {
	algName, exists := am.userAlgAssignments[userID]
	if !exists {
		algName = am.defaultAlg
	}
	
	if alg, exists := am.algorithms[algName]; exists {
		return alg
	}
	
	// Fallback to first available algorithm
	for _, alg := range am.algorithms {
		return alg
	}
	
	return nil
}

// AssignAlgorithm assigns a specific algorithm to a user
func (am *AlgorithmManager) AssignAlgorithm(userID uint, algorithmName string) error {
	if _, exists := am.algorithms[algorithmName]; !exists {
		return fmt.Errorf("algorithm not found: %s", algorithmName)
	}
	
	am.userAlgAssignments[userID] = algorithmName
	return nil
}

// GetAvailableAlgorithms returns list of registered algorithms
func (am *AlgorithmManager) GetAvailableAlgorithms() []string {
	names := make([]string, 0, len(am.algorithms))
	for name := range am.algorithms {
		names = append(names, name)
	}
	return names
}

// CompareAlgorithms provides A/B testing comparison between algorithms
func (am *AlgorithmManager) CompareAlgorithms(userProgresses []UserProgress) map[string]AlgorithmMetrics {
	results := make(map[string]AlgorithmMetrics)
	
	for name, alg := range am.algorithms {
		metrics := alg.GetMetrics(userProgresses)
		results[name] = metrics
	}
	
	return results
}

// Helper functions for algorithm implementations

// CalculateRetentionProbability estimates probability of remembering based on time elapsed
func CalculateRetentionProbability(intervalDays float64, stability float64) float64 {
	if stability <= 0 {
		return 0.1 // Minimum retention probability
	}
	
	// Exponential decay function
	return math.Exp(-intervalDays / stability)
}

// NormalizeEaseFactor ensures ease factor stays within reasonable bounds
func NormalizeEaseFactor(factor float64) float64 {
	const (
		minEase = 1.3
		maxEase = 2.5
	)
	
	if factor < minEase {
		return minEase
	}
	if factor > maxEase {
		return maxEase
	}
	return factor
}

// CalculateResponseQuality converts response time and correctness to quality score
func CalculateResponseQuality(isCorrect bool, responseTime time.Duration, confidence int) float64 {
	if !isCorrect {
		return 0.0
	}
	
	// Base quality for correct answer
	quality := 3.0
	
	// Adjust for confidence (1-5 scale)
	quality += float64(confidence-3) * 0.5
	
	// Adjust for response time (penalize very slow responses)
	if responseTime > 30*time.Second {
		quality -= 0.5
	} else if responseTime < 3*time.Second {
		quality += 0.3 // Bonus for quick correct answers
	}
	
	// Ensure quality stays within bounds (0-5)
	if quality < 0 {
		return 0
	}
	if quality > 5 {
		return 5
	}
	
	return quality
}

// GetOptimalBatchSize calculates optimal number of words to review in one session
func GetOptimalBatchSize(userLevel string, availableTime time.Duration) int {
	baseSize := 20
	
	switch userLevel {
	case "beginner":
		baseSize = 10
	case "intermediate":
		baseSize = 15
	case "advanced":
		baseSize = 25
	}
	
	// Adjust based on available time (assuming ~1 minute per word)
	timeBasedSize := int(availableTime.Minutes())
	
	if timeBasedSize < baseSize {
		return timeBasedSize
	}
	
	return baseSize
}