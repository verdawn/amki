# LLM Word Processor

백엔드와 독립적으로 실행되는 LLM 단어 처리 유틸리티입니다. 디렉토리의 모든 단어 파일을 읽어서 자동으로 LLM을 사용해 단어 정의를 생성하고 데이터베이스에 저장합니다.

## 기능

- **배치 처리**: 디렉토리 내 모든 .txt, .csv 파일 처리
- **진보적 쿼리**: LLM 실패 시 3단계 폴백 시스템
- **중복 방지**: 이미 존재하는 단어 자동 스킵
- **실시간 진행률**: 30초마다 진행 상황 업데이트
- **상세 로깅**: 처리 과정과 에러 로깅
- **Dry Run**: 실제 처리 없이 미리보기 모드

## 빌드 및 설치

```bash
cd /home/nem/project/amki/backend/cmd/word_processor
go build -o word_processor .
```

이제 `word_processor` 바이너리가 생성됩니다.

## 사용법

### 기본 사용법
```bash
./word_processor -dir /path/to/word/files
```

### 옵션

```bash
./word_processor -dir /path/to/word/files [옵션]

옵션:
  -dir string       단어 파일이 있는 디렉토리 경로 (필수)
  -db string        SQLite 데이터베이스 경로 (기본값: /home/nem/project/amki/backend/amki.db)
  -workers int      동시 처리 워커 수 (기본값: 1, GPU 하나이므로 권장)
  -llm string       LLM API URL (기본값: http://localhost:11434/v1/chat/completions)
  -log string       로그 파일 경로 (기본값: word_processor.log)
  -dry-run         실제 처리 없이 미리보기만 실행
```

### 사용 예제

#### 1. 빌드 및 기본 실행
```bash
# 바이너리 빌드
go build -o word_processor .

# 기본 실행
./word_processor -dir /home/nem/project/amki/word_list
```

#### 2. Dry run (미리보기)
```bash
./word_processor -dir /home/nem/project/amki/word_list -dry-run
```

#### 3. 백그라운드 실행
```bash
nohup ./word_processor -dir /home/nem/project/amki/word_list > processing.out 2>&1 &

# 진행 상황 모니터링
tail -f word_processor.log
```

#### 4. 커스텀 설정
```bash
./word_processor -dir /path/to/words -db custom.db -log custom.log
```

#### 5. 개발 모드 (빌드 없이)
```bash
go run . -dir /home/nem/project/amki/word_list -dry-run
```

## 파일 형식

### .txt 파일
```
word1
word2
word3
# 이것은 주석입니다
word4
```

### .csv 파일
```
word1,definition1,extra
word2,definition2,extra
word3,definition3,extra
```
CSV의 경우 첫 번째 컬럼만 단어로 인식합니다.

## 처리 과정

1. **파일 읽기**: 지정된 디렉토리의 모든 .txt/.csv 파일 검색
2. **단어 추출**: 각 파일에서 유효한 영어 단어 추출
3. **중복 제거**: 파일 간 중복 단어 제거
4. **데이터베이스 확인**: 이미 존재하는 단어 스킵
5. **LLM 처리**: 3단계 진보적 쿼리로 정의 생성
6. **데이터베이스 저장**: 단어와 관련 정보 저장

## LLM 처리 단계

### Phase 1: 종합 쿼리
- 한 번의 요청으로 모든 정보 생성
- 한국어/영어 정의, 발음, 어원, 동의어/반의어, 파생어

### Phase 2: 분할 쿼리
- 한국어 정보 쿼리 (정의, 발음, 어원)
- 영어 정보 쿼리 (정의, 동의어, 반의어, 파생어)

### Phase 3: 최소 쿼리
- 기본 정의만 생성
- 발음/어원 별도 쿼리
- 관련 단어 별도 쿼리

## 퀵 스타트

```bash
# 1. 디렉토리 이동
cd /home/nem/project/amki/backend/cmd/word_processor

# 2. Ollama 실행 (별도 터미널)
ollama serve

# 3. 모델 로드 (별도 터미널)
ollama run gpt-oss:20b

# 4. 바이너리 빌드
go build -o word_processor .

# 5. Dry run 테스트
./word_processor -dir /home/nem/project/amki/word_list -dry-run

# 6. 백그라운드 실행
nohup ./word_processor -dir /home/nem/project/amki/word_list > processing.out 2>&1 &

# 7. 진행 상황 모니터링
tail -f word_processor.log
```

## 출력 예제

```
Found 1500 words from /home/nem/project/amki/word_list

Progress: 15.2% (228/1500) | Processed: 220 | Errors: 8 | Rate: 42.5/min

=== Processing Complete ===
Total words: 1500
Processed: 1450
Errors: 35
Skipped: 15
Duration: 34m12s
Rate: 42.4 words/minute
```

## 로깅

모든 처리 과정이 로그 파일에 기록됩니다:
- 성공적으로 처리된 단어
- LLM 요청/응답 내용
- 에러 메시지와 원인
- 처리 통계

## 주의사항

1. **LLM 서비스**: Ollama가 실행 중이고 gpt-oss:20b 모델이 로드되어 있어야 합니다
2. **데이터베이스**: SQLite 데이터베이스 파일에 쓰기 권한이 필요합니다
3. **동시성**: GPU가 하나이므로 워커 수는 1개 권장 (여러 워커 시 오버헤드만 증가)
4. **메모리**: 대용량 파일 처리 시 메모리 사용량 확인 필요

## 문제 해결

### LLM 연결 실패
- Ollama 서비스 상태 확인: `ollama ps`
- gpt-oss:20b 모델 로드: `ollama run gpt-oss:20b`

### 데이터베이스 에러
- 파일 경로와 권한 확인
- 백엔드와 동시 접근 시 락 대기 발생 가능

### 처리 속도가 느림
- LLM 서비스 성능 확인 (GPU 사용률, 메모리)
- 네트워크 지연 확인 (localhost 사용 권장)
- 워커 수는 1개가 최적 (GPU 하나로 순차 처리)

## 파일 구조

```
/home/nem/project/amki/backend/cmd/word_processor/
├── main.go           # 메인 프로그램
├── llm_service.go    # LLM 서비스 로직
├── word_processor    # 실행 바이너리
├── README.md         # 이 파일
└── word_processor.log # 실행 로그 (자동 생성)
```

## 성능 팁

- **7,367개 단어** 기준 예상 처리 시간: **약 2-3시간**
- **단어당 평균 처리 시간**: 1-2초 (LLM 응답 속도에 따라)
- **메모리 사용량**: 약 100MB (바이너리 + 로그)
- **GPU 사용률**: 모델 크기에 따라 4-8GB VRAM