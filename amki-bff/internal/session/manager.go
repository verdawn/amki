package session

import (
	"crypto/rand"
	"encoding/base64"
	"fmt"
	"sync"
	"time"
	
	"amki-bff/pkg/keycloak"
)

type Session struct {
	SessionID     string                 `json:"session_id"`
	UserID        string                 `json:"user_id"`
	Username      string                 `json:"username"`
	Email         string                 `json:"email"`
	OrgID         string                 `json:"org_id"`
	Roles         []string               `json:"roles"`
	AccessToken   string                 `json:"-"` // Never expose to browser
	RefreshToken  string                 `json:"-"` // Never expose to browser
	IDToken       string                 `json:"-"` // Never expose to browser
	ExpiresAt     time.Time              `json:"expires_at"`
	LastActivity  time.Time              `json:"last_activity"`
	CreatedAt     time.Time              `json:"created_at"`
	PKCEVerifier  string                 `json:"-"` // Store for token exchange
	PKCEState     string                 `json:"-"` // Store for state validation
	Claims        map[string]interface{} `json:"-"` // Store full token claims
	LastIntrospect time.Time             `json:"-"` // Last introspection check
}

type Manager struct {
	sessions map[string]*Session
	mutex    sync.RWMutex
	// TODO: Replace with Redis client in production
}

func NewManager() *Manager {
	return &Manager{
		sessions: make(map[string]*Session),
	}
}

// GenerateSessionID creates a cryptographically secure session ID
func (m *Manager) GenerateSessionID() (string, error) {
	bytes := make([]byte, 32) // 256 bits
	if _, err := rand.Read(bytes); err != nil {
		return "", fmt.Errorf("failed to generate session ID: %w", err)
	}
	return base64.URLEncoding.EncodeToString(bytes), nil
}

// CreateSession creates a new session
func (m *Manager) CreateSession(userID, username, email, orgID string, roles []string, 
	accessToken, refreshToken, idToken string, claims map[string]interface{}) (*Session, error) {
	
	sessionID, err := m.GenerateSessionID()
	if err != nil {
		return nil, err
	}
	
	session := &Session{
		SessionID:      sessionID,
		UserID:         userID,
		Username:       username,
		Email:          email,
		OrgID:          orgID,
		Roles:          roles,
		AccessToken:    accessToken,
		RefreshToken:   refreshToken,
		IDToken:        idToken,
		ExpiresAt:      time.Now().Add(time.Hour), // 1 hour default
		LastActivity:   time.Now(),
		CreatedAt:      time.Now(),
		Claims:         claims,
		// LastIntrospect: zero value - will trigger first introspection check
	}
	
	m.mutex.Lock()
	m.sessions[sessionID] = session
	m.mutex.Unlock()
	
	return session, nil
}

// GetSession retrieves a session by ID and validates token with Keycloak
func (m *Manager) GetSession(sessionID string) (*Session, bool) {
	m.mutex.RLock()
	session, exists := m.sessions[sessionID]
	m.mutex.RUnlock()
	
	if !exists {
		return nil, false
	}
	
	// Check if session expired
	if time.Now().After(session.ExpiresAt) {
		m.DeleteSession(sessionID)
		return nil, false
	}
	
	// Validate token with Keycloak introspection (check if revoked)
	// Only check every 30 seconds to avoid performance issues
	timeSinceLastCheck := time.Since(session.LastIntrospect)
	
	if session.AccessToken != "" && timeSinceLastCheck > 30*time.Second {
		keycloakClient := keycloak.NewClient()
		introspectResp, err := keycloakClient.IntrospectToken(session.AccessToken)
		if err != nil || !introspectResp.Active {
			// Token is revoked or invalid, delete session
			m.DeleteSession(sessionID)
			return nil, false
		}
		// Update last introspection time
		session.LastIntrospect = time.Now()
	}
	
	// Update last activity
	session.LastActivity = time.Now()
	return session, true
}

// UpdateSessionTokens updates tokens in an existing session
func (m *Manager) UpdateSessionTokens(sessionID, accessToken, refreshToken, idToken string, expiresIn int) error {
	m.mutex.Lock()
	defer m.mutex.Unlock()
	
	session, exists := m.sessions[sessionID]
	if !exists {
		return fmt.Errorf("session not found")
	}
	
	session.AccessToken = accessToken
	session.RefreshToken = refreshToken
	session.IDToken = idToken
	session.ExpiresAt = time.Now().Add(time.Duration(expiresIn) * time.Second)
	session.LastActivity = time.Now()
	
	return nil
}

