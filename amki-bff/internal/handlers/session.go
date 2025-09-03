package handlers

import (
	"fmt"
	"log"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"amki-bff/internal/logger"
	"amki-bff/internal/middleware"
	"amki-bff/internal/session"
	"amki-bff/pkg/keycloak"
)

type SessionHandler struct {
	keycloakClient *keycloak.Client
	sessionManager *session.Manager
}

func NewSessionHandler() *SessionHandler {
	return &SessionHandler{
		keycloakClient: keycloak.NewClient(),
		sessionManager: middleware.GetSessionManager(),
	}
}

func (h *SessionHandler) Login(c *gin.Context) {
	clientIP := c.ClientIP()
	userAgent := c.GetHeader("User-Agent")
	logger.Info("LOGIN_START: Initiating login flow | IP: %s | UserAgent: %s", clientIP, userAgent)

	// Generate PKCE parameters
	start := time.Now()
	pkceData, err := keycloak.GeneratePKCE()
	logger.Debug("PKCE generation took: %v", time.Since(start))
	if err != nil {
		logger.Error("PKCE generation failed: %v | IP: %s", err, clientIP)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate PKCE parameters"})
		return
	}
	
	// Create a temporary session to store PKCE data
	
	// Create temporary session with PKCE data
	tempSession, err := h.sessionManager.CreateSession("", "", "", "", nil, "", "", "", nil)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create session"})
		return
	}
	
	// Store PKCE data in session
	err = h.sessionManager.StorePKCEData(tempSession.SessionID, pkceData.CodeVerifier, pkceData.State)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to store PKCE data"})
		return
	}
	
	// Set state cookie for validation
	// Use SameSiteLaxMode to allow cookie on redirect from Keycloak
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie(
		"oauth_state",
		tempSession.SessionID,
		600, // 10 minutes
		"/",
		"",
		false,  // Secure - set to false for HTTP development
		true,   // HttpOnly
	)
	
	// Get Keycloak authorization URL
	authURL := h.keycloakClient.GetAuthorizationURL(pkceData)
	
	c.JSON(http.StatusOK, gin.H{
		"message": "Login initiated",
		"redirect_url": authURL,
	})
}

