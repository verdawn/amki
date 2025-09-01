package middleware

import (
	"bytes"
	"fmt"
	"io"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"amki-bff/internal/logger"
)

// DetailedRequestLogger logs comprehensive request/response information
func DetailedRequestLogger() gin.HandlerFunc {
	return func(c *gin.Context) {
		startTime := time.Now()

		// Capture request body if it's not too large (max 4KB for logging)
		var requestBody []byte
		if c.Request.Body != nil && c.Request.ContentLength < 4096 {
			requestBody, _ = io.ReadAll(c.Request.Body)
			// Restore body for actual processing
			c.Request.Body = io.NopCloser(bytes.NewBuffer(requestBody))
		}

		// Get client information
		clientIP := c.ClientIP()
		userAgent := c.GetHeader("User-Agent")
		origin := c.GetHeader("Origin")
		referer := c.GetHeader("Referer")

		// Get session info if available
		sessionID, _ := c.Cookie("session_id")
		userID := c.GetString("user_id")
		username := c.GetString("username")

		// Log detailed request start
		logger.Debug("=== REQUEST START ===")
		logger.Debug("Method: %s | Path: %s | Query: %s", c.Request.Method, c.Request.URL.Path, c.Request.URL.RawQuery)
		logger.Debug("ClientIP: %s | UserAgent: %s", clientIP, userAgent)
		logger.Debug("Origin: %s | Referer: %s", origin, referer)
		logger.Debug("SessionID: %s | UserID: %s | Username: %s", sessionID, userID, username)
		
		// Log request headers (exclude sensitive ones)
		logger.Debug("Request Headers:")
		for key, values := range c.Request.Header {
			if !isSensitiveHeader(key) {
				logger.Debug("  %s: %s", key, strings.Join(values, ", "))
			} else {
				logger.Debug("  %s: [REDACTED]", key)
			}
		}

		// Log request body for non-GET requests (sanitized)
		if c.Request.Method != "GET" && len(requestBody) > 0 {
			sanitizedBody := sanitizeRequestBody(string(requestBody))
			logger.Debug("Request Body: %s", sanitizedBody)
		}

		// Use a response writer wrapper to capture response
		responseWriter := &responseWriterWrapper{
			ResponseWriter: c.Writer,
			body:          bytes.NewBufferString(""),
		}
		c.Writer = responseWriter

		// Process request
		c.Next()

		// Calculate duration
		duration := time.Since(startTime)

		// Get final user context (might be set during processing)
		finalUserID := c.GetString("user_id")
		finalSessionID, _ := c.Cookie("session_id")

		// Log response details
		statusCode := c.Writer.Status()
		logger.Debug("=== REQUEST END ===")
		logger.Debug("Status: %d | Duration: %v", statusCode, duration)
		
		// Log response headers
		logger.Debug("Response Headers:")
		for key, values := range c.Writer.Header() {
			if !isSensitiveHeader(key) {
				logger.Debug("  %s: %s", key, strings.Join(values, ", "))
			} else {
				logger.Debug("  %s: [REDACTED]", key)
			}
		}

		// Log response body if it's small and not binary
		if responseWriter.body.Len() < 2048 && isJSONOrText(c.Writer.Header().Get("Content-Type")) {
			responseBody := sanitizeResponseBody(responseWriter.body.String())
			logger.Debug("Response Body: %s", responseBody)
		}

		// Log structured request summary
		logger.LogRequest(c.Request.Method, c.Request.URL.Path, finalUserID, finalSessionID, clientIP, duration)

		// Log security events for suspicious activities
		if statusCode == 401 || statusCode == 403 {
			logger.LogSecurity("ACCESS_DENIED", clientIP, userAgent, 
				fmt.Sprintf("Path: %s, Status: %d", c.Request.URL.Path, statusCode))
		}

		// Log slow requests
		if duration > 1*time.Second {
			logger.Warn("SLOW_REQUEST: %s %s | Duration: %v | User: %s", 
				c.Request.Method, c.Request.URL.Path, duration, finalUserID)
		}

		logger.Debug("========================")
	}
}

// responseWriterWrapper captures response data
type responseWriterWrapper struct {
	gin.ResponseWriter
	body *bytes.Buffer
}

func (r *responseWriterWrapper) Write(b []byte) (int, error) {
	r.body.Write(b)
	return r.ResponseWriter.Write(b)
}

