# 데이터 품질 개선 도구 개발 계획

## 개요
AMKI의 학습 효과를 극대화하기 위해 모든 단어 데이터의 품질을 체계적으로 개선하는 도구들을 개발합니다.

## 현재 데이터 상태 분석

### 기존 단어 테이블 구조
```sql
words (
  id INTEGER PRIMARY KEY,
  word VARCHAR NOT NULL,
  korean_def TEXT,
  english_def TEXT,
  pronunciation VARCHAR,
  etymology TEXT,
  status VARCHAR DEFAULT 'complete',
  error_message TEXT,
  created_at DATETIME,
  updated_at DATETIME
)
```

### 확장된 메타데이터 테이블
```sql
word_types (
  id INTEGER PRIMARY KEY,
  word_id INTEGER,
  type VARCHAR, -- noun, verb, adjective, etc.
  is_primary BOOLEAN,
  created_at DATETIME
)

word_metadata (
  id INTEGER PRIMARY KEY,
  word_id INTEGER,
  frequency_rank INTEGER,
  category VARCHAR, -- academic, business, casual, etc.
  tags TEXT, -- JSON array
  phonetic_ipa VARCHAR,
  audio_url VARCHAR,
  example_sentences TEXT, -- JSON array
  notes TEXT,
  source VARCHAR,
  word_length INTEGER,
  syllable_count INTEGER,
  is_compound BOOLEAN,
  root_word VARCHAR,
  language_origin VARCHAR,
  created_at DATETIME,
  updated_at DATETIME
)
```

---

## 1단계: 기존 단어 품사 자동 분류

### 목표
모든 기존 단어에 대해 정확한 품사 정보를 자동으로 분류하고 검증

### 구현 계획

#### A. Python 기반 품사 태깅 도구
```python
# tools/pos_tagger.py
import spacy
import sqlite3
from typing import List, Dict

class WordPOSTagger:
    def __init__(self, db_path: str):
        self.nlp = spacy.load("en_core_web_sm")
        self.db = sqlite3.connect(db_path)
        
    def tag_word(self, word: str) -> List[Dict]:
        """단어의 품사를 분석하여 반환"""
        doc = self.nlp(word)
        results = []
        
        for token in doc:
            pos_mapping = {
                'NOUN': 'noun',
                'VERB': 'verb', 
                'ADJ': 'adjective',
                'ADV': 'adverb',
                'PRON': 'pronoun',
                'ADP': 'preposition',
                'CCONJ': 'conjunction',
                'INTJ': 'interjection',
                'DET': 'determiner'
            }
            
            if token.pos_ in pos_mapping:
                results.append({
                    'type': pos_mapping[token.pos_],
                    'confidence': 0.8,  # spaCy confidence
                    'is_primary': len(results) == 0
                })
                
        return results
    
    def process_all_words(self):
        """모든 단어에 대해 품사 태깅 수행"""
        cursor = self.db.cursor()
        cursor.execute("SELECT id, word FROM words WHERE id NOT IN (SELECT DISTINCT word_id FROM word_types)")
        
        words = cursor.fetchall()
        processed = 0
        
        for word_id, word in words:
            try:
                pos_tags = self.tag_word(word)
                for tag in pos_tags:
                    cursor.execute("""
                        INSERT INTO word_types (word_id, type, is_primary, created_at)
                        VALUES (?, ?, ?, datetime('now'))
                    """, (word_id, tag['type'], tag['is_primary']))
                
                processed += 1
                if processed % 100 == 0:
                    print(f"Processed {processed}/{len(words)} words")
                    self.db.commit()
                    
            except Exception as e:
                print(f"Error processing word '{word}': {e}")
        
        self.db.commit()
        print(f"Completed: {processed} words processed")
```

#### B. Go 기반 배치 처리 도구
```go
// cmd/tools/pos_tagger/main.go
package main

import (
    "database/sql"
    "encoding/json"
    "fmt"
    "log"
    "os/exec"
)

type POSResult struct {
    Type      string  `json:"type"`
    Confidence float64 `json:"confidence"`
    IsPrimary bool    `json:"is_primary"`
}

func main() {
    db, err := sql.Open("sqlite3", "amki.db")
    if err != nil {
        log.Fatal(err)
    }
    defer db.Close()
    
    // Get words without POS tags
    rows, err := db.Query(`
        SELECT id, word FROM words 
        WHERE id NOT IN (SELECT DISTINCT word_id FROM word_types)
        LIMIT 1000
    `)
    if err != nil {
        log.Fatal(err)
    }
    defer rows.Close()
    
    processed := 0
    for rows.Next() {
        var wordID int
        var word string
        
        if err := rows.Scan(&wordID, &word); err != nil {
            log.Printf("Error scanning row: %v", err)
            continue
        }
        
        // Call Python tagger
        results, err := callPythonTagger(word)
        if err != nil {
            log.Printf("Error tagging word '%s': %v", word, err)
            continue
        }
        
        // Insert results
        for _, result := range results {
            _, err := db.Exec(`
                INSERT INTO word_types (word_id, type, is_primary, created_at)
                VALUES (?, ?, ?, datetime('now'))
            `, wordID, result.Type, result.IsPrimary)
            
            if err != nil {
                log.Printf("Error inserting POS for word '%s': %v", word, err)
            }
        }
        
        processed++
        if processed%100 == 0 {
            fmt.Printf("Processed %d words\n", processed)
        }
    }
    
    fmt.Printf("Completed: %d words processed\n", processed)
}

func callPythonTagger(word string) ([]POSResult, error) {
    cmd := exec.Command("python3", "tools/pos_tagger.py", word)
    output, err := cmd.Output()
    if err != nil {
        return nil, err
    }
    
    var results []POSResult
    err = json.Unmarshal(output, &results)
    return results, err
}
```

