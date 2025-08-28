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
			"message": "AMKI Admin Service is running",
		})
	})

	// Admin auth routes
	adminAuth := r.Group("/admin/auth")
	{
		adminAuth.POST("/login", controllers.AdminLogin)
		adminAuth.POST("/refresh", controllers.AdminRefreshToken)
		adminAuth.POST("/logout", controllers.AdminLogout)
	}

	// Admin protected routes
	adminAPI := r.Group("/admin/api")
	adminAPI.Use(middleware.JWTMiddleware())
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

	r.Run("0.0.0.0:8082")
}