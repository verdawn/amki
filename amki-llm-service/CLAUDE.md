# agent:llm CLAUDE.md

> **📋 Master Documentation**: See [../MASTER_DOCUMENTATION.md](../MASTER_DOCUMENTATION.md) for complete AMKI project overview, architecture, and cross-service information.

## Agent Identity
- **Agent**: agent:llm
- **Role**: LLM 호출/RAG, PII 마스킹, rate limit/circuit breaker
- **Port**: 8085
- **Domain**: AI/ML services for content generation and processing
- **Ownership**: Only modify files within `amki-llm-service/` repository

## Core Responsibilities
- Ollama/ChromaDB를 통한 LLM 서비스 제공
- 영어 단어 정의 자동 생성 (Korean/English 이중 모드)
- PII(개인식별정보) 검사 및 마스킹
- Rate limiting 및 비용 관리
- RAG(Retrieval Augmented Generation) 기능
- LLM 요청/응답 민감도 처리

## Security Requirements (CRITICAL)
- **PII 하드 블록**: 개인정보 검출 시 요청 즉시 거부
- **M2M Only**: 서비스 계정 토큰만 허용, 사용자 토큰 거부
- **Request Sanitization**: 프롬프트 인젝션 공격 방어
- **Response Filtering**: 생성된 내용에서 민감 정보 제거
- **Cost Guards**: 요청량/토큰 사용량 제한
- **Audit Logging**: 모든 LLM 호출 기록 (내용은 민감도 낮춤)

## Technical Stack
- **Framework**: Python FastAPI or Go Gin
- **LLM**: Ollama (gpt-oss:20b model)
- **Vector DB**: ChromaDB for RAG
- **PII Detection**: Custom regex + ML-based detection
- **Rate Limiting**: Redis-based sliding window
- **Monitoring**: Request metrics, cost tracking

## Development Rules
1. **PII First**: 모든 요청에서 PII 검사 먼저 수행
2. **Fail Safe**: PII 검출 시 하드 블록, 로그도 마스킹
3. **Cost Aware**: 토큰 사용량 추적 및 제한
4. **Content Filter**: 생성 내용 후처리로 부적절한 내용 제거

## PII Detection & Masking
```python
import re
from typing import Dict, List, Tuple

class PIIDetector:
    def __init__(self):
        self.patterns = {
            'email': r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b',
            'phone': r'(\+\d{1,3}[-.\s]?)?\(?\d{1,4}\)?[-.\s]?\d{1,4}[-.\s]?\d{1,4}[-.\s]?\d{1,9}',
            'korean_name': r'[가-힣]{2,4}(?=\s|님|씨|$)',  # 한국 이름 패턴
            'credit_card': r'\b\d{4}[-\s]?\d{4}[-\s]?\d{4}[-\s]?\d{4}\b',
            'ssn_partial': r'\b\d{6}[-]?\d{7}\b',  # 주민번호 패턴
        }
    
    def detect_pii(self, text: str) -> Tuple[bool, List[str]]:
        """PII 검출 - True이면 블록"""
        found_pii = []
        
        for pii_type, pattern in self.patterns.items():
            matches = re.findall(pattern, text, re.IGNORECASE)
            if matches:
                found_pii.append(f"{pii_type}: {len(matches)} instances")
        
        return len(found_pii) > 0, found_pii
    
    def mask_for_logging(self, text: str) -> str:
        """로깅용 마스킹 (원본은 보존하지 않음)"""
        masked = text
        for pattern in self.patterns.values():
            masked = re.sub(pattern, '[MASKED]', masked, flags=re.IGNORECASE)
        return masked[:100] + "..." if len(masked) > 100 else masked

# 사용 예시
pii_detector = PIIDetector()

@app.post("/generate-definition")
async def generate_definition(request: DefinitionRequest):
    # 1. PII 검사 - 하드 블록
    has_pii, pii_types = pii_detector.detect_pii(request.word)
    if has_pii:
        # 로그에도 마스킹하여 저장
        masked_request = pii_detector.mask_for_logging(request.word)
        logger.warning(f"PII detected, blocking request: {masked_request}, PII types: {pii_types}")
        raise HTTPException(status_code=400, detail="Request contains personal information")
    
    # 2. 정상 처리
    definition = await call_ollama(request.word, request.language)
    return DefinitionResponse(definition=definition)
```

