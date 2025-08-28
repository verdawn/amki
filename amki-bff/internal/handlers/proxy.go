package handlers

import (
	"bytes"
	"io"
	"net/http"
	"net/url"
	"os"
	"strings"

	"github.com/gin-gonic/gin"
)

type ProxyHandler struct {
	userServiceURL  string
	adminServiceURL string
}

func NewProxyHandler() *ProxyHandler {
	userServiceURL := os.Getenv("USER_SERVICE_URL")
	if userServiceURL == "" {
		userServiceURL = "http://localhost:8081"
	}

	adminServiceURL := os.Getenv("ADMIN_SERVICE_URL")
	if adminServiceURL == "" {
		adminServiceURL = "http://localhost:8082"
	}

	return &ProxyHandler{
		userServiceURL:  userServiceURL,
		adminServiceURL: adminServiceURL,
	}
}

func (h *ProxyHandler) ProxyToUserService(c *gin.Context) {
	h.proxyRequest(c, h.userServiceURL, false)
}

func (h *ProxyHandler) ProxyToAdminService(c *gin.Context) {
	h.proxyRequest(c, h.adminServiceURL, true)
}

func (h *ProxyHandler) proxyRequest(c *gin.Context, targetURL string, isAdmin bool) {
	// Build target URL
	path := c.Request.URL.Path
	if isAdmin {
		// Remove /admin prefix for backend routing
		path = strings.TrimPrefix(path, "/admin")
	}
	
	targetPath := targetURL + path
	if c.Request.URL.RawQuery != "" {
		targetPath += "?" + c.Request.URL.RawQuery
	}

	// Parse target URL
	target, err := url.Parse(targetPath)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "invalid target URL"})
		return
	}

	// Read request body
	var body []byte
	if c.Request.Body != nil {
		body, err = io.ReadAll(c.Request.Body)
		if err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "failed to read request body"})
			return
		}
	}

	// Create new request
	req, err := http.NewRequest(c.Request.Method, target.String(), bytes.NewBuffer(body))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create request"})
		return
	}

	// Copy headers (except sensitive ones)
	for key, values := range c.Request.Header {
		// Skip headers that shouldn't be forwarded
		if key == "Cookie" || key == "Authorization" {
			continue
		}
		for _, value := range values {
			req.Header.Add(key, value)
		}
	}

	// Add authentication header from session
	accessToken := c.GetString("access_token")
	if accessToken != "" {
		// Pass JWT access token to backend service
		req.Header.Set("Authorization", "Bearer "+accessToken)
	}

	// Add user context headers for backend services
	if userID := c.GetString("user_id"); userID != "" {
		req.Header.Set("X-User-ID", userID)
	}
	if orgID := c.GetString("org_id"); orgID != "" {
		req.Header.Set("X-Org-ID", orgID)
	}
	if username := c.GetString("username"); username != "" {
		req.Header.Set("X-Username", username)
	}

	// Make request
	client := &http.Client{}
	resp, err := client.Do(req)
	if err != nil {
		c.JSON(http.StatusBadGateway, gin.H{"error": "backend service unavailable"})
		return
	}
	defer resp.Body.Close()

	// Copy response headers
	for key, values := range resp.Header {
		for _, value := range values {
			c.Header(key, value)
		}
	}

	// Copy response body
	respBody, err := io.ReadAll(resp.Body)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to read response"})
		return
	}

	c.Data(resp.StatusCode, resp.Header.Get("Content-Type"), respBody)
}