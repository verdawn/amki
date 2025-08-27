package middleware

import "github.com/gin-gonic/gin"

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
		// Check for session cookie
		sessionID, err := c.Cookie("session_id")
		if err != nil || sessionID == "" {
			c.JSON(401, gin.H{"error": "authentication required"})
			c.Abort()
			return
		}

		// TODO: Validate session with Redis/database
		// For now, just check cookie exists
		c.Set("session_id", sessionID)
		c.Next()
	}
}

func AdminSessionRequired() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Check for admin session cookie
		adminSessionID, err := c.Cookie("admin_session_id") 
		if err != nil || adminSessionID == "" {
			c.JSON(401, gin.H{"error": "admin authentication required"})
			c.Abort()
			return
		}

		// TODO: Validate admin session and check for 2FA
		// For now, just check cookie exists
		c.Set("admin_session_id", adminSessionID)
		c.Next()
	}
}