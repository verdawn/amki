package main

import (
	"net/http"

	"github.com/gin-gonic/gin"
	"amki-backend/database"
	"amki-backend/controllers"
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
			"message": "AMKI Backend is running",
		})
	})

	// Auth routes
	auth := r.Group("/auth")
	{
		auth.POST("/register", controllers.Register)
		auth.POST("/login", controllers.Login)
	}

	// Admin auth routes
	adminAuth := r.Group("/admin/auth")
	{
		adminAuth.POST("/register", controllers.AdminRegister)
		adminAuth.POST("/login", controllers.AdminLogin)
	}

	// Protected routes
	api := r.Group("/api")
	api.Use(controllers.AuthMiddleware())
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
	studyAPI.Use(controllers.AuthMiddleware())
	{
		studyAPI.GET("/due", enhancedStudy.GetDueWords)
		studyAPI.POST("/submit", enhancedStudy.SubmitStudyResult)
		studyAPI.GET("/statistics", enhancedStudy.GetUserStatistics)
		studyAPI.GET("/algorithm", enhancedStudy.GetAlgorithmInfo)
		studyAPI.POST("/algorithm/configure", enhancedStudy.ConfigureAlgorithm)
		studyAPI.GET("/recommendations", enhancedStudy.GetRecommendedStudySettings)
	}

	// Admin protected routes
	adminAPI := r.Group("/admin/api")
	adminAPI.Use(controllers.AdminMiddleware())
	{
		adminAPI.GET("/profile", controllers.GetAdminProfile)
		
		// User management
		adminAPI.GET("/users", controllers.GetAllUsers)
		adminAPI.GET("/users/:id", controllers.GetUserDetails)
		adminAPI.POST("/users", controllers.CreateUser)
		adminAPI.PUT("/users/:id", controllers.UpdateUser)
		adminAPI.DELETE("/users/:id", controllers.DeleteUser)
		
		// Word management
		adminAPI.GET("/words", controllers.GetAllWords)
		adminAPI.GET("/words/ids", controllers.GetAllWordIDs)
		adminAPI.POST("/words", controllers.AdminCreateWord)
		adminAPI.PUT("/words/:id/status", controllers.UpdateWordStatus)
		adminAPI.PUT("/words/:id", controllers.AdminUpdateWord)
		adminAPI.DELETE("/words/:id", controllers.AdminDeleteWord)
		
		// Deck management
		adminAPI.GET("/decks", controllers.GetAllDecks)
		adminAPI.POST("/decks", controllers.CreatePublicDeck)
		adminAPI.POST("/decks/from-file", controllers.CreatePublicDeckFromFile)
		adminAPI.PUT("/decks/:id", controllers.UpdateDeck)
		adminAPI.DELETE("/decks/:id", controllers.AdminDeleteDeck)
		adminAPI.POST("/decks/:id/clone", controllers.CloneDeck)
		adminAPI.POST("/decks/:id/words", controllers.AddWordsToDeck)
		adminAPI.DELETE("/decks/:id/words/:word_id", controllers.AdminRemoveWordFromDeck)
	}

	r.Run(":8081")
}