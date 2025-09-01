package middleware

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"amki-bff/internal/session"
)

// Global session manager (should be injected in production)
var globalSessionManager *session.Manager

func InitSessionManager(manager *session.Manager) {
	globalSessionManager = manager
}

func GetSessionManager() *session.Manager {
	return globalSessionManager
}

func SecurityHeaders() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Security headers
		c.Header("X-Frame-Options", "DENY")
		c.Header("X-Content-Type-Options", "nosniff")
		c.Header("X-XSS-Protection", "1; mode=block")
		c.Header("Referrer-Policy", "strict-origin-when-cross-origin")
		c.Header("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload")
		
		// Content Security Policy - restrictive for security
		csp := "default-src 'self'; " +
			"script-src 'self' 'unsafe-inline'; " +
			"style-src 'self' 'unsafe-inline'; " +
			"img-src 'self' data: https:; " +
			"font-src 'self'; " +
			"connect-src 'self'; " +
			"frame-ancestors 'none';"
		
		c.Header("Content-Security-Policy", csp)

		c.Next()
	}
}

func SessionRequired() gin.HandlerFunc {
	return func(c *gin.Context) {
		if globalSessionManager == nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "session manager not initialized"})
			c.Abort()
			return
		}

		// Get session ID from cookie
		sessionID, err := c.Cookie("session_id")
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "authentication required"})
			c.Abort()
			return
		}

		// Validate session
		currentSession, exists := globalSessionManager.GetSession(sessionID)
		if !exists {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid session"})
			c.Abort()
			return
		}

		// Check if access token is about to expire (within 5 minutes)
		tokenExpiry := currentSession.ExpiresAt
		if time.Until(tokenExpiry) < 5*time.Minute {
			// Token is expiring soon or expired, try to refresh
			if currentSession.RefreshToken != "" {
				// Refresh the token using Keycloak
				newSession, err := globalSessionManager.RefreshSession(sessionID, currentSession.RefreshToken)
				if err != nil {
					// Refresh failed, session is invalid
					globalSessionManager.DeleteSession(sessionID)
					c.JSON(http.StatusUnauthorized, gin.H{"error": "session expired, please login again"})
					c.Abort()
					return
				}
				currentSession = newSession
			} else {
				// No refresh token, session is invalid
				c.JSON(http.StatusUnauthorized, gin.H{"error": "session expired"})
				c.Abort()
				return
			}
		}

		// Store session data in context
		c.Set("session", currentSession)
		c.Set("user_id", currentSession.UserID)
		c.Set("username", currentSession.Username)
		c.Set("email", currentSession.Email)
		c.Set("org_id", currentSession.OrgID)
		c.Set("roles", currentSession.Roles)
		c.Set("access_token", currentSession.AccessToken)

		c.Next()
	}
}

func AdminSessionRequired() gin.HandlerFunc {
	return func(c *gin.Context) {
		if globalSessionManager == nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "session manager not initialized"})
			c.Abort()
			return
		}

		// Get session ID from cookie
		sessionID, err := c.Cookie("session_id")
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "authentication required"})
			c.Abort()
			return
		}

		// Validate session
		currentSession, exists := globalSessionManager.GetSession(sessionID)
		if !exists {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid session"})
			c.Abort()
			return
		}

		// Check if user has admin role
		hasAdminRole := false
		for _, role := range currentSession.Roles {
			if role == "admin" || role == "system-admin" {
				hasAdminRole = true
				break
			}
		}

		if !hasAdminRole {
			c.JSON(http.StatusForbidden, gin.H{"error": "admin privileges required"})
			c.Abort()
			return
		}

		// Store session data in context
		c.Set("session", currentSession)
		c.Set("user_id", currentSession.UserID)
		c.Set("username", currentSession.Username)
		c.Set("email", currentSession.Email)
		c.Set("org_id", currentSession.OrgID)
		c.Set("roles", currentSession.Roles)
		c.Set("access_token", currentSession.AccessToken)

		c.Next()
	}
}