#### C. 품질 검증 및 수동 검토 인터페이스
- 품사 태깅 정확도 검증 도구
- 관리자 검토 및 수정 인터페이스
- 품질 메트릭 대시보드

---

## 2단계: LLM 활용 배치 메타데이터 생성

### 목표
Ollama gpt-oss:20b 모델을 활용하여 단어별 풍부한 메타데이터 자동 생성

### 구현 계획

#### A. LLM 프롬프트 템플릿
```go
// tools/llm_metadata_generator.go
const metadataPrompt = `
Analyze the English word "%s" and provide the following information in JSON format:

{
  "category": "academic|business|casual|technical|medical|legal|scientific|literary|colloquial",
  "frequency_rank": 1-10000,
  "phonetic_ipa": "IPA pronunciation",
  "syllable_count": number,
  "is_compound": boolean,
  "root_word": "root if applicable",
  "language_origin": "etymology origin",
  "example_sentences": [
    "Example sentence 1",
    "Example sentence 2", 
    "Example sentence 3"
  ],
  "tags": ["tag1", "tag2", "tag3"],
  "notes": "Additional learning notes"
}

Word: %s
JSON:
`
```

#### B. 배치 처리 최적화
- API 호출 속도 제한 관리
- 실패한 요청 재시도 로직
- 진행 상황 저장 및 재개 기능
- 병렬 처리 최적화

#### C. 품질 관리
- LLM 응답 검증 및 필터링
- 관리자 검토 워크플로우
- 품질 점수 시스템

---

## 3단계: 데이터 정합성 검증 및 정리

### 목표
모든 데이터의 일관성과 정확성을 보장하는 자동화된 검증 시스템

### 구현 계획

#### A. 데이터 검증 규칙
```go
// tools/data_validator.go
type ValidationRule interface {
    Validate(word Word) []ValidationError
    GetName() string
    GetSeverity() Severity
}

type WordCompleteness struct{}
func (w WordCompleteness) Validate(word Word) []ValidationError {
    var errors []ValidationError
    
    if word.KoreanDef == "" && word.EnglishDef == "" {
        errors = append(errors, ValidationError{
            Rule: "word_completeness",
            Message: "Word has no Korean or English definition",
            Severity: Critical,
        })
    }
    
    return errors
}

type POSConsistency struct{}
func (p POSConsistency) Validate(word Word) []ValidationError {
    // Check if word has at least one primary POS tag
    // Validate POS tag consistency with definitions
    return nil
}
```

#### B. 중복 데이터 감지
- 유사한 단어 감지 (Levenshtein distance)
- 의미 중복 검사 (임베딩 유사도)
- 병합 제안 시스템

#### C. 자동 수정 도구
- 일반적인 오타 수정
- 형식 표준화 (대소문자, 공백 등)
- 누락된 기본 메타데이터 추론

---

## 실행 계획

### Week 1: 품사 태깅 도구
- [ ] Python spaCy 기반 품사 태거 개발
- [ ] Go 배치 처리 래퍼 구현
- [ ] 기존 모든 단어 품사 태깅 완료
- [ ] 품질 검증 및 수동 검토

### Week 2: LLM 메타데이터 생성
- [ ] Ollama API 연동 모듈 개발
- [ ] 프롬프트 최적화 및 테스트
- [ ] 배치 처리 시스템 구현
- [ ] 1000개 단어 테스트 실행

### Week 3: 데이터 정합성 검증
- [ ] 검증 규칙 엔진 개발
- [ ] 중복 감지 알고리즘 구현
- [ ] 자동 수정 도구 개발
- [ ] 전체 데이터 검증 및 정리

### Week 4: 모니터링 및 유지보수
- [ ] 품질 메트릭 대시보드
- [ ] 지속적 데이터 품질 모니터링
- [ ] 관리자 도구 UI 개발
- [ ] 문서화 및 운영 가이드

---

## 품질 메트릭

### 데이터 완성도
- 품사 정보 보유율: 목표 95%+
- 카테고리 분류율: 목표 90%+
- 예문 보유율: 목표 80%+

### 정확성
- 품사 태깅 정확도: 목표 90%+
- 카테고리 분류 정확도: 목표 85%+
- 전문가 검토 합격률: 목표 95%+

### 일관성
- 중복 데이터 비율: 목표 1% 미만
- 형식 표준화율: 목표 99%+
- 데이터 무결성 검사 통과율: 목표 100%

---

*최종 업데이트: 2025-08-22*
*담당자: Claude Code Assistant*