// isSensitiveHeader checks if header contains sensitive information
func isSensitiveHeader(key string) bool {
	sensitiveHeaders := []string{
		"Authorization", "Cookie", "X-CSRF-Token", "X-Api-Key", 
		"X-Auth-Token", "X-Session-Token", "Set-Cookie",
	}
	
	keyLower := strings.ToLower(key)
	for _, sensitive := range sensitiveHeaders {
		if strings.ToLower(sensitive) == keyLower {
			return true
		}
	}
	return false
}

// sanitizeRequestBody removes or masks sensitive data from request body
func sanitizeRequestBody(body string) string {
	// For development, we'll log most content but mask sensitive fields
	sensitiveFields := []string{"password", "secret", "token", "key", "credential"}
	
	result := body
	for _, field := range sensitiveFields {
		// Simple regex-like replacement for JSON fields
		if strings.Contains(strings.ToLower(result), `"`+field+`"`) {
			// This is a simple approach - in production you'd use proper JSON parsing
			result = strings.ReplaceAll(result, field, "[REDACTED]")
		}
	}
	
	// Truncate if too long
	if len(result) > 1024 {
		result = result[:1024] + "... [TRUNCATED]"
	}
	
	return result
}

// sanitizeResponseBody removes sensitive data from response body
func sanitizeResponseBody(body string) string {
	// Similar to request body sanitization
	sensitiveFields := []string{"access_token", "refresh_token", "id_token", "secret", "password"}
	
	result := body
	for _, field := range sensitiveFields {
		if strings.Contains(strings.ToLower(result), `"`+field+`"`) {
			result = strings.ReplaceAll(result, field, "[REDACTED]")
		}
	}
	
	if len(result) > 1024 {
		result = result[:1024] + "... [TRUNCATED]"
	}
	
	return result
}

// isJSONOrText checks if content type is loggable text
func isJSONOrText(contentType string) bool {
	loggableTypes := []string{"application/json", "text/", "application/xml"}
	
	contentTypeLower := strings.ToLower(contentType)
	for _, loggable := range loggableTypes {
		if strings.Contains(contentTypeLower, loggable) {
			return true
		}
	}
	return false
}

// AuthenticationLogger logs authentication-specific events
func AuthenticationLogger() gin.HandlerFunc {
	return func(c *gin.Context) {
		path := c.Request.URL.Path
		
		// Only log authentication-related paths
		if !isAuthPath(path) {
			c.Next()
			return
		}

		startTime := time.Now()
		clientIP := c.ClientIP()
		userAgent := c.GetHeader("User-Agent")
		sessionID, _ := c.Cookie("session_id")

		logger.Debug("AUTH_EVENT: Starting %s %s | IP: %s | Session: %s", 
			c.Request.Method, path, clientIP, sessionID)

		c.Next()

		duration := time.Since(startTime)
		statusCode := c.Writer.Status()
		userID := c.GetString("user_id")

		// Log authentication result
		var event string
		switch {
		case path == "/api/session/login" && statusCode == 200:
			event = "LOGIN_INITIATED"
		case path == "/api/session/callback" && statusCode == 200:
			event = "LOGIN_SUCCESS"
		case path == "/api/session/callback" && statusCode != 200:
			event = "LOGIN_FAILED"
		case path == "/api/session/logout":
			event = "LOGOUT"
		case path == "/api/session/refresh" && statusCode == 200:
			event = "TOKEN_REFRESHED"
		case path == "/api/session/refresh" && statusCode != 200:
			event = "TOKEN_REFRESH_FAILED"
		case strings.Contains(path, "/api/") && statusCode == 401:
			event = "UNAUTHORIZED_ACCESS"
		case strings.Contains(path, "/api/") && statusCode == 403:
			event = "FORBIDDEN_ACCESS"
		default:
			event = "AUTH_EVENT"
		}

		logger.LogAuth(event, userID, sessionID, 
			fmt.Sprintf("Status: %d, Duration: %v, IP: %s, UA: %s", 
				statusCode, duration, clientIP, userAgent))

		// Log security concerns
		if statusCode >= 400 {
			logger.LogSecurity(event, clientIP, userAgent, 
				fmt.Sprintf("Failed auth attempt: %s, Status: %d", path, statusCode))
		}
	}
}

// isAuthPath checks if the path is authentication-related
func isAuthPath(path string) bool {
	authPaths := []string{
		"/api/session/",
		"/api/auth/",
		"/login",
		"/logout",
		"/callback",
	}
	
	for _, authPath := range authPaths {
		if strings.Contains(path, authPath) {
			return true
		}
	}
	return false
}