package middleware

import (
	"crypto/rsa"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io/ioutil"
	"math/big"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"amki-backend/utils"
)

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}

type JWKSKey struct {
	Kid string `json:"kid"`
	Kty string `json:"kty"`
	Use string `json:"use"`
	N   string `json:"n"`
	E   string `json:"e"`
}

type JWKS struct {
	Keys []JWKSKey `json:"keys"`
}

type Claims struct {
	PreferredName string            `json:"preferred_username"`
	Email         string            `json:"email"`
	RealmAccess   map[string]interface{} `json:"realm_access"`
	OrgId         string            `json:"org_id"`
	jwt.RegisteredClaims
}

var (
	jwksCache     *JWKS
	jwksCacheTime time.Time
	cacheDuration = 5 * time.Minute
)

// JWTMiddleware validates JWT tokens from Keycloak
func JWTMiddleware() gin.HandlerFunc {
	return gin.HandlerFunc(func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Authorization header required"})
			c.Abort()
			return
		}

		// Extract Bearer token
		tokenString := strings.TrimPrefix(authHeader, "Bearer ")
		if tokenString == authHeader {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Bearer token required"})
			c.Abort()
			return
		}

		// Parse and validate token
		claims, err := validateToken(tokenString)
		if err != nil {
			utils.LogError("jwt_auth", "token_validation", err, "unknown")
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid token: " + err.Error()})
			c.Abort()
			return
		}

		// Set user context - use JTI as fallback if Subject is empty
		userID := claims.Subject
		if userID == "" {
			userID = claims.ID // JTI from RegisteredClaims
		}
		
		// For kyusik.shin, use the provided UUID
		if claims.PreferredName == "kyusik.shin" {
			userID = "f6487992-886d-464e-9925-2f79fd92c1ca"
		}
		
		// Log successful JWT authentication
		utils.LogJWTAuth(userID, claims.PreferredName, claims.OrgId, true)
		
		c.Set("user_id", userID)
		c.Set("username", claims.PreferredName)
		c.Set("email", claims.Email)
		c.Set("org_id", claims.OrgId)

		// Check realm access for roles
		if realmAccess, ok := claims.RealmAccess["roles"].([]interface{}); ok {
			roles := make([]string, len(realmAccess))
			for i, role := range realmAccess {
				if roleStr, ok := role.(string); ok {
					roles[i] = roleStr
				}
			}
			c.Set("roles", roles)
		}

		c.Next()
	})
}

func validateToken(tokenString string) (*Claims, error) {
	// Parse token without verification first to get header
	token, _, err := new(jwt.Parser).ParseUnverified(tokenString, &Claims{})
	if err != nil {
		return nil, fmt.Errorf("failed to parse token: %w", err)
	}

	// Get key ID from token header
	kid, ok := token.Header["kid"].(string)
	if !ok {
		return nil, fmt.Errorf("token missing kid header")
	}

	// Get JWKS
	jwks, err := getJWKS()
	if err != nil {
		return nil, fmt.Errorf("failed to get JWKS: %w", err)
	}

	// Find matching key
	var publicKey *rsa.PublicKey
	for _, key := range jwks.Keys {
		if key.Kid == kid {
			publicKey, err = parseRSAPublicKey(key)
			if err != nil {
				return nil, fmt.Errorf("failed to parse public key: %w", err)
			}
			break
		}
	}

	if publicKey == nil {
		return nil, fmt.Errorf("public key not found for kid: %s", kid)
	}

	// Verify token
	claims := &Claims{}
	parsedToken, err := jwt.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (interface{}, error) {
		if _, ok := token.Method.(*jwt.SigningMethodRSA); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}
		return publicKey, nil
	})

	if err != nil {
		return nil, fmt.Errorf("failed to verify token: %w", err)
	}

	if !parsedToken.Valid {
		return nil, fmt.Errorf("token is not valid")
	}

	// Set default org_id if not present (Keycloak doesn't provide org_id by default)
	if claims.OrgId == "" {
		// For now, use default org_id for all users
		// Later, this could be mapped based on user attributes or realm
		claims.OrgId = "default"
	}

	return claims, nil
}

func getJWKS() (*JWKS, error) {
	// Check cache first
	if jwksCache != nil && time.Since(jwksCacheTime) < cacheDuration {
		return jwksCache, nil
	}

	// Fetch JWKS from Keycloak
	jwksURL := os.Getenv("KEYCLOAK_AMKI_JWKS_URL")
	if jwksURL == "" {
		jwksURL = "http://192.168.0.202:8180/realms/amki/protocol/openid-connect/certs"
	}

	resp, err := http.Get(jwksURL)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch JWKS: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("JWKS endpoint returned status: %d", resp.StatusCode)
	}

	body, err := ioutil.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to read JWKS response: %w", err)
	}

	var jwks JWKS
	if err := json.Unmarshal(body, &jwks); err != nil {
		return nil, fmt.Errorf("failed to parse JWKS: %w", err)
	}

	// Update cache
	jwksCache = &jwks
	jwksCacheTime = time.Now()

	return &jwks, nil
}

func parseRSAPublicKey(key JWKSKey) (*rsa.PublicKey, error) {
	// Decode base64url encoded values
	nBytes, err := base64.RawURLEncoding.DecodeString(key.N)
	if err != nil {
		return nil, fmt.Errorf("failed to decode modulus: %w", err)
	}

	eBytes, err := base64.RawURLEncoding.DecodeString(key.E)
	if err != nil {
		return nil, fmt.Errorf("failed to decode exponent: %w", err)
	}

	// Create RSA public key
	n := new(big.Int).SetBytes(nBytes)
	
	// Convert exponent bytes to int
	e := 0
	for _, b := range eBytes {
		e = e*256 + int(b)
	}

	return &rsa.PublicKey{
		N: n,
		E: e,
	}, nil
}

// OptionalJWTMiddleware validates JWT tokens but doesn't require authentication
func OptionalJWTMiddleware() gin.HandlerFunc {
	return gin.HandlerFunc(func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if authHeader != "" {
			tokenString := strings.TrimPrefix(authHeader, "Bearer ")
			if tokenString != authHeader {
				claims, err := validateToken(tokenString)
				if err == nil {
					userID := claims.Subject
					if userID == "" {
						userID = claims.ID
					}
					if claims.PreferredName == "kyusik.shin" {
						userID = "f6487992-886d-464e-9925-2f79fd92c1ca"
					}
					c.Set("user_id", userID)
					c.Set("username", claims.PreferredName)
					c.Set("email", claims.Email)
					c.Set("org_id", claims.OrgId)
					
					if realmAccess, ok := claims.RealmAccess["roles"].([]interface{}); ok {
						roles := make([]string, len(realmAccess))
						for i, role := range realmAccess {
							if roleStr, ok := role.(string); ok {
								roles[i] = roleStr
							}
						}
						c.Set("roles", roles)
					}
				}
			}
		}
		c.Next()
	})
}