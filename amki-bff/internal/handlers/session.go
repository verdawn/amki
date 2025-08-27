package handlers

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"amki-bff/internal/middleware"
)

type SessionHandler struct {
	// TODO: Add Keycloak client, Redis client
}

func NewSessionHandler() *SessionHandler {
	return &SessionHandler{}
}

func (h *SessionHandler) Login(c *gin.Context) {
	// TODO: Implement PKCE flow with Keycloak
	// For now, return stub response
	
	c.JSON(http.StatusOK, gin.H{
		"message": "Login initiated - redirect to Keycloak",
		"redirect_url": "/auth/realms/amki/protocol/openid_connect/auth?client_id=amki-bff&response_type=code&scope=openid&redirect_uri=http://localhost:8080/api/session/callback",
	})
}

func (h *SessionHandler) Callback(c *gin.Context) {
	// TODO: Handle OAuth callback, exchange code for tokens
	code := c.Query("code")
	if code == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "missing authorization code"})
		return
	}

	// Stub: Create session cookie
	sessionID := "stub-session-" + code
	
	// Set HttpOnly session cookie
	c.SetCookie(
		"session_id",
		sessionID,
		3600, // 1 hour
		"/",
		"",
		true,  // Secure (HTTPS only)
		true,  // HttpOnly
	)
	
	// Set CSRF token
	csrfToken := middleware.GetCSRFToken(sessionID)
	c.Header("X-CSRF-Token", csrfToken)

	c.JSON(http.StatusOK, gin.H{
		"message": "Session established",
		"csrf_token": csrfToken,
	})
}

func (h *SessionHandler) Refresh(c *gin.Context) {
	// TODO: Implement token refresh with rotation
	sessionID, err := c.Cookie("session_id")
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "no session"})
		return
	}

	// Stub: Extend session
	c.SetCookie(
		"session_id",
		sessionID,
		3600, // Extend by 1 hour
		"/",
		"",
		true,  // Secure
		true,  // HttpOnly
	)

	// Generate new CSRF token
	csrfToken := middleware.GetCSRFToken(sessionID)
	c.Header("X-CSRF-Token", csrfToken)

	c.JSON(http.StatusOK, gin.H{
		"message": "Session refreshed",
		"csrf_token": csrfToken,
	})
}

func (h *SessionHandler) Logout(c *gin.Context) {
	// TODO: Implement dual logout (Keycloak + BFF session)
	
	// Clear session cookie
	c.SetCookie(
		"session_id",
		"",
		-1, // Expire immediately
		"/",
		"",
		true,  // Secure
		true,  // HttpOnly
	)

	c.JSON(http.StatusOK, gin.H{
		"message": "Logged out",
	})
}

func (h *SessionHandler) Status(c *gin.Context) {
	sessionID, err := c.Cookie("session_id")
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{
			"authenticated": false,
		})
		return
	}

	// TODO: Validate session with Redis/database
	c.JSON(http.StatusOK, gin.H{
		"authenticated": true,
		"session_id": sessionID,
		"expires_at": time.Now().Add(time.Hour).Unix(),
	})
}