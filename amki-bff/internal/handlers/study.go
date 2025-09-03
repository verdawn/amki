package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"time"

	"github.com/gin-gonic/gin"
	"amki-bff/internal/logger"
)

type StudyHandler struct {
	userServiceURL string
}

func NewStudyHandler() *StudyHandler {
	userServiceURL := os.Getenv("USER_SERVICE_URL")
	if userServiceURL == "" {
		userServiceURL = "http://localhost:8081"
	}
	
	return &StudyHandler{
		userServiceURL: userServiceURL,
	}
}

// StudyStartResponse represents the combined response for starting a study session
type StudyStartResponse struct {
	// Study session data
	Words       []interface{} `json:"words"`
	IsExtraStudy bool         `json:"is_extra_study"`
	Message     string        `json:"message"`
	
	// Due words statistics
	TotalDue    int          `json:"total_due"`
	DueWords    []interface{} `json:"due_words"`
	
	// Study statistics
	Stats       interface{}  `json:"stats"`
	
	// Session metadata
	SessionType string       `json:"session_type"`
	CreatedAt   string       `json:"created_at"`
}

// StartStudySession aggregates multiple study APIs into a single response
func (h *StudyHandler) StartStudySession(c *gin.Context) {
	start := time.Now()
	userID := c.GetString("user_id")
	username := c.GetString("username")
	accessToken := c.GetString("access_token")
	
	logger.Debug("STUDY_START: Starting integrated study session | User: %s (%s)", username, userID)
	
	if accessToken == "" {
		logger.Warn("STUDY_START: No access token found | User: %s", userID)
		c.JSON(http.StatusUnauthorized, gin.H{"error": "No access token"})
		return
	}
	
	// Parse query parameters
	limit := c.DefaultQuery("limit", "20")
	decks := c.Query("decks")
	newCards := c.Query("new_cards")
	
	// Prepare response
	response := &StudyStartResponse{
		SessionType: "integrated",
		CreatedAt:   time.Now().Format(time.RFC3339),
	}
	
	// Use goroutines for concurrent API calls
	type apiResult struct {
		name string
		data interface{}
		err  error
	}
	
	results := make(chan apiResult, 3)
	
	// 1. Get study session words
	go func() {
		sessionURL := fmt.Sprintf("%s/api/study/session?limit=%s", h.userServiceURL, limit)
		if decks != "" {
			sessionURL += "&decks=" + url.QueryEscape(decks)
		}
		if newCards != "" {
			sessionURL += "&new_cards=" + url.QueryEscape(newCards)
		}
		
		data, err := h.makeAuthenticatedRequest("GET", sessionURL, accessToken)
		results <- apiResult{"session", data, err}
	}()
	
	// 2. Get due words
	go func() {
		dueURL := fmt.Sprintf("%s/api/study/due?limit=10", h.userServiceURL)
		data, err := h.makeAuthenticatedRequest("GET", dueURL, accessToken)
		results <- apiResult{"due", data, err}
	}()
	
	// 3. Get study statistics
	go func() {
		statsURL := fmt.Sprintf("%s/api/study/stats", h.userServiceURL)
		data, err := h.makeAuthenticatedRequest("GET", statsURL, accessToken)
		results <- apiResult{"stats", data, err}
	}()
	
	// Collect results
	for i := 0; i < 3; i++ {
		result := <-results
		switch result.name {
		case "session":
			if result.err != nil {
				logger.Error("STUDY_START: Session API failed | User: %s | Error: %v", userID, result.err)
				// Continue with empty session data
				response.Words = []interface{}{}
				response.Message = "No study session available"
			} else {
				if sessionData, ok := result.data.(map[string]interface{}); ok {
					if words, exists := sessionData["words"]; exists {
						if wordsArray, ok := words.([]interface{}); ok {
							response.Words = wordsArray
						}
					}
					if isExtra, exists := sessionData["is_extra_study"]; exists {
						if isExtraBool, ok := isExtra.(bool); ok {
							response.IsExtraStudy = isExtraBool
						}
					}
					if message, exists := sessionData["message"]; exists {
						if messageStr, ok := message.(string); ok {
							response.Message = messageStr
						}
					}
				}
			}
			
		case "due":
			if result.err != nil {
				logger.Error("STUDY_START: Due API failed | User: %s | Error: %v", userID, result.err)
				response.TotalDue = 0
				response.DueWords = []interface{}{}
			} else {
				if dueData, ok := result.data.(map[string]interface{}); ok {
					if totalDue, exists := dueData["total_due"]; exists {
						if totalDueFloat, ok := totalDue.(float64); ok {
							response.TotalDue = int(totalDueFloat)
						}
					}
					if words, exists := dueData["words"]; exists {
						if wordsArray, ok := words.([]interface{}); ok {
							response.DueWords = wordsArray
						}
					}
				}
			}
			
		case "stats":
			if result.err != nil {
				logger.Error("STUDY_START: Stats API failed | User: %s | Error: %v", userID, result.err)
				response.Stats = map[string]interface{}{"error": "Stats unavailable"}
			} else {
				response.Stats = result.data
			}
		}
	}
	
	totalDuration := time.Since(start)
	logger.Info("STUDY_START: Integrated study session completed | User: %s | Words: %d | Due: %d | Duration: %v", 
		userID, len(response.Words), response.TotalDue, totalDuration)
	
	c.JSON(http.StatusOK, response)
}

// makeAuthenticatedRequest makes an HTTP request with Bearer token
func (h *StudyHandler) makeAuthenticatedRequest(method, url, accessToken string) (interface{}, error) {
	client := &http.Client{}
	req, err := http.NewRequest(method, url, nil)
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}
	
	req.Header.Set("Authorization", "Bearer "+accessToken)
	req.Header.Set("Content-Type", "application/json")
	
	resp, err := client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("request failed: %w", err)
	}
	defer resp.Body.Close()
	
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("API returned status %d", resp.StatusCode)
	}
	
	var result interface{}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, fmt.Errorf("failed to decode response: %w", err)
	}
	
	return result, nil
}