// DeleteSession removes a session
func (m *Manager) DeleteSession(sessionID string) {
	m.mutex.Lock()
	delete(m.sessions, sessionID)
	m.mutex.Unlock()
}

// ExtendSession extends session expiration
func (m *Manager) ExtendSession(sessionID string, duration time.Duration) error {
	m.mutex.Lock()
	defer m.mutex.Unlock()
	
	session, exists := m.sessions[sessionID]
	if !exists {
		return fmt.Errorf("session not found")
	}
	
	session.ExpiresAt = time.Now().Add(duration)
	session.LastActivity = time.Now()
	
	return nil
}

// RefreshSession refreshes tokens using Keycloak
func (m *Manager) RefreshSession(sessionID, refreshToken string) (*Session, error) {
	m.mutex.Lock()
	defer m.mutex.Unlock()
	
	session, exists := m.sessions[sessionID]
	if !exists {
		return nil, fmt.Errorf("session not found")
	}
	
	// Call Keycloak to refresh token
	keycloakClient := keycloak.NewClient()
	tokenResp, err := keycloakClient.RefreshTokens(refreshToken)
	if err != nil {
		// Token refresh failed, delete the session
		delete(m.sessions, sessionID)
		return nil, fmt.Errorf("token refresh failed: %w", err)
	}
	
	// Update session with new tokens
	session.AccessToken = tokenResp.AccessToken
	session.RefreshToken = tokenResp.RefreshToken
	session.IDToken = tokenResp.IdToken
	session.ExpiresAt = time.Now().Add(time.Duration(tokenResp.ExpiresIn) * time.Second)
	session.LastActivity = time.Now()
	
	return session, nil
}

// StorePKCEData stores PKCE parameters for OAuth flow
func (m *Manager) StorePKCEData(sessionID, verifier, state string) error {
	m.mutex.Lock()
	defer m.mutex.Unlock()
	
	session, exists := m.sessions[sessionID]
	if !exists {
		return fmt.Errorf("session not found")
	}
	
	session.PKCEVerifier = verifier
	session.PKCEState = state
	
	return nil
}

// GetPKCEData retrieves PKCE parameters
func (m *Manager) GetPKCEData(sessionID string) (verifier, state string, err error) {
	m.mutex.RLock()
	defer m.mutex.RUnlock()
	
	session, exists := m.sessions[sessionID]
	if !exists {
		return "", "", fmt.Errorf("session not found")
	}
	
	return session.PKCEVerifier, session.PKCEState, nil
}

// CleanupExpiredSessions removes expired sessions (should be called periodically)
func (m *Manager) CleanupExpiredSessions() {
	m.mutex.Lock()
	defer m.mutex.Unlock()
	
	now := time.Now()
	for sessionID, session := range m.sessions {
		if now.After(session.ExpiresAt) {
			delete(m.sessions, sessionID)
		}
	}
}

// GetSessionCount returns the number of active sessions
func (m *Manager) GetSessionCount() int {
	m.mutex.RLock()
	defer m.mutex.RUnlock()
	return len(m.sessions)
}

// ListActiveSessions returns basic info about active sessions (for debugging)
func (m *Manager) ListActiveSessions() []map[string]interface{} {
	m.mutex.RLock()
	defer m.mutex.RUnlock()
	
	var sessions []map[string]interface{}
	for _, session := range m.sessions {
		sessions = append(sessions, map[string]interface{}{
			"session_id":    session.SessionID,
			"user_id":       session.UserID,
			"username":      session.Username,
			"org_id":        session.OrgID,
			"expires_at":    session.ExpiresAt,
			"last_activity": session.LastActivity,
			"created_at":    session.CreatedAt,
		})
	}
	return sessions
}

// StartCleanupGoroutine starts a background goroutine to cleanup expired sessions
func (m *Manager) StartCleanupGoroutine() {
	go func() {
		ticker := time.NewTicker(5 * time.Minute) // Cleanup every 5 minutes
		defer ticker.Stop()
		
		for range ticker.C {
			m.CleanupExpiredSessions()
		}
	}()
}