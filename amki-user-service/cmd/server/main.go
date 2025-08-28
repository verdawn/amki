package main

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"amki-backend/database"
	"amki-backend/controllers"
	"amki-backend/middleware"
)

func main() {
	// Initialize database
	database.InitDatabase()
	
	r := gin.Default()
	
	// CORS middleware for external access
	r.Use(func(c *gin.Context) {
		c.Header("Access-Control-Allow-Origin", "*")
		c.Header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		c.Header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With")
		c.Header("Access-Control-Allow-Credentials", "true")
		
		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}
		
		c.Next()
	})

	// Health check
	r.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"status": "healthy",
			"message": "AMKI User Service is running",
		})
	})

	// Auth routes
	auth := r.Group("/auth")
	{
		auth.POST("/register", controllers.Register)
		auth.POST("/login", controllers.Login)
		auth.POST("/refresh", controllers.RefreshToken)
		auth.POST("/logout", controllers.Logout)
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

	r.Run("0.0.0.0:8081")
}