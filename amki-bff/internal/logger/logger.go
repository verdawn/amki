package logger

import (
	"fmt"
	"io"
	"log"
	"os"
	"path/filepath"
	"time"
)

type LogLevel int

const (
	DEBUG LogLevel = iota
	INFO
	WARN
	ERROR
	FATAL
)

var levelStrings = map[LogLevel]string{
	DEBUG: "DEBUG",
	INFO:  "INFO",
	WARN:  "WARN",
	ERROR: "ERROR",
	FATAL: "FATAL",
}

type Logger struct {
	debugLogger *log.Logger
	infoLogger  *log.Logger
	warnLogger  *log.Logger
	errorLogger *log.Logger
	fatalLogger *log.Logger
	logFile     *os.File
	logDir      string
	maxSize     int64 // Maximum file size in bytes
	maxFiles    int   // Maximum number of log files to keep
}

var globalLogger *Logger

// InitLogger initializes the global logger with file rotation
func InitLogger(logDir string, maxSizeMB int, maxFiles int) error {
	if err := os.MkdirAll(logDir, 0755); err != nil {
		return fmt.Errorf("failed to create log directory: %w", err)
	}

	logger := &Logger{
		logDir:   logDir,
		maxSize:  int64(maxSizeMB * 1024 * 1024), // Convert MB to bytes
		maxFiles: maxFiles,
	}

	if err := logger.rotateLogFile(); err != nil {
		return fmt.Errorf("failed to initialize log file: %w", err)
	}

	globalLogger = logger
	return nil
}

// rotateLogFile creates a new log file and closes the old one if necessary
func (l *Logger) rotateLogFile() error {
	if l.logFile != nil {
		l.logFile.Close()
	}

	// Check if current log file needs rotation
	currentLogPath := filepath.Join(l.logDir, "bff.log")
	if stat, err := os.Stat(currentLogPath); err == nil && stat.Size() > l.maxSize {
		l.archiveCurrentLog()
	}

	// Create or open current log file
	file, err := os.OpenFile(currentLogPath, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0644)
	if err != nil {
		return fmt.Errorf("failed to open log file: %w", err)
	}

	l.logFile = file

	// Create multi-writer for both file and stdout (for development)
	multiWriter := io.MultiWriter(file, os.Stdout)

	// Initialize loggers with different prefixes and colors for development
	l.debugLogger = log.New(multiWriter, "[DEBUG] ", log.LstdFlags|log.Lmicroseconds|log.Lshortfile)
	l.infoLogger = log.New(multiWriter, "[INFO]  ", log.LstdFlags|log.Lmicroseconds|log.Lshortfile)
	l.warnLogger = log.New(multiWriter, "[WARN]  ", log.LstdFlags|log.Lmicroseconds|log.Lshortfile)
	l.errorLogger = log.New(multiWriter, "[ERROR] ", log.LstdFlags|log.Lmicroseconds|log.Lshortfile)
	l.fatalLogger = log.New(multiWriter, "[FATAL] ", log.LstdFlags|log.Lmicroseconds|log.Lshortfile)

	return nil
}

// archiveCurrentLog moves current log to timestamped archive
func (l *Logger) archiveCurrentLog() error {
	currentLogPath := filepath.Join(l.logDir, "bff.log")
	timestamp := time.Now().Format("2006-01-02_15-04-05")
	archivePath := filepath.Join(l.logDir, fmt.Sprintf("bff_%s.log", timestamp))

	if err := os.Rename(currentLogPath, archivePath); err != nil {
		return fmt.Errorf("failed to archive log file: %w", err)
	}

	// Cleanup old log files
	l.cleanupOldLogs()
	return nil
}

// cleanupOldLogs removes excess log files
func (l *Logger) cleanupOldLogs() {
	files, err := filepath.Glob(filepath.Join(l.logDir, "bff_*.log"))
	if err != nil {
		return
	}

	if len(files) <= l.maxFiles {
		return
	}

	// Sort files by modification time and remove oldest
	for i := 0; i < len(files)-l.maxFiles; i++ {
		os.Remove(files[i])
	}
}

// checkRotation checks if log rotation is needed
func (l *Logger) checkRotation() {
	if l.logFile == nil {
		return
	}

	stat, err := l.logFile.Stat()
	if err != nil {
		return
	}

	if stat.Size() > l.maxSize {
		l.rotateLogFile()
	}
}

// Logging methods with detailed context
func Debug(format string, v ...interface{}) {
	if globalLogger != nil {
		globalLogger.checkRotation()
		globalLogger.debugLogger.Output(2, fmt.Sprintf(format, v...))
	}
}

func Info(format string, v ...interface{}) {
	if globalLogger != nil {
		globalLogger.checkRotation()
		globalLogger.infoLogger.Output(2, fmt.Sprintf(format, v...))
	}
}

func Warn(format string, v ...interface{}) {
	if globalLogger != nil {
		globalLogger.checkRotation()
		globalLogger.warnLogger.Output(2, fmt.Sprintf(format, v...))
	}
}

func Error(format string, v ...interface{}) {
	if globalLogger != nil {
		globalLogger.checkRotation()
		globalLogger.errorLogger.Output(2, fmt.Sprintf(format, v...))
	}
}

func Fatal(format string, v ...interface{}) {
	if globalLogger != nil {
		globalLogger.checkRotation()
		globalLogger.fatalLogger.Output(2, fmt.Sprintf(format, v...))
	}
	os.Exit(1)
}

// Structured logging helpers for common use cases
func LogRequest(method, path, userID, sessionID, clientIP string, duration time.Duration) {
	Info("REQUEST: %s %s | User: %s | Session: %s | IP: %s | Duration: %v", 
		method, path, userID, sessionID, clientIP, duration)
}

func LogAuth(event, userID, sessionID, details string) {
	Info("AUTH: %s | User: %s | Session: %s | Details: %s", 
		event, userID, sessionID, details)
}

func LogSecurity(event, clientIP, userAgent, details string) {
	Warn("SECURITY: %s | IP: %s | UserAgent: %s | Details: %s", 
		event, clientIP, userAgent, details)
}

func LogKeycloak(operation, endpoint, details string, duration time.Duration) {
	Debug("KEYCLOAK: %s | Endpoint: %s | Duration: %v | Details: %s", 
		operation, endpoint, duration, details)
}

func LogProxy(targetService, method, path, userID string, statusCode int, duration time.Duration) {
	Info("PROXY: %s -> %s %s | User: %s | Status: %d | Duration: %v", 
		targetService, method, path, userID, statusCode, duration)
}

func LogSession(operation, sessionID, userID, details string) {
	Debug("SESSION: %s | SessionID: %s | UserID: %s | Details: %s", 
		operation, sessionID, userID, details)
}

func LogCSRF(operation, sessionID, result, details string) {
	Debug("CSRF: %s | SessionID: %s | Result: %s | Details: %s", 
		operation, sessionID, result, details)
}

// Close gracefully closes the logger
func Close() {
	if globalLogger != nil && globalLogger.logFile != nil {
		globalLogger.logFile.Close()
	}
}