package utils

import (
	"os"
	"path/filepath"

	"github.com/natefinch/lumberjack"
	"github.com/sirupsen/logrus"
)

var Logger *logrus.Logger

func InitLogger() {
	Logger = logrus.New()

	// Create logs directory if it doesn't exist
	logDir := "logs"
	if err := os.MkdirAll(logDir, 0755); err != nil {
		logrus.Fatal("Failed to create log directory:", err)
	}

	// Configure log file with rotation
	logFile := &lumberjack.Logger{
		Filename:   filepath.Join(logDir, "amki-user-service.log"),
		MaxSize:    10, // megabytes
		MaxBackups: 30, // keep 30 backup files
		MaxAge:     7,  // days
		Compress:   true,
	}

	// Log to both file and stdout
	Logger.SetOutput(logFile)
	
	// Set log level from environment or default to info
	logLevel := os.Getenv("LOG_LEVEL")
	switch logLevel {
	case "debug":
		Logger.SetLevel(logrus.DebugLevel)
	case "warn":
		Logger.SetLevel(logrus.WarnLevel)
	case "error":
		Logger.SetLevel(logrus.ErrorLevel)
	default:
		Logger.SetLevel(logrus.InfoLevel)
	}

	// Use JSON formatter for structured logging
	Logger.SetFormatter(&logrus.JSONFormatter{
		TimestampFormat: "2006-01-02 15:04:05",
	})

	Logger.Info("Logger initialized with file rotation")
}

// Helper functions for common log patterns
func LogJWTAuth(userID, username, orgID string, success bool) {
	Logger.WithFields(logrus.Fields{
		"component": "jwt_auth",
		"user_id":   userID,
		"username":  username,
		"org_id":    orgID,
		"success":   success,
	}).Info("JWT authentication attempt")
}

func LogDatabaseQuery(query string, userID string, count int64, duration string) {
	Logger.WithFields(logrus.Fields{
		"component": "database",
		"query_type": query,
		"user_id":   userID,
		"count":     count,
		"duration":  duration,
	}).Info("Database query executed")
}

func LogAPIRequest(endpoint, method, userID string, statusCode int, duration string) {
	Logger.WithFields(logrus.Fields{
		"component":   "api",
		"endpoint":    endpoint,
		"method":      method,
		"user_id":     userID,
		"status_code": statusCode,
		"duration":    duration,
	}).Info("API request processed")
}

func LogError(component, operation string, err error, userID string) {
	Logger.WithFields(logrus.Fields{
		"component": component,
		"operation": operation,
		"user_id":   userID,
		"error":     err.Error(),
	}).Error("Operation failed")
}

func LogRLSContext(userID, orgID string, success bool) {
	Logger.WithFields(logrus.Fields{
		"component": "rls",
		"user_id":   userID,
		"org_id":    orgID,
		"success":   success,
	}).Info("RLS context setup")
}