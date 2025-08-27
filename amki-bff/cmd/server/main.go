package main

import (
	"log"
	"net/http"
	"os"

	"github.com/gin-gonic/gin"
	"amki-bff/internal/handlers"
	"amki-bff/internal/middleware"
)

func main() {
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

	// Session management routes
	sessionHandler := handlers.NewSessionHandler()
	session := r.Group("/api/session")
	{
		session.POST("/login", sessionHandler.Login)
		session.GET("/callback", sessionHandler.Callback) 
		session.POST("/refresh", sessionHandler.Refresh)
		session.POST("/logout", sessionHandler.Logout)
		session.GET("/status", sessionHandler.Status)
	}

	// Proxy routes to backend services
	proxyHandler := handlers.NewProxyHandler()
	
	// User service proxy (with session validation)
	api := r.Group("/api")
	api.Use(middleware.SessionRequired())
	{
		api.Any("/profile", proxyHandler.ProxyToUserService)
		api.Any("/words/*path", proxyHandler.ProxyToUserService)
		api.Any("/decks/*path", proxyHandler.ProxyToUserService) 
		api.Any("/study/*path", proxyHandler.ProxyToUserService)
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