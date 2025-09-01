package main

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"amki-backend/database"
	"amki-backend/admin_controllers"
	"amki-backend/admin_middleware"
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
			"status":       "healthy",
			"message":      "AMKI Admin Service is running",
			"auth_provider": "keycloak",
			"keycloak_realm": "amki",
		})
	})

	// Admin auth routes
	adminAuth := r.Group("/admin/auth")
	{
		adminAuth.POST("/login", admin_controllers.AdminLogin)
		adminAuth.POST("/refresh", admin_controllers.AdminRefreshToken)
		adminAuth.POST("/logout", admin_controllers.AdminLogout)
	}

	// Admin protected routes
	adminAPI := r.Group("/admin/api")
	adminAPI.Use(admin_middleware.JWTMiddleware())
	{
		adminAPI.GET("/profile", admin_controllers.GetAdminProfile)
		
		// User management
		adminAPI.GET("/users", admin_controllers.GetAllUsers)
		adminAPI.GET("/users/:id", admin_controllers.GetUserDetails)
		adminAPI.POST("/users", admin_controllers.CreateUser)
		adminAPI.PUT("/users/:id", admin_controllers.UpdateUser)
		adminAPI.DELETE("/users/:id", admin_controllers.DeleteUser)
		
		// Word management
		adminAPI.GET("/words", admin_controllers.GetAllWords)
		adminAPI.GET("/words/ids", admin_controllers.GetAllWordIDs)
		adminAPI.POST("/words", admin_controllers.AdminCreateWord)
		adminAPI.PUT("/words/:id/status", admin_controllers.UpdateWordStatus)
		adminAPI.PUT("/words/:id", admin_controllers.AdminUpdateWord)
		adminAPI.DELETE("/words/:id", admin_controllers.AdminDeleteWord)
		
		// Deck management
		adminAPI.GET("/decks", admin_controllers.GetAllDecks)
		adminAPI.POST("/decks", admin_controllers.CreatePublicDeck)
		adminAPI.POST("/decks/from-file", admin_controllers.CreatePublicDeckFromFile)
		adminAPI.PUT("/decks/:id", admin_controllers.UpdateDeck)
		adminAPI.DELETE("/decks/:id", admin_controllers.AdminDeleteDeck)
		adminAPI.POST("/decks/:id/clone", admin_controllers.CloneDeck)
		adminAPI.POST("/decks/:id/words", admin_controllers.AddWordsToDeck)
		adminAPI.DELETE("/decks/:id/words/:word_id", admin_controllers.AdminRemoveWordFromDeck)
	}

	utils.Logger.Info("Starting AMKI Admin Service on port 8084")
	r.Run("0.0.0.0:8084")
}