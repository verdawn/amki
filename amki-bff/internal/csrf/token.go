package csrf

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"fmt"
	"os"
	"strings"
	"time"
)

var (
	csrfSecret []byte
)

func init() {
	// Initialize CSRF secret from environment or generate one
	secretKey := os.Getenv("CSRF_SECRET")
	if secretKey == "" {
		// Generate a random secret for development
		secret := make([]byte, 32)
		rand.Read(secret)
		csrfSecret = secret
	} else {
		csrfSecret = []byte(secretKey)
	}
}

// GenerateToken creates a CSRF token for a session
func GenerateToken(sessionID string) string {
	timestamp := time.Now().Unix()
	message := fmt.Sprintf("%s:%d", sessionID, timestamp)
	
	h := hmac.New(sha256.New, csrfSecret)
	h.Write([]byte(message))
	signature := h.Sum(nil)
	
	// Combine message and signature
	token := fmt.Sprintf("%s.%s", 
		base64.URLEncoding.EncodeToString([]byte(message)),
		base64.URLEncoding.EncodeToString(signature))
	
	return token
}

// ValidateToken validates a CSRF token against a session
func ValidateToken(sessionID, token string) bool {
	if token == "" || sessionID == "" {
		return false
	}
	
	// Split token into message and signature
	parts := strings.Split(token, ".")
	if len(parts) != 2 {
		return false
	}
	
	// Decode message
	messageBytes, err := base64.URLEncoding.DecodeString(parts[0])
	if err != nil {
		return false
	}
	message := string(messageBytes)
	
	// Decode provided signature
	providedSig, err := base64.URLEncoding.DecodeString(parts[1])
	if err != nil {
		return false
	}
	
	// Calculate expected signature
	h := hmac.New(sha256.New, csrfSecret)
	h.Write(messageBytes)
	expectedSig := h.Sum(nil)
	
	// Compare signatures (constant time comparison)
	if !hmac.Equal(providedSig, expectedSig) {
		return false
	}
	
	// Verify session ID matches
	parts = strings.Split(message, ":")
	if len(parts) != 2 || parts[0] != sessionID {
		return false
	}
	
	// Verify token is not too old (max 1 hour)
	timestamp, err := time.Parse("1706742000", parts[1]) // Unix timestamp format
	if err != nil {
		return false
	}
	
	if time.Since(timestamp) > time.Hour {
		return false
	}
	
	return true
}

// GenerateDoubleSubmitToken creates a double submit token pair
// Returns: (cookieToken, headerToken)
func GenerateDoubleSubmitToken() (string, string, error) {
	// Generate random token
	randomBytes := make([]byte, 32)
	if _, err := rand.Read(randomBytes); err != nil {
		return "", "", fmt.Errorf("failed to generate random token: %w", err)
	}
	
	baseToken := base64.URLEncoding.EncodeToString(randomBytes)
	
	// Create HMAC-signed version for cookie
	h := hmac.New(sha256.New, csrfSecret)
	h.Write(randomBytes)
	signature := h.Sum(nil)
	
	cookieToken := fmt.Sprintf("%s.%s", baseToken, base64.URLEncoding.EncodeToString(signature))
	headerToken := baseToken // Plain token for header
	
	return cookieToken, headerToken, nil
}

// ValidateDoubleSubmitToken validates double submit tokens
func ValidateDoubleSubmitToken(cookieToken, headerToken string) bool {
	if cookieToken == "" || headerToken == "" {
		return false
	}
	
	// Split cookie token
	parts := strings.Split(cookieToken, ".")
	if len(parts) != 2 {
		return false
	}
	
	cookieBase := parts[0]
	providedSig, err := base64.URLEncoding.DecodeString(parts[1])
	if err != nil {
		return false
	}
	
	// Verify header token matches cookie base
	if cookieBase != headerToken {
		return false
	}
	
	// Verify signature
	tokenBytes, err := base64.URLEncoding.DecodeString(cookieBase)
	if err != nil {
		return false
	}
	
	h := hmac.New(sha256.New, csrfSecret)
	h.Write(tokenBytes)
	expectedSig := h.Sum(nil)
	
	return hmac.Equal(providedSig, expectedSig)
}