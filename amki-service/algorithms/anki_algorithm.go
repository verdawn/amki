package algorithms

import (
	"fmt"
	"math"
	"time"
)

// AnkiAlgorithm implements the Anki spaced repetition algorithm (SM-2 based)
// This is a proven algorithm used by millions of Anki users worldwide
type AnkiAlgorithm struct {
	// Configuration parameters
	initialInterval    float64 // Initial interval in days (default: 1)
	easyInterval      float64 // Interval for "easy" responses (default: 4)
	graduatingInterval float64 // Interval when graduating from learning (default: 1)
	
	// Ease factor adjustments
	easyBonus         float64 // Ease increase for easy answers (default: 0.15)
	hardPenalty       float64 // Ease decrease for hard answers (default: 0.15)
	lapseMultiplier   float64 // Interval multiplier for lapses (default: 0.0)
	
	// Minimum intervals
	minInterval       float64 // Minimum interval in days (default: 1)
	maxInterval       float64 // Maximum interval in days (default: 36500, ~100 years)
	
	// Learning steps for new cards (in minutes)
	learningSteps     []float64 // Default: [1, 10]
	
	// Relearning steps for lapsed cards (in minutes)
	relearningSteps   []float64 // Default: [10]
}

// NewAnkiAlgorithm creates a new Anki algorithm with default settings
func NewAnkiAlgorithm() *AnkiAlgorithm {
	return &AnkiAlgorithm{
		initialInterval:    1.0,
		easyInterval:      4.0,
		graduatingInterval: 1.0,
		easyBonus:         0.15,
		hardPenalty:       0.15,
		lapseMultiplier:   0.0,
		minInterval:       1.0,
		maxInterval:       36500.0,
		learningSteps:     []float64{1.0, 10.0}, // 1 minute, 10 minutes
		relearningSteps:   []float64{10.0},      // 10 minutes
	}
}

// GetName returns the algorithm identifier
func (a *AnkiAlgorithm) GetName() string {
	return "anki"
}

// GetVersion returns the algorithm version
func (a *AnkiAlgorithm) GetVersion() string {
	return "2.1.0-sm2"
}

// CalculateNextReview determines when the word should be reviewed next
func (a *AnkiAlgorithm) CalculateNextReview(progress UserProgress, performance StudyPerformance) time.Time {
	now := performance.Timestamp
	if now.IsZero() {
		now = time.Now()
	}
	
	// Calculate response quality (0-4 scale in Anki)
	quality := a.calculateQuality(performance)
	
	// Determine the next interval based on current state and quality
	var nextInterval float64
	
	if progress.ReviewCount == 0 {
		// New card - use learning steps
		if quality >= 3 { // Correct answer
			nextInterval = a.learningSteps[0] / (24 * 60) // Convert minutes to days
		} else {
			nextInterval = a.learningSteps[0] / (24 * 60) // Restart learning
		}
	} else if progress.IntervalDays < 1 {
		// Still in learning phase
		stepIndex := a.findCurrentLearningStep(progress.IntervalDays)
		
		if quality >= 3 { // Correct answer
			if stepIndex+1 < len(a.learningSteps) {
				// Move to next learning step
				nextInterval = a.learningSteps[stepIndex+1] / (24 * 60)
			} else {
				// Graduate to review
				nextInterval = a.graduatingInterval
			}
		} else {
			// Incorrect - restart learning
			nextInterval = a.learningSteps[0] / (24 * 60)
		}
	} else {
		// Review card
		if quality >= 3 {
			// Correct answer - calculate based on ease factor
			easeFactor := progress.EaseFactor
			if easeFactor == 0 {
				easeFactor = 2.5 // Default ease factor
			}
			
			nextInterval = progress.IntervalDays * easeFactor
			
			// Apply quality bonuses/penalties
			if quality == 4 { // Easy
				nextInterval *= (1 + a.easyBonus)
			}
		} else {
			// Incorrect answer - lapse
			nextInterval = progress.IntervalDays * a.lapseMultiplier
			if nextInterval < a.relearningSteps[0]/(24*60) {
				nextInterval = a.relearningSteps[0] / (24 * 60)
			}
		}
	}
	
	// Apply bounds
	if nextInterval < a.minInterval {
		nextInterval = a.minInterval
	}
	if nextInterval > a.maxInterval {
		nextInterval = a.maxInterval
	}
	
	// Add some randomization to prevent patterns
	jitter := 1.0 + (math.Sin(float64(progress.WordID+progress.UserID))*0.1)
	nextInterval *= jitter
	
	return now.Add(time.Duration(nextInterval * 24 * float64(time.Hour)))
}