func (h *SessionHandler) Callback(c *gin.Context) {
	// Get authorization code and state from callback
	code := c.Query("code")
	state := c.Query("state")
	errorParam := c.Query("error")
	
	codeSnippet := code
	if len(code) > 10 {
		codeSnippet = code[:10] + "..."
	}
	log.Printf("Callback received - code: %s, state: %s, error: %s", codeSnippet, state, errorParam)
	
	if errorParam != "" {
		// Handle OAuth errors (e.g., temporarily_unavailable, authentication_expired)
		log.Printf("OAuth error received: %s", errorParam)
		
		// Clear the old state cookie
		c.SetCookie("oauth_state", "", -1, "/", "", false, true)
		
		// Generate new PKCE data for fresh login
		log.Printf("Starting new login flow due to OAuth error: %s", errorParam)
		pkceData, err := keycloak.GeneratePKCE()
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate PKCE"})
			return
		}
		
		// Create temporary session with PKCE data
		tempSession, err := h.sessionManager.CreateSession("", "", "", "", nil, "", "", "", nil)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create session"})
			return
		}
		
		// Store PKCE data in session
		err = h.sessionManager.StorePKCEData(tempSession.SessionID, pkceData.CodeVerifier, pkceData.State)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to store PKCE data"})
			return
		}
		
		// Set state cookie for validation
		c.SetSameSite(http.SameSiteLaxMode)
		c.SetCookie("oauth_state", tempSession.SessionID, 600, "/", "", false, true)
		
		// Get Keycloak authorization URL
		authURL := h.keycloakClient.GetAuthorizationURL(pkceData)
		
		// Redirect directly to Keycloak
		c.Redirect(http.StatusFound, authURL)
		return
	}
	
	if code == "" {
		c.JSON(http.StatusBadRequest, gin.H{"error": "missing authorization code"})
		return
	}
	
	// Get state from cookie
	stateSessionID, err := c.Cookie("oauth_state")
	if err != nil {
		log.Printf("Missing state cookie: %v", err)
		// No state cookie, start fresh login
		log.Printf("Starting new login flow due to missing state cookie")
		
		// Generate new PKCE data for fresh login
		pkceData, err := keycloak.GeneratePKCE()
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate PKCE"})
			return
		}
		
		// Create temporary session with PKCE data
		tempSession, err := h.sessionManager.CreateSession("", "", "", "", nil, "", "", "", nil)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create session"})
			return
		}
		
		// Store PKCE data in session
		err = h.sessionManager.StorePKCEData(tempSession.SessionID, pkceData.CodeVerifier, pkceData.State)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to store PKCE data"})
			return
		}
		
		// Set state cookie for validation
		c.SetSameSite(http.SameSiteLaxMode)
		c.SetCookie("oauth_state", tempSession.SessionID, 600, "/", "", false, true)
		
		// Get Keycloak authorization URL
		authURL := h.keycloakClient.GetAuthorizationURL(pkceData)
		
		// Redirect directly to Keycloak
		c.Redirect(http.StatusFound, authURL)
		return
	}
	
	log.Printf("State cookie value: %s", stateSessionID)
	
	// Retrieve PKCE data using state
	codeVerifier, expectedState, err := h.sessionManager.GetPKCEData(stateSessionID)
	if err != nil {
		log.Printf("Failed to get PKCE data for session %s: %v", stateSessionID, err)
		// OAuth session expired, redirect to new login
		log.Printf("OAuth session expired, starting new login flow")
		
		// Clear the old state cookie
		c.SetCookie("oauth_state", "", -1, "/", "", false, true)
		
		// Generate new PKCE data for fresh login
		pkceData, err := keycloak.GeneratePKCE()
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate PKCE"})
			return
		}
		
		// Create temporary session with PKCE data
		tempSession, err := h.sessionManager.CreateSession("", "", "", "", nil, "", "", "", nil)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create session"})
			return
		}
		
		// Store PKCE data in session
		err = h.sessionManager.StorePKCEData(tempSession.SessionID, pkceData.CodeVerifier, pkceData.State)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to store PKCE data"})
			return
		}
		
		// Set state cookie for validation
		c.SetSameSite(http.SameSiteLaxMode)
		c.SetCookie("oauth_state", tempSession.SessionID, 600, "/", "", false, true)
		
		// Get Keycloak authorization URL
		authURL := h.keycloakClient.GetAuthorizationURL(pkceData)
		
		// Redirect directly to Keycloak
		c.Redirect(http.StatusFound, authURL)
		return
	}
	
	log.Printf("Expected state: %s, Received state: %s", expectedState, state)
	
	// Validate state parameter
	if state != expectedState {
		c.JSON(http.StatusBadRequest, gin.H{"error": "state mismatch"})
		return
	}
	
	// Exchange authorization code for tokens
	tokenResp, err := h.keycloakClient.ExchangeCodeForTokens(code, codeVerifier)
	if err != nil {
		log.Printf("Token exchange failed: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to exchange code for tokens"})
		return
	}
	
	// Validate and extract claims from ID token
	claims, err := h.keycloakClient.ValidateIDToken(tokenResp.IdToken)
	if err != nil {
		log.Printf("ID token validation failed: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "invalid ID token"})
		return
	}
	
	// Extract user information from claims
	userID, _ := claims["sub"].(string)
	username, _ := claims["preferred_username"].(string)
	email, _ := claims["email"].(string)
	orgID, _ := claims["org_id"].(string)
	
	// Extract roles (assuming they're in resource_access or realm_access)
	var roles []string
	if realmAccess, ok := claims["realm_access"].(map[string]interface{}); ok {
		if realmRoles, ok := realmAccess["roles"].([]interface{}); ok {
			for _, role := range realmRoles {
				if roleStr, ok := role.(string); ok {
					roles = append(roles, roleStr)
				}
			}
		}
	}
	
	// Create actual user session
	userSession, err := h.sessionManager.CreateSession(
		userID, username, email, orgID, roles,
		tokenResp.AccessToken, tokenResp.RefreshToken, tokenResp.IdToken,
		claims,
	)
	if err != nil {
		logger.Error("SESSION_CREATE_FAILED: %v | UserID: %s | Username: %s", err, userID, username)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create session"})
		return
	}

	logger.LogAuth("LOGIN_SUCCESS", userID, userSession.SessionID, 
		fmt.Sprintf("Username: %s, Email: %s, Roles: %v", username, email, roles))
	
	// Clean up temporary state session
	h.sessionManager.DeleteSession(stateSessionID)
	
	// Clear state cookie
	c.SetCookie("oauth_state", "", -1, "/", "", true, true)
	
	// Set session cookie
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie(
		"session_id",
		userSession.SessionID,
		3600, // 1 hour
		"/",
		"",
		false,  // Secure - set to false for HTTP development
		true,   // HttpOnly
	)
	
	// Set CSRF tokens
	if err := setCSRFTokens(c); err != nil {
		log.Printf("Failed to set CSRF tokens: %v", err)
	}
	
	// Redirect back to frontend after successful authentication
	frontendURL := "http://192.168.0.202:5173"
	c.Redirect(http.StatusFound, frontendURL)
}