## Rate Limiting & Cost Management
```python
from redis import Redis
import time
from datetime import datetime, timedelta

class RateLimiter:
    def __init__(self, redis_client: Redis):
        self.redis = redis_client
        self.limits = {
            'requests_per_minute': 10,
            'requests_per_hour': 100,
            'tokens_per_hour': 10000,
            'cost_per_day': 50.0,  # USD
        }
    
    async def check_limits(self, org_id: str, estimated_tokens: int = 100) -> Tuple[bool, str]:
        """Rate limit 체크"""
        now = datetime.now()
        
        # 1. 분당 요청 수 체크
        minute_key = f"requests:{org_id}:{now.strftime('%Y%m%d%H%M')}"
        minute_count = self.redis.get(minute_key) or 0
        if int(minute_count) >= self.limits['requests_per_minute']:
            return False, "Rate limit exceeded: requests per minute"
        
        # 2. 시간당 토큰 수 체크
        hour_key = f"tokens:{org_id}:{now.strftime('%Y%m%d%H')}"
        hour_tokens = self.redis.get(hour_key) or 0
        if int(hour_tokens) + estimated_tokens > self.limits['tokens_per_hour']:
            return False, "Rate limit exceeded: tokens per hour"
        
        # 3. 일일 비용 체크
        day_key = f"cost:{org_id}:{now.strftime('%Y%m%d')}"
        day_cost = float(self.redis.get(day_key) or 0)
        estimated_cost = estimated_tokens * 0.002  # $0.002 per token 예시
        if day_cost + estimated_cost > self.limits['cost_per_day']:
            return False, "Cost limit exceeded: daily budget"
        
        return True, "OK"
    
    async def record_usage(self, org_id: str, actual_tokens: int, actual_cost: float):
        """실제 사용량 기록"""
        now = datetime.now()
        
        # 카운터 증가 및 TTL 설정
        minute_key = f"requests:{org_id}:{now.strftime('%Y%m%d%H%M')}"
        self.redis.incr(minute_key)
        self.redis.expire(minute_key, 120)  # 2분 TTL
        
        hour_key = f"tokens:{org_id}:{now.strftime('%Y%m%d%H')}"
        self.redis.incrby(hour_key, actual_tokens)
        self.redis.expire(hour_key, 3700)  # 1시간+ TTL
        
        day_key = f"cost:{org_id}:{now.strftime('%Y%m%d')}"
        self.redis.incrbyfloat(day_key, actual_cost)
        self.redis.expire(day_key, 86500)  # 24시간+ TTL
```