// UpdateProgress updates the user's progress based on study performance
func (a *AnkiAlgorithm) UpdateProgress(progress UserProgress, performance StudyPerformance) UserProgress {
	updated := progress
	quality := a.calculateQuality(performance)
	
	// Update review counts
	updated.ReviewCount++
	if performance.IsCorrect {
		updated.CorrectCount++
	}
	
	// Update ease factor for review cards
	if updated.IntervalDays >= 1 {
		easeFactor := updated.EaseFactor
		if easeFactor == 0 {
			easeFactor = 2.5 // Default ease factor
		}
		
		if quality >= 3 {
			if quality == 4 { // Easy
				easeFactor += a.easyBonus
			}
			// Good answers don't change ease factor
		} else {
			// Hard answers
			easeFactor -= a.hardPenalty
		}
		
		updated.EaseFactor = NormalizeEaseFactor(easeFactor)
	}
	
	// Calculate next review time
	updated.NextReview = a.CalculateNextReview(progress, performance)
	updated.IntervalDays = updated.NextReview.Sub(performance.Timestamp).Hours() / 24
	
	// Update mastery and confidence
	updated.MasteryLevel = a.CalculateMastery(updated)
	updated.ConfidenceScore = a.calculateConfidence(updated)
	
	// Update timestamps
	updated.LastReviewed = performance.Timestamp
	updated.UpdatedAt = time.Now()
	
	return updated
}

// GetReviewPriority calculates review priority (higher = more urgent)
func (a *AnkiAlgorithm) GetReviewPriority(progress UserProgress, currentTime time.Time) int {
	if currentTime.Before(progress.NextReview) {
		return 0 // Not due yet
	}
	
	// Calculate how overdue the card is
	overdue := currentTime.Sub(progress.NextReview).Hours() / 24 // Days overdue
	
	// Base priority starts at 100
	priority := 100
	
	// Higher priority for more overdue cards
	priority += int(overdue * 10)
	
	// Higher priority for cards with lower mastery
	masteryPenalty := int((100 - progress.MasteryLevel) / 5)
	priority += masteryPenalty
	
	// Higher priority for cards that have been failing
	if progress.ReviewCount > 0 {
		successRate := float64(progress.CorrectCount) / float64(progress.ReviewCount)
		if successRate < 0.8 {
			priority += int((0.8 - successRate) * 100)
		}
	}
	
	return priority
}

// CalculateMastery estimates current mastery level (0-100)
func (a *AnkiAlgorithm) CalculateMastery(progress UserProgress) float64 {
	if progress.ReviewCount == 0 {
		return 0
	}
	
	// Base mastery from success rate
	successRate := float64(progress.CorrectCount) / float64(progress.ReviewCount)
	baseMastery := successRate * 60 // Max 60 from success rate
	
	// Bonus for longer intervals (indicates good retention)
	intervalBonus := math.Log(progress.IntervalDays+1) * 10
	if intervalBonus > 30 {
		intervalBonus = 30 // Cap at 30 points
	}
	
	// Bonus for higher ease factor
	easeBonus := (progress.EaseFactor - 1.3) * 20 // Up to 24 points for ease 2.5
	if easeBonus < 0 {
		easeBonus = 0
	}
	if easeBonus > 10 {
		easeBonus = 10
	}
	
	mastery := baseMastery + intervalBonus + easeBonus
	
	if mastery > 100 {
		mastery = 100
	}
	
	return mastery
}

// GetRecommendedStudyTime suggests optimal study duration for this word
func (a *AnkiAlgorithm) GetRecommendedStudyTime(progress UserProgress) time.Duration {
	baseTime := 30 * time.Second
	
	// More time for new cards
	if progress.ReviewCount < 3 {
		baseTime = 45 * time.Second
	}
	
	// More time for difficult cards
	if progress.MasteryLevel < 50 {
		baseTime += 15 * time.Second
	}
	
	// Less time for well-known cards
	if progress.MasteryLevel > 80 {
		baseTime = 20 * time.Second
	}
	
	return baseTime
}

