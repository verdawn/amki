package utils

import (
	"errors"
	"github.com/gin-gonic/gin"
)

// GetUserID extracts user ID from gin context and validates it
func GetUserID(c *gin.Context) (string, error) {
	userIDInterface, exists := c.Get("user_id")
	if !exists {
		return "", errors.New("user_id not found in context")
	}
	
	userID, ok := userIDInterface.(string)
	if !ok || userID == "" {
		return "", errors.New("invalid user_id in context")
	}
	
	return userID, nil
}

// GetOrgID extracts org ID from gin context and validates it
func GetOrgID(c *gin.Context) (string, error) {
	orgIDInterface, exists := c.Get("org_id")
	if !exists {
		return "default", nil // Default org if not specified
	}
	
	orgID, ok := orgIDInterface.(string)
	if !ok || orgID == "" {
		return "default", nil
	}
	
	return orgID, nil
}