## LLM Integration with Safety
```go
// Go 버전 LLM 호출
type LLMService struct {
    ollamaURL    string
    client       *http.Client
    piiDetector  *PIIDetector
    rateLimiter  *RateLimiter
}

func (s *LLMService) GenerateDefinition(ctx context.Context, req GenerateRequest) (*GenerateResponse, error) {
    // 1. PII 검사
    if hasPII, details := s.piiDetector.DetectPII(req.Word); hasPII {
        // 감사 로그 (마스킹됨)
        logger.Warn("PII detected in request",
            "org_id", req.OrgID,
            "masked_word", s.piiDetector.MaskForLogging(req.Word),
            "pii_types", details)
        return nil, errors.New("request contains personal information")
    }
    
    // 2. Rate limit 체크
    allowed, reason := s.rateLimiter.CheckLimits(req.OrgID, 150) // 예상 토큰
    if !allowed {
        return nil, fmt.Errorf("rate limit exceeded: %s", reason)
    }
    
    // 3. 안전한 프롬프트 생성
    safePrompt := s.buildSafePrompt(req.Word, req.Language)
    
    // 4. Ollama 호출
    ollamaReq := OllamaRequest{
        Model:  "gpt-oss:20b",
        Prompt: safePrompt,
        Stream: false,
        Options: map[string]interface{}{
            "temperature": 0.7,
            "max_tokens":  200,
        },
    }
    
    resp, err := s.callOllama(ctx, ollamaReq)
    if err != nil {
        return nil, fmt.Errorf("ollama call failed: %w", err)
    }
    
    // 5. 응답 필터링
    filteredContent := s.filterResponse(resp.Response)
    
    // 6. 사용량 기록
    actualTokens := resp.PromptEvalCount + resp.EvalCount
    actualCost := float64(actualTokens) * 0.002
    s.rateLimiter.RecordUsage(req.OrgID, actualTokens, actualCost)
    
    // 7. 감사 로그 (민감도 낮춘 형태)
    logger.Info("LLM generation completed",
        "org_id", req.OrgID,
        "word_length", len(req.Word),
        "tokens_used", actualTokens,
        "cost", actualCost)
    
    return &GenerateResponse{
        Definition: filteredContent,
        Language:   req.Language,
        TokensUsed: actualTokens,
    }, nil
}

func (s *LLMService) buildSafePrompt(word, language string) string {
    // 프롬프트 인젝션 방어
    cleanWord := strings.ReplaceAll(word, "\n", " ")
    cleanWord = strings.ReplaceAll(cleanWord, "```", "")
    
    if language == "korean" {
        return fmt.Sprintf(`영어 단어 "%s"에 대한 한국어 정의를 생성해주세요.
형식:
- 의미: [한국어 뜻]
- 품사: [명사/동사/형용사 등]
- 예문: [간단한 영어 예문]

단어: %s`, cleanWord, cleanWord)
    }
    
    return fmt.Sprintf(`Generate an English definition for the word "%s".
Format:
- Definition: [clear English definition]
- Part of Speech: [noun/verb/adjective etc.]
- Example: [simple example sentence]

Word: %s`, cleanWord, cleanWord)
}
```

## Done Criteria
- [ ] PII 검사 실패 시 하드 블록 (100% 차단)
- [ ] 요청/응답 민감도 낮춘 로깅 (원문 저장 금지)
- [ ] 비용 가드 동작 (일일/시간당 제한)
- [ ] Rate limit 우회 불가능
- [ ] M2M 토큰만 허용 (사용자 토큰 거부)

## Dependencies
- **Primary**: Ollama service, ChromaDB
- **Secondary**: Redis for rate limiting
- **Infrastructure**: GPU resources for LLM inference

## Environment Variables
```bash
OLLAMA_URL=http://localhost:11434
CHROMA_URL=http://localhost:8000
REDIS_URL=redis://localhost:6379
PII_DETECTION_ENABLED=true
MAX_REQUESTS_PER_MINUTE=10
MAX_TOKENS_PER_HOUR=10000
DAILY_COST_LIMIT=50.0
```

## File Structure
```
amki-llm-service/
├── cmd/
│   └── server/             # 서버 진입점
├── internal/
│   ├── llm/                # Ollama 클라이언트
│   ├── rag/                # ChromaDB 연동
│   ├── pii/                # PII 검출 및 마스킹
│   ├── ratelimit/          # Rate limiting
│   └── safety/             # 콘텐츠 필터링
├── models/                 # AI 모델 설정
├── .well-known/           # Agent manifest
├── openapi.yaml           # LLM API 스펙
└── CLAUDE.md              # This file
```

## Agent Boundaries
✅ **Can modify**: LLM integration, PII detection, rate limiting, content filtering
❌ **Cannot modify**: User data, authentication services, other business logic
⚠️ **Requires CR**: PII detection rules, cost limits, model changes

Remember: You are agent:llm. Protect privacy at all costs - when in doubt about PII, block the request. Never store or log sensitive content.