// GetMetrics returns algorithm performance metrics
func (a *AnkiAlgorithm) GetMetrics(userProgresses []UserProgress) AlgorithmMetrics {
	if len(userProgresses) == 0 {
		return AlgorithmMetrics{}
	}
	
	var totalRetention, totalInterval, totalMastery float64
	totalCards := len(userProgresses)
	
	for _, progress := range userProgresses {
		if progress.ReviewCount > 0 {
			retention := float64(progress.CorrectCount) / float64(progress.ReviewCount)
			totalRetention += retention
		}
		totalInterval += progress.IntervalDays
		totalMastery += progress.MasteryLevel
	}
	
	var avgRetention, avgInterval, avgMastery float64
	if totalCards > 0 {
		avgRetention = totalRetention / float64(totalCards)
		avgInterval = totalInterval / float64(totalCards)
		avgMastery = totalMastery / float64(totalCards)
	}
	
	// Study efficiency = mastery per review
	avgReviews := 0.0
	for _, progress := range userProgresses {
		avgReviews += float64(progress.ReviewCount)
	}
	if totalCards > 0 {
		avgReviews /= float64(totalCards)
	}
	
	efficiency := avgMastery / (avgReviews + 1) // +1 to avoid division by zero
	
	return AlgorithmMetrics{
		RetentionRate:    avgRetention,
		AverageInterval:  avgInterval,
		StudyEfficiency:  efficiency,
		UserSatisfaction: avgMastery / 100, // Use mastery as proxy for satisfaction
		LastCalculated:   time.Now(),
	}
}

// Configure allows runtime algorithm configuration
func (a *AnkiAlgorithm) Configure(params map[string]interface{}) error {
	for key, value := range params {
		switch key {
		case "initial_interval":
			if v, ok := value.(float64); ok {
				a.initialInterval = v
			}
		case "easy_interval":
			if v, ok := value.(float64); ok {
				a.easyInterval = v
			}
		case "graduating_interval":
			if v, ok := value.(float64); ok {
				a.graduatingInterval = v
			}
		case "easy_bonus":
			if v, ok := value.(float64); ok {
				a.easyBonus = v
			}
		case "hard_penalty":
			if v, ok := value.(float64); ok {
				a.hardPenalty = v
			}
		case "lapse_multiplier":
			if v, ok := value.(float64); ok {
				a.lapseMultiplier = v
			}
		case "learning_steps":
			if v, ok := value.([]float64); ok {
				a.learningSteps = v
			}
		case "relearning_steps":
			if v, ok := value.([]float64); ok {
				a.relearningSteps = v
			}
		default:
			return fmt.Errorf("unknown parameter: %s", key)
		}
	}
	return nil
}

// Helper methods

// calculateQuality converts StudyPerformance to Anki quality scale (0-4)
func (a *AnkiAlgorithm) calculateQuality(performance StudyPerformance) int {
	if !performance.IsCorrect {
		return 0 // Failed
	}
	
	// Based on confidence and response time
	baseQuality := 3 // Good
	
	if performance.ConfidenceLevel >= 4 && performance.ResponseTime < 5*time.Second {
		return 4 // Easy
	}
	
	if performance.ConfidenceLevel <= 2 || performance.ResponseTime > 30*time.Second {
		return 2 // Hard
	}
	
	return baseQuality // Good
}

// findCurrentLearningStep finds which learning step the card is currently on
func (a *AnkiAlgorithm) findCurrentLearningStep(intervalDays float64) int {
	intervalMinutes := intervalDays * 24 * 60
	
	for i, step := range a.learningSteps {
		if math.Abs(intervalMinutes-step) < 0.1 {
			return i
		}
	}
	
	return 0 // Default to first step
}

// calculateConfidence estimates confidence score based on performance history
func (a *AnkiAlgorithm) calculateConfidence(progress UserProgress) float64 {
	if progress.ReviewCount == 0 {
		return 50 // Neutral confidence for new cards
	}
	
	// Base confidence from success rate
	successRate := float64(progress.CorrectCount) / float64(progress.ReviewCount)
	baseConfidence := successRate * 70 // Max 70 from success rate
	
	// Bonus for stability (longer intervals indicate confidence)
	stabilityBonus := math.Min(progress.IntervalDays/30*20, 20) // Up to 20 points
	
	// Bonus for ease factor
	easeBonus := math.Max((progress.EaseFactor-2.0)*10, 0) // Up to 10 points
	
	confidence := baseConfidence + stabilityBonus + easeBonus
	
	if confidence > 100 {
		confidence = 100
	}
	
	return confidence
}