package main

import (
	"log"
	"net/http"
	"os"

	"github.com/gin-gonic/gin"
	"amki-bff/internal/handlers"
	"amki-bff/internal/middleware"
	"amki-bff/internal/session"
)

func main() {
	// Initialize session manager
	sessionManager := session.NewManager()
	sessionManager.StartCleanupGoroutine()
	middleware.InitSessionManager(sessionManager)
	
	r := gin.Default()

	// Trust proxies (for production behind reverse proxy)
	r.SetTrustedProxies([]string{"127.0.0.1", "::1"})

	// CORS middleware - specific origins only
	r.Use(middleware.CORSMiddleware())

	// CSRF protection middleware
	r.Use(middleware.CSRFMiddleware())

	// Security headers middleware
	r.Use(middleware.SecurityHeaders())

	// Health check
	r.GET("/health", func(c *gin.Context) {
		c.JSON(http.StatusOK, gin.H{
			"status":  "healthy",
			"service": "AMKI BFF Service",
		})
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
	
	// User service proxy (with session validation)
	api := r.Group("/api")
	api.Use(middleware.SessionRequired())
	{
		api.Any("/profile", proxyHandler.ProxyToUserService)
		api.Any("/words", proxyHandler.ProxyToUserService)
		api.Any("/words/*path", proxyHandler.ProxyToUserService)
		api.Any("/decks", proxyHandler.ProxyToUserService)
		api.Any("/decks/*path", proxyHandler.ProxyToUserService) 
		api.Any("/study", proxyHandler.ProxyToUserService)
		api.Any("/study/*path", proxyHandler.ProxyToUserService)
		api.Any("/analytics/*path", proxyHandler.ProxyToUserService)
	}

	// Admin service proxy (with admin session validation)
	adminAPI := r.Group("/admin/api")
	adminAPI.Use(middleware.AdminSessionRequired())
	{
		adminAPI.Any("/profile", proxyHandler.ProxyToAdminService)
		adminAPI.Any("/users/*path", proxyHandler.ProxyToAdminService)
		adminAPI.Any("/words/*path", proxyHandler.ProxyToAdminService)
		adminAPI.Any("/decks/*path", proxyHandler.ProxyToAdminService)
	}

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("BFF Server starting on port %s (external access enabled)", port)
	log.Fatal(r.Run("0.0.0.0:" + port))
}