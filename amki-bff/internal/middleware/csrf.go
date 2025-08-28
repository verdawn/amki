package middleware

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"os"
	"time"

	"github.com/gin-gonic/gin"
)

var csrfSecret []byte

func init() {
	secret := os.Getenv("CSRF_SECRET")
	if secret == "" {
		secret = "default-csrf-secret-change-in-production"
	}
	csrfSecret = []byte(secret)
}

func CSRFMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Skip CSRF for GET, HEAD, OPTIONS
		if c.Request.Method == "GET" || c.Request.Method == "HEAD" || c.Request.Method == "OPTIONS" {
			c.Next()
			return
		}

		// Skip CSRF for authentication endpoints
		path := c.Request.URL.Path
		if path == "/api/session/login" || path == "/api/session/callback" {
			c.Next()
			return
		}

		// Get session ID from cookie
		sessionCookie, err := c.Cookie("session_id")
		if err != nil {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "missing session"})
			c.Abort()
			return
		}

		// Get CSRF token from header
		csrfToken := c.GetHeader("X-CSRF-Token")
		if csrfToken == "" {
			c.JSON(http.StatusForbidden, gin.H{"error": "missing CSRF token"})
			c.Abort()
			return
		}

		// Validate CSRF token
		if !validateCSRFToken(sessionCookie, csrfToken) {
			c.JSON(http.StatusForbidden, gin.H{"error": "invalid CSRF token"})
			c.Abort()
			return
		}

		c.Next()
	}
}

func generateCSRFToken(sessionID string) string {
	h := hmac.New(sha256.New, csrfSecret)
	h.Write([]byte(sessionID + time.Now().Format("2006-01-02-15"))) // Valid for 1 hour
	return hex.EncodeToString(h.Sum(nil))
}

func validateCSRFToken(sessionID, token string) bool {
	currentToken := generateCSRFToken(sessionID)
	return hmac.Equal([]byte(token), []byte(currentToken))
}

// GetCSRFToken generates CSRF token for a session
func GetCSRFToken(sessionID string) string {
	return generateCSRFToken(sessionID)
}