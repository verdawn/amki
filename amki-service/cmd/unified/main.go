package main

import (
	"log"
	"net/http"
	"os"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
	"amki-backend/database"
	"amki-backend/controllers"
	"amki-backend/admin_controllers"
	"amki-backend/middleware"
	"amki-backend/admin_middleware"
	"amki-backend/utils"
	"amki-backend/openapi"
)

func createUserServer() *gin.Engine {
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

	// Add CORS middleware with credentials support
	r.Use(func(c *gin.Context) {
		origin := c.Request.Header.Get("Origin")
		// Allow specific origins for credentials mode
		allowedOrigins := []string{
			"http://localhost:5173",
			"http://127.0.0.1:5173",
			"http://192.168.0.202:5173",
			"http://localhost:5174",
			"http://127.0.0.1:5174", 
			"http://192.168.0.202:5174",
			"http://localhost:8080",
			"http://127.0.0.1:8080",
			"http://192.168.0.202:8080",
			"http://localhost:8090",
			"http://127.0.0.1:8090",
			"http://192.168.0.202:8090",
		}
		
		allowOrigin := ""
		for _, allowedOrigin := range allowedOrigins {
			if origin == allowedOrigin {
				allowOrigin = origin
				break
			}
		}
		
		// If no origin header or not in allowed list, allow localhost for development
		if allowOrigin == "" && (origin == "" || origin == "null") {
			allowOrigin = "http://localhost:5173"
		}
		
		c.Header("Access-Control-Allow-Origin", allowOrigin)
		c.Header("Access-Control-Allow-Credentials", "true")
		c.Header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		c.Header("Access-Control-Allow-Headers", "Origin, Content-Type, Content-Length, Accept-Encoding, X-CSRF-Token, Authorization")
		c.Header("Access-Control-Expose-Headers", "Content-Length")
		c.Header("Access-Control-Max-Age", "86400")
		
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
				"auth_url": "http://192.168.0.202:8180/realms/amki/protocol/openid-connect/auth",
				"client_id": "amki-user-frontend",
				"message": "Use Keycloak for authentication. Direct login/register not supported.",
			})
		})
	}

	// OpenAPI Specification endpoint
	r.GET("/openapi.json", openapi.UserServiceSpecHandler)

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
		api.POST("/public-decks/:id/copy", controllers.AddPublicDeckToUser)
		
		// Study routes - unified and improved
		api.GET("/study/due", controllers.GetDueWords)
		api.GET("/study/stats", controllers.GetStudyStats) 
		api.GET("/study/session", controllers.GetStudySession)
		api.POST("/study/answer", controllers.SubmitAnswer)
		
		// Study session management
		api.POST("/study/sessions", controllers.StartStudySession)
		api.PUT("/study/sessions/:id/complete", controllers.CompleteStudySession)
	}

	return r
}

func createAdminServer() *gin.Engine {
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

	// Add CORS middleware with credentials support
	r.Use(func(c *gin.Context) {
		origin := c.Request.Header.Get("Origin")
		// Allow specific origins for credentials mode
		allowedOrigins := []string{
			"http://localhost:5173",
			"http://127.0.0.1:5173",
			"http://192.168.0.202:5173",
			"http://localhost:5174",
			"http://127.0.0.1:5174", 
			"http://192.168.0.202:5174",
			"http://localhost:8080",
			"http://127.0.0.1:8080",
			"http://192.168.0.202:8080",
			"http://localhost:8090",
			"http://127.0.0.1:8090",
			"http://192.168.0.202:8090",
		}
		
		allowOrigin := ""
		for _, allowedOrigin := range allowedOrigins {
			if origin == allowedOrigin {
				allowOrigin = origin
				break
			}
		}
		
		// If no origin header or not in allowed list, allow localhost for development
		if allowOrigin == "" && (origin == "" || origin == "null") {
			allowOrigin = "http://localhost:5174"
		}
		
		c.Header("Access-Control-Allow-Origin", allowOrigin)
		c.Header("Access-Control-Allow-Credentials", "true")
		c.Header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		c.Header("Access-Control-Allow-Headers", "Origin, Content-Type, Content-Length, Accept-Encoding, X-CSRF-Token, Authorization")
		c.Header("Access-Control-Expose-Headers", "Content-Length")
		c.Header("Access-Control-Max-Age", "86400")
		
		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}
		c.Next()
	})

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
		// TODO: Implement refresh and logout for admin
		// adminAuth.POST("/refresh", admin_controllers.AdminRefreshToken)
		// adminAuth.POST("/logout", admin_controllers.AdminLogout)
	}

	// OpenAPI Specification endpoint
	r.GET("/openapi.json", openapi.AdminServiceSpecHandler)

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

	return r
}

func main() {
	// Load environment variables from .env file (overwrite existing ones)
	if err := godotenv.Overload(); err != nil {
		log.Printf("Warning: .env file not found, using system environment variables: %v", err)
	} else {
		log.Printf("Successfully loaded .env file with overrides")
		log.Printf("DATABASE_URL: %s", os.Getenv("DATABASE_URL"))
	}
	
	// Initialize logging
	utils.InitLogger()
	
	// Initialize database
	database.InitDatabase()
	
	// Create both servers
	userServer := createUserServer()
	adminServer := createAdminServer()
	
	// Use WaitGroup to run both servers concurrently
	var wg sync.WaitGroup
	wg.Add(2)
	
	// Start User Service
	userPort := os.Getenv("USER_SERVICE_PORT")
	if userPort == "" {
		userPort = "8081"
	}
	go func() {
		defer wg.Done()
		utils.Logger.Info("Starting AMKI User Service on port " + userPort)
		if err := userServer.Run("0.0.0.0:" + userPort); err != nil {
			utils.Logger.Error("User Service failed to start:", err)
		}
	}()
	
	// Start Admin Service
	adminPort := os.Getenv("ADMIN_SERVICE_PORT")
	if adminPort == "" {
		adminPort = "8082"
	}
	go func() {
		defer wg.Done()
		utils.Logger.Info("Starting AMKI Admin Service on port " + adminPort)
		if err := adminServer.Run("0.0.0.0:" + adminPort); err != nil {
			utils.Logger.Error("Admin Service failed to start:", err)
		}
	}()
	
	utils.Logger.Info("AMKI Unified Service started - User: " + userPort + ", Admin: " + adminPort)
	
	// Wait for both servers
	wg.Wait()
}