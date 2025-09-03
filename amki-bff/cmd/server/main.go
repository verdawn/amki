package main

import (
	"log"
	"net/http"
	"os"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/joho/godotenv"
	"amki-bff/internal/handlers"
	"amki-bff/internal/logger"
	"amki-bff/internal/middleware"
	"amki-bff/internal/session"
)

func main() {
	// Load .env file if it exists
	if err := godotenv.Load(); err != nil {
		log.Printf("No .env file found or error loading it: %v", err)
	}

	// Initialize detailed logging with file rotation
	logDir := os.Getenv("LOG_DIR")
	if logDir == "" {
		logDir = "./logs"
	}

	// Initialize logger with 10MB max file size, keep 10 files
	if err := logger.InitLogger(logDir, 10, 10); err != nil {
		log.Fatalf("Failed to initialize logger: %v", err)
	}
	defer logger.Close()

	logger.Info("=== AMKI BFF SERVICE STARTING ===")
	logger.Info("Log directory: %s", logDir)

	// Initialize session manager
	sessionManager := session.NewManager()
	sessionManager.StartCleanupGoroutine()
	middleware.InitSessionManager(sessionManager)
	logger.Info("Session manager initialized")
	
	r := gin.Default()

	// Trust proxies (for production behind reverse proxy)
	r.SetTrustedProxies([]string{"127.0.0.1", "::1"})

	// Add detailed logging middleware (should be first)
	r.Use(middleware.DetailedRequestLogger())
	
	// Add authentication-specific logging
	r.Use(middleware.AuthenticationLogger())

	// CORS middleware - specific origins only
	r.Use(middleware.CORSMiddleware())

	// CSRF protection middleware
	r.Use(middleware.CSRFMiddleware())

	// Security headers middleware
	r.Use(middleware.SecurityHeaders())

	// Root endpoint
	r.GET("/", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"service": "AMKI BFF Service",
			"version": "v1.0.0",
			"status":  "running",
		})
	})

	// Health check endpoints (support both GET and HEAD methods)
	healthHandler := func(c *gin.Context) {
		logger.Debug("Health check requested from %s", c.ClientIP())
		c.JSON(http.StatusOK, gin.H{
			"status":  "healthy",
			"service": "AMKI BFF Service",
			"timestamp": time.Now().Unix(),
		})
	}
	
	r.GET("/health", healthHandler)
	r.HEAD("/health", healthHandler)
	
	// API health endpoint for consistency
	r.GET("/api/health", healthHandler)
	r.HEAD("/api/health", healthHandler)

	// OpenAPI specification endpoint
	r.GET("/openapi.json", func(c *gin.Context) {
		logger.Debug("OpenAPI spec requested from %s", c.ClientIP())
		yamlContent, err := os.ReadFile("openapi.yaml")
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "OpenAPI spec not found"})
			return
		}
		
		// Convert YAML to JSON (simplified - return YAML for now)
		c.Header("Content-Type", "application/x-yaml")
		c.Data(http.StatusOK, "application/x-yaml", yamlContent)
	})


	// Session management routes (no middleware needed)
	sessionHandler := handlers.NewSessionHandler()
	sessionRoutes := r.Group("/api/session")
	{
		sessionRoutes.POST("/login", sessionHandler.Login)
		sessionRoutes.GET("/callback", sessionHandler.Callback) 
		sessionRoutes.POST("/refresh", sessionHandler.Refresh)
		sessionRoutes.POST("/logout", sessionHandler.Logout)
		sessionRoutes.GET("/status", sessionHandler.Status)
	}

	// Proxy routes to backend services
	proxyHandler := handlers.NewProxyHandler()
	
	// Study integration handler for combined APIs
	studyHandler := handlers.NewStudyHandler()
	
	// User service proxy (with session validation) - based on OpenAPI spec 8081
	api := r.Group("/api")
	api.Use(middleware.SessionRequired())
	{
		// Profile management
		api.GET("/profile", proxyHandler.ProxyToUserService)
		
		// Analytics and learning stats
		api.GET("/analytics/learning", proxyHandler.ProxyToUserService)
		
		// Study session management - integrated endpoint
		api.GET("/study/start", studyHandler.StartStudySession)
		
		// Study action endpoints (keep these)
		api.POST("/study/sessions", proxyHandler.ProxyToUserService)
		api.PUT("/study/sessions/:id/complete", proxyHandler.ProxyToUserService)
		api.POST("/study/answer", proxyHandler.ProxyToUserService)
		
		// Word learning management
		api.GET("/words", proxyHandler.ProxyToUserService)
		api.POST("/words", proxyHandler.ProxyToUserService)
		api.PUT("/words/:id", proxyHandler.ProxyToUserService)
		api.DELETE("/words/:id", proxyHandler.ProxyToUserService)
		
		// Deck management (personal decks)
		api.GET("/decks", proxyHandler.ProxyToUserService)
		api.POST("/decks", proxyHandler.ProxyToUserService)
		api.GET("/decks/:id", proxyHandler.ProxyToUserService)
		api.DELETE("/decks/:id", proxyHandler.ProxyToUserService)
		
		// Deck word management
		api.POST("/decks/:id/words", proxyHandler.ProxyToUserService)
		api.DELETE("/decks/:id/words/:word_id", proxyHandler.ProxyToUserService)
		
		// Public deck management
		api.GET("/public-decks", proxyHandler.ProxyToUserService)
		api.POST("/public-decks/:id/copy", proxyHandler.ProxyToUserService)
	}
	
	// Auth info endpoint (no session required for compatibility)
	r.GET("/auth/info", proxyHandler.ProxyToUserService)

	// Admin service proxy (with admin session validation) - based on OpenAPI spec 8082
	adminAPI := r.Group("/admin/api")
	adminAPI.Use(middleware.AdminSessionRequired())
	{
		// Deck management
		adminAPI.GET("/decks", proxyHandler.ProxyToAdminService)
		
		// User management
		adminAPI.GET("/users", proxyHandler.ProxyToAdminService)
		adminAPI.POST("/users", proxyHandler.ProxyToAdminService)
		
		// Word management
		adminAPI.GET("/words", proxyHandler.ProxyToAdminService)
		adminAPI.POST("/words", proxyHandler.ProxyToAdminService)
		adminAPI.PUT("/words/:id", proxyHandler.ProxyToAdminService)
		adminAPI.DELETE("/words/:id", proxyHandler.ProxyToAdminService)
	}
	
	// Admin auth endpoint (no session required for login)
	r.POST("/admin/auth/login", proxyHandler.ProxyToAdminService)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	logger.Info("BFF Server starting on port %s (external access enabled)", port)
	logger.Info("Health endpoint: http://0.0.0.0:%s/health", port)
	logger.Info("Authentication endpoints: /api/session/*")
	logger.Info("=== SERVER READY ===")

	log.Printf("BFF Server starting on port %s (external access enabled)", port)
	log.Fatal(r.Run("0.0.0.0:" + port))
}