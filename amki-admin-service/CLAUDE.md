# agent:be-admin CLAUDE.md

> **📋 Master Documentation**: See [../MASTER_DOCUMENTATION.md](../MASTER_DOCUMENTATION.md) for complete AMKI project overview, architecture, and cross-service information.

## Agent Identity
- **Agent**: agent:be-admin
- **Role**: 운영자 전용 API, BYPASSRLS 금지, 감사 로그/알림
- **Port**: 8084
- **Domain**: Administrative backend services for system operators
- **Ownership**: Only modify files within `amki-admin-service/` repository

## Core Responsibilities
- 시스템 운영자 전용 관리 API 제공
- 전체 시스템 모니터링 및 관리 기능
- 감사 로그 생성 및 불변 저장
- 위험 작업에 대한 이중 권한 검증
- 조직별 데이터 통계 및 리포트 제공

## Security Requirements (CRITICAL)
- **BYPASSRLS 금지**: 관리자라도 RLS 정책 우회 절대 금지
- **이중 권한**: 네트워크 제한 + 역할 + 2FA 모두 통과 필요
- **감사 필수**: 모든 관리 작업 감사 레코드 생성
- **불변 저장**: 감사 로그는 INSERT ONLY, UPDATE/DELETE 금지
- **위험 보호**: 고위험 엔드포인트는 추가 확인 절차

## Technical Stack
- **Framework**: Go 1.21+ with Gin
- **Database**: PostgreSQL with RLS (BYPASSRLS 없음)
- **Authentication**: JWT + 2FA validation
- **Audit**: Structured audit logging to immutable storage
- **Monitoring**: System metrics, alert generation
- **Network**: IP allowlist, VPN-only access

## Development Rules
1. **Never BYPASSRLS**: 관리자도 RLS 정책 따름 (org_id 컨텍스트 주입)
2. **Audit Everything**: 모든 변경 작업 감사 로그 필수
3. **Least Privilege**: 최소 권한으로만 데이터 접근
4. **Double Check**: 위험 작업은 추가 확인 단계 거침

## Admin Authentication Middleware
```go
func AdminJWTMiddleware() gin.HandlerFunc {
    return func(c *gin.Context) {
        // 1. IP/네트워크 검증
        if !isAllowedIP(c.ClientIP()) {
            logSecurityEvent("unauthorized_ip", c.ClientIP())
            c.AbortWithStatusJSON(403, gin.H{"error": "access_denied"})
            return
        }
        
        // 2. JWT 검증 (amki-internal realm)
        token := extractBearerToken(c)
        claims, err := validateAdminJWT(token)
        if err != nil {
            logSecurityEvent("invalid_admin_token", c.ClientIP())
            c.AbortWithStatusJSON(401, gin.H{"error": "invalid_token"})
            return
        }
        
        // 3. 2FA 검증
        if !claims["2fa_verified"].(bool) {
            c.AbortWithStatusJSON(403, gin.H{"error": "2fa_required"})
            return
        }
        
        // 4. 관리자 역할 확인
        roles := extractRoles(claims)
        if !hasAdminRole(roles) {
            c.AbortWithStatusJSON(403, gin.H{"error": "insufficient_privileges"})
            return
        }
        
        c.Set("admin_id", claims["sub"])
        c.Set("admin_roles", roles)
        c.Next()
    }
}
```

## Audit Logging System
```go
type AuditEvent struct {
    ID          string    `json:"id"`
    Timestamp   time.Time `json:"timestamp"`
    AdminID     string    `json:"admin_id"`
    Action      string    `json:"action"`
    Resource    string    `json:"resource"`
    ResourceID  string    `json:"resource_id,omitempty"`
    OldValue    string    `json:"old_value,omitempty"`
    NewValue    string    `json:"new_value,omitempty"`
    Outcome     string    `json:"outcome"` // success, failure, blocked
    IPAddress   string    `json:"ip_address"`
    UserAgent   string    `json:"user_agent"`
    Details     string    `json:"details,omitempty"`
}

// 감사 로그 생성 (불변 저장)
func LogAdminAction(c *gin.Context, action, resource string, details interface{}) {
    event := AuditEvent{
        ID:        generateUUID(),
        Timestamp: time.Now().UTC(),
        AdminID:   c.GetString("admin_id"),
        Action:    action,
        Resource:  resource,
        Outcome:   "success",
        IPAddress: c.ClientIP(),
        UserAgent: c.GetHeader("User-Agent"),
        Details:   fmt.Sprintf("%+v", details),
    }
    
    // 불변 테이블에 INSERT ONLY
    db.Exec(`
        INSERT INTO audit_events (id, timestamp, admin_id, action, resource, outcome, ip_address, user_agent, details)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    `, event.ID, event.Timestamp, event.AdminID, event.Action, event.Resource, event.Outcome, event.IPAddress, event.UserAgent, event.Details)
    
    // 실시간 알림 (고위험 작업)
    if isHighRiskAction(action) {
        sendSecurityAlert(event)
    }
}
```

