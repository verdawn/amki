package database

import (
	"database/sql"
	"fmt"
	"log"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// WithOrgContext creates a database transaction with org_id context for RLS
func WithOrgContext(c *gin.Context, db *gorm.DB) (*gorm.DB, error) {
	orgID := c.GetString("org_id")
	if orgID == "" {
		return nil, fmt.Errorf("missing org_id in context")
	}

	// Begin transaction
	tx := db.Begin()
	if tx.Error != nil {
		return nil, fmt.Errorf("failed to begin transaction: %w", tx.Error)
	}

	// Set org_id context for RLS (Row Level Security)
	err := tx.Exec("SET LOCAL app.org_id = ?", orgID).Error
	if err != nil {
		tx.Rollback()
		return nil, fmt.Errorf("failed to set org context: %w", err)
	}

	log.Printf("Set org_id context: %s", orgID)
	return tx, nil
}

// WithOrgContextSQL creates a SQL transaction with org_id context for RLS
func WithOrgContextSQL(c *gin.Context, sqlDB *sql.DB) (*sql.Tx, error) {
	orgID := c.GetString("org_id")
	if orgID == "" {
		return nil, fmt.Errorf("missing org_id in context")
	}

	// Begin transaction
	tx, err := sqlDB.Begin()
	if err != nil {
		return nil, fmt.Errorf("failed to begin transaction: %w", err)
	}

	// Set org_id context for RLS (Row Level Security)
	_, err = tx.Exec("SET LOCAL app.org_id = $1", orgID)
	if err != nil {
		tx.Rollback()
		return nil, fmt.Errorf("failed to set org context: %w", err)
	}

	log.Printf("Set org_id context: %s", orgID)
	return tx, nil
}

// GetOrgID extracts org_id from gin context
func GetOrgID(c *gin.Context) (string, error) {
	orgID := c.GetString("org_id")
	if orgID == "" {
		return "", fmt.Errorf("missing org_id in context")
	}
	return orgID, nil
}

// GetUserID extracts user_id from gin context (Keycloak sub claim)
func GetUserID(c *gin.Context) (string, error) {
	userID := c.GetString("user_id")
	if userID == "" {
		return "", fmt.Errorf("missing user_id in context")
	}
	return userID, nil
}

// GetKeycloakUserID is an alias for GetUserID for clarity
func GetKeycloakUserID(c *gin.Context) (string, error) {
	return GetUserID(c)
}