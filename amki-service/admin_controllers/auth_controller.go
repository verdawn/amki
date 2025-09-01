package admin_controllers

import (
	"encoding/json"
	"fmt"
	"io/ioutil"
	"net/http"
	"net/url"
	"os"

	"github.com/gin-gonic/gin"
)

type LoginRequest struct {
	Username string `json:"username" binding:"required"`
	Password string `json:"password" binding:"required"`
}

type AuthResponse struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
	TokenType    string `json:"token_type"`
	ExpiresIn    int    `json:"expires_in"`
}

// AdminLogin handles admin login via Keycloak Internal Realm
func AdminLogin(c *gin.Context) {
	var req LoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	keycloakURL := os.Getenv("KEYCLOAK_URL")
	if keycloakURL == "" {
		keycloakURL = "http://localhost:8180"
	}

	clientID := os.Getenv("KEYCLOAK_ADMIN_CLIENT_ID")
	if clientID == "" {
		clientID = "amki-admin-api"
	}

	clientSecret := os.Getenv("KEYCLOAK_ADMIN_CLIENT_SECRET")
	if clientSecret == "" {
		clientSecret = "your-admin-client-secret"
	}

	// Prepare form data for token request - use internal realm for admin
	data := url.Values{}
	data.Set("grant_type", "password")
	data.Set("client_id", clientID)
	data.Set("client_secret", clientSecret)
	data.Set("username", req.Username)
	data.Set("password", req.Password)
	data.Set("scope", "openid profile email")

	tokenURL := fmt.Sprintf("%s/realms/amki-internal/protocol/openid_connect/token", keycloakURL)

	resp, err := http.PostForm(tokenURL, data)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to authenticate with Keycloak"})
		return
	}
	defer resp.Body.Close()

	body, err := ioutil.ReadAll(resp.Body)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to read response"})
		return
	}

	if resp.StatusCode != http.StatusOK {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid credentials"})
		return
	}

	var authResp AuthResponse
	if err := json.Unmarshal(body, &authResp); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to parse response"})
		return
	}

	c.JSON(http.StatusOK, authResp)
}

// GetAdminProfile returns current admin profile from JWT token
func GetAdminProfile(c *gin.Context) {
	userID, exists := c.Get("user_id")
	if !exists {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Admin not authenticated"})
		return
	}

	username, _ := c.Get("username")
	email, _ := c.Get("email")
	orgID, _ := c.Get("org_id")
	roles, _ := c.Get("roles")

	profile := gin.H{
		"id":       userID,
		"username": username,
		"email":    email,
		"org_id":   orgID,
		"roles":    roles,
		"is_admin": true,
	}

	c.JSON(http.StatusOK, profile)
}

// AdminRefreshToken handles admin token refresh
func AdminRefreshToken(c *gin.Context) {
	type RefreshRequest struct {
		RefreshToken string `json:"refresh_token" binding:"required"`
	}

	var req RefreshRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	keycloakURL := os.Getenv("KEYCLOAK_URL")
	if keycloakURL == "" {
		keycloakURL = "http://localhost:8180"
	}

	clientID := os.Getenv("KEYCLOAK_ADMIN_CLIENT_ID")
	if clientID == "" {
		clientID = "amki-admin-api"
	}

	clientSecret := os.Getenv("KEYCLOAK_ADMIN_CLIENT_SECRET")
	if clientSecret == "" {
		clientSecret = "your-admin-client-secret"
	}

	// Prepare form data for token refresh
	data := url.Values{}
	data.Set("grant_type", "refresh_token")
	data.Set("client_id", clientID)
	data.Set("client_secret", clientSecret)
	data.Set("refresh_token", req.RefreshToken)

	tokenURL := fmt.Sprintf("%s/realms/amki-internal/protocol/openid_connect/token", keycloakURL)

	resp, err := http.PostForm(tokenURL, data)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to refresh token"})
		return
	}
	defer resp.Body.Close()

	body, err := ioutil.ReadAll(resp.Body)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to read response"})
		return
	}

	if resp.StatusCode != http.StatusOK {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid refresh token"})
		return
	}

	var authResp AuthResponse
	if err := json.Unmarshal(body, &authResp); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to parse response"})
		return
	}

	c.JSON(http.StatusOK, authResp)
}

// AdminLogout handles admin logout
func AdminLogout(c *gin.Context) {
	type LogoutRequest struct {
		RefreshToken string `json:"refresh_token"`
	}

	var req LogoutRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		// If no refresh token provided, just return success
		c.JSON(http.StatusOK, gin.H{"message": "Logged out successfully"})
		return
	}

	keycloakURL := os.Getenv("KEYCLOAK_URL")
	if keycloakURL == "" {
		keycloakURL = "http://localhost:8180"
	}

	clientID := os.Getenv("KEYCLOAK_ADMIN_CLIENT_ID")
	if clientID == "" {
		clientID = "amki-admin-api"
	}

	clientSecret := os.Getenv("KEYCLOAK_ADMIN_CLIENT_SECRET")
	if clientSecret == "" {
		clientSecret = "your-admin-client-secret"
	}

	// Revoke refresh token
	data := url.Values{}
	data.Set("client_id", clientID)
	data.Set("client_secret", clientSecret)
	data.Set("token", req.RefreshToken)
	data.Set("token_type_hint", "refresh_token")

	logoutURL := fmt.Sprintf("%s/realms/amki-internal/protocol/openid_connect/logout", keycloakURL)

	resp, err := http.PostForm(logoutURL, data)
	if err != nil {
		// Even if logout fails, return success to client
		c.JSON(http.StatusOK, gin.H{"message": "Logged out successfully"})
		return
	}
	defer resp.Body.Close()

	c.JSON(http.StatusOK, gin.H{"message": "Logged out successfully"})
}

// Helper function to get Keycloak admin token
func getKeycloakAdminToken() (string, error) {
	keycloakURL := os.Getenv("KEYCLOAK_URL")
	if keycloakURL == "" {
		keycloakURL = "http://localhost:8180"
	}

	adminUsername := os.Getenv("KEYCLOAK_ADMIN_USERNAME")
	if adminUsername == "" {
		adminUsername = "admin"
	}

	adminPassword := os.Getenv("KEYCLOAK_ADMIN_PASSWORD")
	if adminPassword == "" {
		adminPassword = "admin123"
	}

	data := url.Values{}
	data.Set("grant_type", "password")
	data.Set("client_id", "admin-cli")
	data.Set("username", adminUsername)
	data.Set("password", adminPassword)

	tokenURL := fmt.Sprintf("%s/realms/master/protocol/openid_connect/token", keycloakURL)

	resp, err := http.PostForm(tokenURL, data)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("failed to get admin token, status: %d", resp.StatusCode)
	}

	body, err := ioutil.ReadAll(resp.Body)
	if err != nil {
		return "", err
	}

	var tokenResp struct {
		AccessToken string `json:"access_token"`
	}

	if err := json.Unmarshal(body, &tokenResp); err != nil {
		return "", err
	}

	return tokenResp.AccessToken, nil
}