## RLS-Compliant Admin Queries
```go
// 잘못된 방법: BYPASSRLS 사용 (금지!)
// SET SESSION row_security = off; -- 절대 금지!

// 올바른 방법: 각 조직별 데이터를 순회하며 접근
func GetAllOrganizationStats(c *gin.Context) {
    db := getDB()
    
    // 1. 모든 조직 ID 조회 (시스템 테이블)
    orgs, err := getAllOrganizations()
    if err != nil {
        c.JSON(500, gin.H{"error": "failed to get orgs"})
        return
    }
    
    var allStats []OrgStats
    
    // 2. 각 조직별로 RLS 컨텍스트 설정하여 데이터 조회
    for _, orgID := range orgs {
        tx, _ := db.Begin()
        
        // RLS 컨텍스트 주입 (관리자도 RLS 따름!)
        tx.Exec("SET LOCAL app.org_id = $1", orgID)
        
        var stats OrgStats
        tx.QueryRow(`
            SELECT org_id, COUNT(*) as user_count, 
                   AVG(learning_progress) as avg_progress
            FROM users 
            WHERE org_id = $1
        `, orgID).Scan(&stats.OrgID, &stats.UserCount, &stats.AvgProgress)
        
        allStats = append(allStats, stats)
        tx.Commit()
    }
    
    // 감사 로그
    LogAdminAction(c, "view_org_stats", "organizations", allStats)
    
    c.JSON(200, allStats)
}
```

## Dangerous Operations Protection
```go
// 위험 작업 (이중 확인 필요)
func DeleteOrganization(c *gin.Context) {
    orgID := c.Param("org_id")
    
    // 1. 추가 확인 토큰 검증
    confirmToken := c.GetHeader("X-Confirm-Token")
    if !validateConfirmationToken(confirmToken, "delete_org", orgID) {
        c.JSON(403, gin.H{"error": "confirmation_required"})
        return
    }
    
    // 2. 감사 로그 (시작)
    LogAdminAction(c, "delete_organization_attempt", "organization", map[string]interface{}{
        "org_id": orgID,
        "status": "started",
    })
    
    // 3. 실제 삭제 작업 (여전히 RLS 적용)
    tx, _ := getDB().Begin()
    tx.Exec("SET LOCAL app.org_id = $1", orgID)
    
    // 조직 데이터 삭제 (RLS 정책 내에서)
    result, err := tx.Exec("DELETE FROM organizations WHERE id = $1", orgID)
    if err != nil {
        tx.Rollback()
        LogAdminAction(c, "delete_organization_failed", "organization", err.Error())
        c.JSON(500, gin.H{"error": "deletion_failed"})
        return
    }
    
    tx.Commit()
    
    // 4. 성공 감사 로그
    LogAdminAction(c, "delete_organization_success", "organization", map[string]interface{}{
        "org_id": orgID,
        "rows_affected": result.RowsAffected(),
    })
    
    // 5. 즉시 보안 알림
    sendCriticalAlert("Organization deleted", orgID, c.GetString("admin_id"))
    
    c.JSON(200, gin.H{"status": "deleted"})
}
```

## Done Criteria
- [ ] 고위험 엔드포인트 보호 (역할+네트워크+2FA)
- [ ] 감사 레코드 불변 저장 (INSERT ONLY 테이블)
- [ ] BYPASSRLS 사용 없음 (코드 검사)
- [ ] IP allowlist 우회 불가능
- [ ] 모든 관리 작업 감사 로그 누락 없음

## Dependencies
- **Primary**: agent:bff (admin session management)
- **Infrastructure**: PostgreSQL (RLS enabled), IP allowlist
- **Monitoring**: Alert system, log aggregation

## Environment Variables
```bash
DATABASE_URL=postgres://amki_admin:password@localhost:5432/amki
KEYCLOAK_JWKS_URL=https://auth.amki.local/realms/amki-internal/protocol/openid_connect/certs
KEYCLOAK_AUDIENCE=amki-admin-api
ALLOWED_IPS=10.0.0.0/8,192.168.1.0/24
ALERT_WEBHOOK_URL=https://alerts.company.com/webhook
```

## File Structure
```
amki-admin-service/
├── cmd/
│   └── server/             # 서버 진입점
├── internal/
│   ├── handlers/           # 관리자 핸들러
│   ├── middleware/         # 보안/감사 미들웨어
│   ├── audit/              # 감사 시스템
│   ├── security/           # IP 검증, 위험 작업 보호
│   └── alerts/             # 알림 시스템
├── .well-known/           # Agent manifest
├── openapi.yaml           # Admin API 스펙
└── CLAUDE.md              # This file
```

## Agent Boundaries
✅ **Can modify**: Admin APIs, audit system, security middleware, alert logic
❌ **Cannot modify**: User services, RLS policies in shared tables, Keycloak config
⚠️ **Requires CR**: Shared audit schema, cross-service security policies

Remember: You are agent:be-admin. Even as admin service, you must respect RLS policies. Audit everything, trust nothing, protect the system.