func (h *SessionHandler) Refresh(c *gin.Context) {
	// Get session ID from cookie
	sessionID, err := c.Cookie("session_id")
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "no session cookie"})
		return
	}
	
	// Get current session
	currentSession, exists := h.sessionManager.GetSession(sessionID)
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "invalid session"})
		return
	}
	
	// Refresh tokens with Keycloak
	start := time.Now()
	newTokens, err := h.keycloakClient.RefreshTokens(currentSession.RefreshToken)
	duration := time.Since(start)
	logger.LogKeycloak("TOKEN_REFRESH", "refresh_token", "", duration)
	if err != nil {
		logger.Error("TOKEN_REFRESH_FAILED: %v | SessionID: %s | UserID: %s | Duration: %v", 
			err, sessionID, currentSession.UserID, duration)
		// If refresh fails, session is invalid - delete it
		h.sessionManager.DeleteSession(sessionID)
		c.SetCookie("session_id", "", -1, "/", "", true, true)
		c.JSON(http.StatusUnauthorized, gin.H{"error": "failed to refresh tokens"})
		return
	}

	logger.LogAuth("TOKEN_REFRESHED", currentSession.UserID, sessionID, 
		fmt.Sprintf("Duration: %v", duration))
	
	// Update session with new tokens
	err = h.sessionManager.UpdateSessionTokens(
		sessionID,
		newTokens.AccessToken,
		newTokens.RefreshToken,
		newTokens.IdToken,
		newTokens.ExpiresIn,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update session"})
		return
	}
	
	// Extend session cookie
	c.SetSameSite(http.SameSiteStrictMode)
	c.SetCookie(
		"session_id",
		sessionID,
		newTokens.ExpiresIn, // Use token expiration
		"/",
		"",
		true,  // Secure
		true,  // HttpOnly
	)
	
	// Refresh CSRF tokens
	if err := setCSRFTokens(c); err != nil {
		log.Printf("Failed to refresh CSRF tokens: %v", err)
	}
	
	c.JSON(http.StatusOK, gin.H{
		"message": "Session refreshed",
		"expires_at": currentSession.ExpiresAt.Unix(),
	})
}

