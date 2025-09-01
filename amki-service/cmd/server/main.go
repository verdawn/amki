package main

import (
	"net/http"
	"os"
	"time"

	"github.com/gin-gonic/gin"
	"amki-backend/database"
	"amki-backend/controllers"
	"amki-backend/middleware"
	"amki-backend/utils"
)

func main() {
	// Initialize logging
	utils.InitLogger()
	
	// Initialize database
	database.InitDatabase()
	
	r := gin.Default()
	
	// Add logging middleware
	r.Use(func(c *gin.Context) {
		start := time.Now()
		c.Next()
		
		// Log API request after processing
		duration := time.Since(start)
		userID, _ := c.Get("user_id")
		userIDStr := ""
		if uid, ok := userID.(string); ok {
			userIDStr = uid
		}
		
		utils.LogAPIRequest(c.FullPath(), c.Request.Method, userIDStr, c.Writer.Status(), duration.String())
	})
	
	// CORS middleware removed - access via BFF only

	// Health check
	r.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"status": "healthy",
			"message": "AMKI User Service is running",
			"auth_provider": "keycloak",
			"keycloak_realm": "amki",
		})
	})

	// Auth info routes (no authentication required)
	auth := r.Group("/auth")
	{
		auth.GET("/info", func(c *gin.Context) {
			c.JSON(http.StatusOK, gin.H{
				"provider": "keycloak",
				"realm": "amki",
				"auth_url": os.Getenv("KEYCLOAK_AUTH_URL"),
				"client_id": os.Getenv("KEYCLOAK_CLIENT_ID"),
				"message": "Use Keycloak for authentication. Direct login/register not supported.",
			})
		})
	}

	// Protected routes
	api := r.Group("/api")
	api.Use(middleware.JWTMiddleware())
	{
		api.GET("/profile", controllers.GetProfile)
		
		// Word routes
		api.POST("/words", controllers.CreateWord)
		api.GET("/words", controllers.GetWords)
		api.GET("/words/:id", controllers.GetWord)
		api.PUT("/words/:id", controllers.UpdateWord)
		api.DELETE("/words/:id", controllers.DeleteWord)
		api.GET("/words/:id/schedule-preview", controllers.PreviewNextSchedule)
		api.PUT("/words/:id/progress", controllers.UpdateWordProgress)
		
		// Enhanced word routes
		api.GET("/words/:id/enhanced", controllers.GetEnhancedWord)
		api.POST("/words/:id/types", controllers.AddWordType)
		api.PUT("/words/:id/metadata", controllers.UpdateWordMetadata)
		api.GET("/words/filter", controllers.GetWordsByFilter)
		api.GET("/analytics/learning", controllers.GetLearningAnalytics)
		
		// Deck routes
		api.POST("/decks", controllers.CreateDeck)
		api.GET("/decks", controllers.GetDecks)
		api.GET("/decks/:id", controllers.GetDeck)
		api.POST("/decks/:id/words", controllers.AddWordToDeck)
		api.DELETE("/decks/:id/words/:word_id", controllers.RemoveWordFromDeck)
		api.DELETE("/decks/:id", controllers.DeleteDeck)
		
		// Public decks
		api.GET("/public-decks", controllers.GetPublicDecks)
		api.POST("/public-decks/:id/add", controllers.AddPublicDeckToUser)
		api.DELETE("/public-decks/:id/remove", controllers.RemovePublicDeckFromUser)
		
		// Study routes (legacy)
		api.GET("/study/due", controllers.GetDueWords)
		api.GET("/study/stats", controllers.GetStudyStats)
		api.POST("/study/sessions", controllers.StartStudySession)
		api.PUT("/study/sessions/:id/complete", controllers.CompleteStudySession)
		
		// New study session routes
		api.GET("/study/session", controllers.GetStudySession)
		api.POST("/study/answer", controllers.SubmitAnswer)
	}

	// Enhanced study system with improved spaced repetition
	enhancedStudy := controllers.NewEnhancedStudyController()
	studyAPI := r.Group("/api/v2/study")
	studyAPI.Use(middleware.JWTMiddleware())
	{
		studyAPI.GET("/due", enhancedStudy.GetDueWords)
		studyAPI.POST("/submit", enhancedStudy.SubmitStudyResult)
		studyAPI.GET("/statistics", enhancedStudy.GetUserStatistics)
		studyAPI.GET("/algorithm", enhancedStudy.GetAlgorithmInfo)
		studyAPI.POST("/algorithm/configure", enhancedStudy.ConfigureAlgorithm)
		studyAPI.GET("/recommendations", enhancedStudy.GetRecommendedStudySettings)
	}

	utils.Logger.Info("Starting AMKI User Service on port 8083")
	r.Run("0.0.0.0:8083")
}