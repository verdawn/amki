# AMKI Tools Documentation

이 디렉토리는 AMKI 프로젝트의 데이터 처리 및 개선 도구들을 포함합니다.

## 도구 목록

### 1. NLTK 품사 태거 (nltk_pos_tagger.py)

영어 단어의 품사(Part-of-Speech)를 자동으로 태깅하는 도구입니다.

#### 설치 요구사항
```bash
pip install nltk
```

#### 사용법

**단일 단어 테스트:**
```bash
python3 nltk_pos_tagger.py --word "running"
```

**배치 처리:**
```bash
# 기본 설정 (배치 크기 100)
python3 nltk_pos_tagger.py

# 배치 크기와 제한 설정
python3 nltk_pos_tagger.py --batch 50 --limit 1000

# 드라이런 모드 (실제 변경 없이 테스트)
python3 nltk_pos_tagger.py --dry-run

# 강제 재처리 (이미 태깅된 단어도 다시 처리)
python3 nltk_pos_tagger.py --force --limit 100
```

#### 옵션
- `--word WORD`: 단일 단어 테스트
- `--batch SIZE`: 배치 크기 (기본값: 100)
- `--limit LIMIT`: 처리할 단어 수 제한
- `--dry-run`: 실제 변경 없이 테스트
- `--force`: 이미 태깅된 단어도 재처리
- `--db PATH`: 데이터베이스 파일 경로

#### 출력 예시
```
Tagging word: 'running'
Results:
  - noun (confidence: 0.62, primary: True)
  - adjective (confidence: 0.25, primary: False)
  - verb (confidence: 0.12, primary: False)
```

---

### 2. LLM 메타데이터 생성기 (llm_metadata_generator.py)

LLM을 활용하여 단어에 대한 종합적인 메타데이터를 자동 생성하는 도구입니다.

#### 설치 요구사항
```bash
pip install requests
```

#### LLM 서버 요구사항
- Ollama 서버가 실행되고 있어야 합니다
- gpt-oss:20b 모델이 설치되어 있어야 합니다

#### 사용법

**단일 단어 테스트:**
```bash
python3 llm_metadata_generator.py --word "sophisticated"
```

**배치 처리:**
```bash
# 기본 설정 (배치 크기 50)
python3 llm_metadata_generator.py

# 배치 크기와 제한 설정
python3 llm_metadata_generator.py --batch 25 --limit 100

# 드라이런 모드
python3 llm_metadata_generator.py --dry-run

# 강제 재생성
python3 llm_metadata_generator.py --force --limit 50
```

**커스텀 LLM 설정:**
```bash
# 다른 LLM 서버 사용
python3 llm_metadata_generator.py --llm-url "http://192.168.1.100:11434/v1/chat/completions"

# 다른 모델 사용
python3 llm_metadata_generator.py --model "llama2:7b"
```