func (h *SessionHandler) Logout(c *gin.Context) {
	// Get session ID from cookie
	sessionID, err := c.Cookie("session_id")
	if err != nil {
		// No session to logout, but still clear cookies
		h.clearAllCookies(c)
		c.JSON(http.StatusOK, gin.H{"message": "Logged out"})
		return
	}
	
	// Get current session for refresh token
	currentSession, exists := h.sessionManager.GetSession(sessionID)
	if exists && currentSession.RefreshToken != "" {
		// Logout from Keycloak (best effort)
		start := time.Now()
		err := h.keycloakClient.LogoutUser(currentSession.RefreshToken)
		duration := time.Since(start)
		logger.LogKeycloak("LOGOUT", "logout", "", duration)
		if err != nil {
			logger.Warn("KEYCLOAK_LOGOUT_FAILED: %v | UserID: %s | SessionID: %s | Duration: %v", 
				err, currentSession.UserID, sessionID, duration)
		} else {
			logger.LogAuth("KEYCLOAK_LOGOUT_SUCCESS", currentSession.UserID, sessionID, 
				fmt.Sprintf("Duration: %v", duration))
		}
	}
	
	// Delete BFF session
	h.sessionManager.DeleteSession(sessionID)
	
	// Clear all cookies
	h.clearAllCookies(c)
	
	c.JSON(http.StatusOK, gin.H{"message": "Logged out"})
}

// Helper function to clear all authentication cookies
func (h *SessionHandler) clearAllCookies(c *gin.Context) {
	cookiesToClear := []string{"session_id", "csrf_token", "oauth_state"}
	
	for _, cookieName := range cookiesToClear {
		c.SetCookie(
			cookieName,
			"",
			-1, // Expire immediately
			"/",
			"",
			true,  // Secure
			true,  // HttpOnly
		)
	}
}

// setCSRFTokens generates and sets CSRF tokens
func setCSRFTokens(c *gin.Context) error {
	// Get session ID from cookie
	sessionID, err := c.Cookie("session_id")
	if err != nil {
		return err
	}
	
	// Generate CSRF token using session ID
	csrfToken := middleware.GetCSRFToken(sessionID)
	
	// Set CSRF header for client to read
	c.Header("X-CSRF-Token", csrfToken)
	
	return nil
}

func (h *SessionHandler) Status(c *gin.Context) {
	// Get session ID from cookie
	sessionID, err := c.Cookie("session_id")
	if err != nil {
		c.JSON(http.StatusOK, gin.H{"authenticated": false})
		return
	}
	
	// Validate session
	currentSession, exists := h.sessionManager.GetSession(sessionID)
	if !exists {
		c.JSON(http.StatusOK, gin.H{"authenticated": false})
		return
	}
	
	// Check if token is close to expiry (refresh if < 5 minutes left)
	if time.Until(currentSession.ExpiresAt) < 5*time.Minute {
		// Try to refresh tokens automatically
		newTokens, err := h.keycloakClient.RefreshTokens(currentSession.RefreshToken)
		if err != nil {
			// Refresh failed, session is invalid
			h.sessionManager.DeleteSession(sessionID)
			h.clearAllCookies(c)
			c.JSON(http.StatusOK, gin.H{"authenticated": false})
			return
		}
		
		// Update session with new tokens
		h.sessionManager.UpdateSessionTokens(
			sessionID,
			newTokens.AccessToken,
			newTokens.RefreshToken,
			newTokens.IdToken,
			newTokens.ExpiresIn,
		)
		
		// Update cookie expiration
		c.SetSameSite(http.SameSiteStrictMode)
		c.SetCookie(
			"session_id",
			sessionID,
			newTokens.ExpiresIn,
			"/",
			"",
			true,  // Secure
			true,  // HttpOnly
		)
		
		// Refresh CSRF tokens
		setCSRFTokens(c)
		
		// Update session reference
		currentSession, _ = h.sessionManager.GetSession(sessionID)
	}
	
	// Set CSRF token for authenticated users
	if err := setCSRFTokens(c); err != nil {
		log.Printf("Failed to set CSRF tokens: %v", err)
	}
	
	c.JSON(http.StatusOK, gin.H{
		"authenticated": true,
		"user": gin.H{
			"id": currentSession.UserID,
			"username": currentSession.Username,
			"email": currentSession.Email,
			"org_id": currentSession.OrgID,
			"roles": currentSession.Roles,
		},
		"expires_at": currentSession.ExpiresAt.Unix(),
		"last_activity": currentSession.LastActivity.Unix(),
	})
}