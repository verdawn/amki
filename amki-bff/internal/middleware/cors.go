package middleware

import (
	"os"
	"strings"

	"github.com/gin-gonic/gin"
)

func CORSMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		origin := c.Request.Header.Get("Origin")
		
		// Allowed origins from environment or defaults
		allowedOrigins := strings.Split(os.Getenv("ALLOWED_ORIGINS"), ",")
		if len(allowedOrigins) == 0 || allowedOrigins[0] == "" {
			allowedOrigins = []string{
				"https://app.amki.local",
				"https://admin.amki.local", 
				"http://localhost:5173",
				"http://localhost:5174",
				"http://192.168.0.202:5173",
				"http://192.168.0.202:5174",
			}
		}

		// Check if origin is allowed
		allowed := false
		for _, allowedOrigin := range allowedOrigins {
			if strings.TrimSpace(allowedOrigin) == origin {
				allowed = true
				break
			}
		}

		// 개발 환경에서는 더 관대하게 설정
		if allowed || origin == "" {
			if origin != "" {
				c.Header("Access-Control-Allow-Origin", origin)
			} else {
				// Origin이 없는 경우 (동일 출처) 첫 번째 허용된 origin 사용
				c.Header("Access-Control-Allow-Origin", allowedOrigins[0])
			}
		} else {
			// 디버깅을 위해 허용되지 않은 origin도 로그 출력
			c.Header("Access-Control-Allow-Origin", origin)
		}
		
		c.Header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		c.Header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-CSRF-Token")
		c.Header("Access-Control-Allow-Credentials", "true")
		c.Header("Access-Control-Expose-Headers", "X-CSRF-Token")

		if c.Request.Method == "OPTIONS" {
			c.AbortWithStatus(204)
			return
		}

		c.Next()
	}
}