#### 옵션
- `--word WORD`: 단일 단어 테스트
- `--batch SIZE`: 배치 크기 (기본값: 50)
- `--limit LIMIT`: 처리할 단어 수 제한
- `--dry-run`: 실제 변경 없이 테스트
- `--force`: 기존 메타데이터 재생성
- `--db PATH`: 데이터베이스 파일 경로
- `--llm-url URL`: LLM API 엔드포인트 (기본값: http://localhost:11434/v1/chat/completions)
- `--model MODEL`: LLM 모델 이름 (기본값: gpt-oss:20b)

#### 생성되는 메타데이터
- **난이도 레벨** (1-10): 단어의 학습 난이도
- **카테고리**: academic, business, casual, technical, medical, legal, scientific, literary, colloquial
- **태그**: 3-5개의 관련 태그
- **IPA 발음**: 국제음성기호 표기
- **예문**: 3개의 교육적 예문
- **음절 수**: 단어의 음절 개수
- **복합어 여부**: 두 개 이상의 단어로 구성되었는지
- **어원**: 단어의 언어적 기원
- **사용법 노트**: 사용 시 주의사항이나 팁

#### 출력 예시
```
Generating metadata for word: 'sophisticated'
Generated metadata:
  Difficulty: 7/10
  Category: academic
  Tags: ['advanced', 'complex', 'refined', 'intellectual']
  IPA: /səˈfɪstɪkeɪtɪd/
  Syllables: 4
  Compound: False
  Origin: Greek
  Examples: ['She has a sophisticated understanding of art.', 'The software uses sophisticated algorithms.', 'His sophisticated manner impressed everyone.']
  Notes: Often used to describe complexity, refinement, or advanced development
```

---

### 3. 데이터 정합성 체커 (data_integrity_checker.py)

데이터베이스의 데이터 품질을 검증하고 문제를 자동으로 수정하는 도구입니다.

#### 설치 요구사항
기본 Python 라이브러리만 사용 (추가 설치 불필요)

#### 사용법

**전체 검사:**
```bash
python3 data_integrity_checker.py --check-all
```

**특정 영역 검사:**
```bash
# 단어 데이터만 검사
python3 data_integrity_checker.py --check-words

# 메타데이터 일관성 검사
python3 data_integrity_checker.py --check-metadata

# 품사 데이터 검사
python3 data_integrity_checker.py --check-pos

# 관계형 데이터 무결성 검사
python3 data_integrity_checker.py --check-relations
```

**문제 수정:**
```bash
# 자동 수정 (위험한 작업이므로 먼저 dry-run 권장)
python3 data_integrity_checker.py --check-all --dry-run
python3 data_integrity_checker.py --check-all --fix

# 특정 문제만 수정
python3 data_integrity_checker.py --check-words --fix
```

**리포트 생성:**
```bash
# 상세 리포트 출력
python3 data_integrity_checker.py --check-all --report

# 리포트를 파일로 내보내기
python3 data_integrity_checker.py --check-all --export integrity_report.txt
python3 data_integrity_checker.py --check-all --export integrity_report.json
```

#### 옵션
- `--check-all`: 모든 무결성 검사 실행
- `--check-words`: 단어 데이터 무결성 검사
- `--check-metadata`: 메타데이터 일관성 검사
- `--check-pos`: 품사 데이터 검사
- `--check-relations`: 관계형 데이터 무결성 검사
- `--fix`: 감지된 문제의 자동 수정 적용
- `--dry-run`: 실제 변경 없이 수정할 내용 표시
- `--report`: 상세 리포트 생성
- `--export PATH`: 결과를 파일로 내보내기
- `--db PATH`: 데이터베이스 파일 경로

#### 검사 항목

**단어 데이터 검사:**
- 빈 단어 필드
- 정의가 없는 완료된 단어
- 비정상적으로 긴 단어 (50자 이상)
- 특수문자가 포함된 단어

**메타데이터 일관성:**
- 유효하지 않은 카테고리
- 범위를 벗어난 난이도 레벨 (1-10)
- 잘못된 JSON 형식

**품사 데이터:**
- 유효하지 않은 품사 타입
- 기본 품사가 없는 단어
- 여러 기본 품사를 가진 단어

**관계형 데이터:**
- 고아 레코드 (부모 단어가 없는 레코드)
- 외래키 제약 위반

**데이터 일관성:**
- 상태와 내용의 불일치
- 날짜 불일치

#### 심각도 레벨
- **Critical**: 데이터 손실이나 응용프로그램 오류를 일으킬 수 있는 문제
- **Warning**: 데이터 품질에 영향을 주지만 치명적이지 않은 문제
- **Info**: 참고용 정보성 문제

#### 출력 예시
```
Data Integrity Check Results:
Total Issues Found: 0
Critical Issues: 0
Warning Issues: 0
Info Issues: 0

Database Statistics:
  Total Words: 8252
  Complete Words: 8166
  Incomplete Words: 86
  Error Words: 0
  Words With Pos: 8252
  Words With Metadata: 10
  Orphaned Records: 0
  Duplicate Words: 0
```

---

## Go 배치 처리 래퍼

Go에서 Python 도구들을 호출할 수 있는 래퍼도 제공됩니다.

### 품사 태거 래퍼 (backend/cmd/batch_pos_tagger.go)

```bash
# 정보 확인
go run ./cmd/batch_pos_tagger.go --info

# 의존성 확인
go run ./cmd/batch_pos_tagger.go --check

# 단일 단어 테스트
go run ./cmd/batch_pos_tagger.go --word "example"

# 배치 처리
go run ./cmd/batch_pos_tagger.go --batch 100 --limit 1000
```

### POS 태깅 유틸리티 (backend/utils/pos_tagger_utils.go)

Go 코드에서 직접 사용할 수 있는 유틸리티 함수들:

```go
import "amki-backend/utils"

// 서비스 초기화
service, err := utils.NewPOSTaggingService("./amki.db")

// 단일 단어 태깅
results, err := service.TagWord("example")

// 배치 처리
err := service.ProcessUntaggedWords(100, 1000)

// 상태 확인
status, err := service.CheckStatus()
```

---

## 일반적인 워크플로우

### 신규 단어 처리 과정

1. **단어 추가**: 관리 페이지나 API를 통해 새 단어 추가
2. **품사 태깅**: 
   ```bash
   python3 nltk_pos_tagger.py --limit 100
   ```
3. **메타데이터 생성**: 
   ```bash
   python3 llm_metadata_generator.py --limit 100
   ```
4. **검증**: 관리 페이지에서 결과 확인

### 기존 데이터 개선

1. **품사 재태깅** (필요시):
   ```bash
   python3 nltk_pos_tagger.py --force --limit 500
   ```
2. **메타데이터 재생성** (필요시):
   ```bash
   python3 llm_metadata_generator.py --force --limit 500
   ```

### 대량 처리

대량의 단어를 처리할 때는 배치 크기를 조정하여 안정성을 확보:

```bash
# 품사 태깅: 큰 배치 크기로 빠르게 처리
python3 nltk_pos_tagger.py --batch 200

# 메타데이터 생성: 작은 배치 크기로 LLM 안정성 확보
python3 llm_metadata_generator.py --batch 25
```

---

## 문제 해결

### NLTK 관련 문제
- **ModuleNotFoundError**: `pip install nltk` 실행
- **데이터 다운로드 오류**: 인터넷 연결 확인 후 재실행

### LLM 관련 문제
- **Connection Error**: Ollama 서버 실행 상태 확인
- **Model Not Found**: `ollama pull gpt-oss:20b` 실행
- **Timeout Error**: `--batch` 크기를 줄여서 재시도

### 데이터베이스 관련 문제
- **Database Not Found**: `--db` 옵션으로 정확한 경로 지정
- **Permission Error**: 데이터베이스 파일 권한 확인

---

## 로그 파일

각 도구는 실행 로그를 생성합니다:
- `nltk_pos_tagger.log`: 품사 태깅 로그
- `llm_metadata_generator.log`: 메타데이터 생성 로그

문제 발생 시 로그 파일을 확인하여 상세한 오류 정보를 얻을 수 있습니다.