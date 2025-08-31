# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AMKI is an English vocabulary learning web application for Korean speakers, inspired by Anki, featuring spaced repetition flashcards. The project has evolved from a monolith to a microservices architecture (42% migration complete):

- **Frontend**: Separated Admin/User UIs (React + TypeScript + TailwindCSS + Vite)
- **Backend**: Microservices Architecture (Go + Gin framework)
- **Database**: PostgreSQL 15 with Row Level Security (migrated from SQLite3)
- **Authentication**: Keycloak with custom themes
- **AI Integration**: Local LLM service (gpt-oss:20b) for automatic word definitions
- **API Gateway**: BFF (Backend for Frontend) pattern with session management

## Key Features

- Automatic definition generation for English words using local LLM
- User accounts with individual card decks
- Shared English word database with per-user progress tracking
- Spaced repetition based on forgetting curve
- Flexible flashcard modes:
  - Korean Mode: English word (front) → Korean meaning + additional info (back)
  - English Mode: English word (front) → English definition + additional info (back)
- Generated content includes meanings, derivatives, synonyms/antonyms, and etymology in selected language

## Local LLM Integration

The project uses direct Ollama API calls for generating word definitions:

- **Architecture**: Frontend → Go Backend → Ollama (OpenAI-compatible API)
- **Model**: gpt-oss:20b running on Ollama (localhost:11434)
- **API Endpoint**: `http://localhost:11434/v1/chat/completions`
- **Features**: Korean/English dual-mode definition generation
- **Setup**: Requires only Ollama running with gpt-oss:20b model

## Development Status

This project is fully implemented and ready for use. All core features are working:

✅ Frontend (React + TypeScript + TailwindCSS)
✅ Backend (Go + Gin + SQLite3)  
✅ LLM Server (Python + FastAPI + Ollama)
✅ User authentication and word management
✅ Flashcard study interface with spaced repetition
✅ Automatic definition generation using local LLM

## Recent Updates (2025-08-22)

### 데이터베이스 스키마 전면 개선 ✅
- **Enhanced Word Schema**: 품사(word_types), 카테고리(word_metadata), 학습통계(learning_stats) 테이블 추가
- **TypeScript 인터페이스**: 완전한 타입 안전성을 위한 enhanced-word.ts 타입 정의
- **카테고리별 학습 모드**: 특정 카테고리에 집중한 학습 세션 기능
- **난이도 시스템 제거**: 수동 난이도 대신 데이터 기반 자동 측정으로 전환 예정

### 학습 알고리즘 인터페이스 설계 ✅
- **교체 가능한 알고리즘**: SpacedRepetitionAlgorithm 인터페이스로 다양한 알고리즘 지원
- **Anki 알고리즘 구현**: 검증된 SM-2 기반 스페이스드 리피티션 알고리즘
- **A/B 테스트 지원**: AlgorithmManager를 통한 다중 알고리즘 성능 비교
- **성능 메트릭**: 보존율, 학습 효율성, 사용자 만족도 측정

## Running the Application

### Current Microservices Architecture

1. **Start Infrastructure**: 
   ```bash
   cd infrastructure
   docker-compose up -d  # PostgreSQL + Keycloak
   ```

2. **Start Microservices**:
   ```bash
   # User Service (port 8083)
   cd amki-user-service
   export DATABASE_URL="host=localhost port=5433 user=amki_user_service dbname=amki_main password=amki_user_service_2025 sslmode=disable TimeZone=Asia/Seoul"
   go run cmd/server/main.go

   # Admin Service (port 8084)
   cd amki-admin-service
   export DATABASE_URL="host=localhost port=5433 user=amki_admin_service dbname=amki_main password=amki_admin_service_2025 sslmode=disable TimeZone=Asia/Seoul"
   go run cmd/server/main.go

   # LLM Service (port 8085)
   cd amki-llm-service
   go run cmd/server/main.go

   # BFF Service (port 8082)
   cd amki-bff
   go run cmd/server/main.go
   ```

3. **Start Frontend**:
   ```bash
   # Admin Frontend (port 5174)
   cd amki-admin-frontend
   npm run dev
   
   # User Frontend (TBD - migration in progress)
   ```

4. **Start Ollama** (make sure gpt-oss:20b model is available)

### Access Points
- **Admin Interface**: http://localhost:5174
- **Keycloak Admin**: http://localhost:8080/auth/admin (admin/admin123)
- **Legacy System**: http://localhost:5173 (during migration)

## Documentation Structure

Project documentation is organized as follows:

### 📋 Master Documentation
- **[MASTER_DOCUMENTATION.md](MASTER_DOCUMENTATION.md)** - Comprehensive project overview for agents
- **[CLAUDE.md](CLAUDE.md)** - This file (project guidance for Claude Code)
- **[MICROSERVICES_STRATEGY.md](MICROSERVICES_STRATEGY.md)** - Microservices architecture strategy
- **[MIGRATION_CHECKLIST.md](MIGRATION_CHECKLIST.md)** - Migration progress tracking

### 🏗️ Service-Specific Agent Documentation
- **[amki-bff/CLAUDE.md](amki-bff/CLAUDE.md)** - BFF service (API gateway & sessions)
- **[amki-user-service/CLAUDE.md](amki-user-service/CLAUDE.md)** - User service documentation
- **[amki-admin-service/CLAUDE.md](amki-admin-service/CLAUDE.md)** - Admin service documentation
- **[amki-llm-service/CLAUDE.md](amki-llm-service/CLAUDE.md)** - LLM service documentation
- **[infrastructure/CLAUDE.md](infrastructure/CLAUDE.md)** - Infrastructure documentation
- **[shared-components/CLAUDE.md](shared-components/CLAUDE.md)** - Shared UI components
- **[amki-shared/CLAUDE.md](amki-shared/CLAUDE.md)** - Shared Go modules

### 📚 Development & Operations
- **[docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md)** - Development roadmap and milestones
- **[docs/CODE_REVIEW_REFACTORING_2025.md](docs/CODE_REVIEW_REFACTORING_2025.md)** - Code review findings
- **[docs/archived/REFACTORING_PLAN_COMPLETED.md](docs/archived/REFACTORING_PLAN_COMPLETED.md)** - Completed frontend refactoring
- **[docs/POSTGRESQL_BACKUP_GUIDE.md](docs/POSTGRESQL_BACKUP_GUIDE.md)** - PostgreSQL backup strategies and procedures
- **[docs/TESTING_CHECKLIST.md](docs/TESTING_CHECKLIST.md)** - Manual testing procedures
- **[tools/README.md](tools/README.md)** - Data processing tools guide

## Git Repository

The project is now under version control with Git:
- Repository initialized at `/home/nem/project/amki/`
- Comprehensive `.gitignore` for security (excludes .env, .db, backups/, word_list/)
- Initial commit includes all source code and documentation
- Environment variables template provided as `.env.example`

## Automated Backup System

Cron jobs are configured for automated database backups:
- Daily full backup at 02:30 AM
- Quick backup every 6 hours (00:00, 06:00, 12:00, 18:00)
- Weekly maintenance on Sunday at 03:00 AM
- Monthly log rotation on the 1st day at 04:00 AM

Backup commands:
- `./backend/backup.sh` - Full backup with verification
- `./backend/backup.sh quick` - Quick binary backup only
- `go run backend/cmd/backup_db.go` - Go-based backup utility

## Architecture Notes

- **User Management**: Simple registration/login with account-based card decks
- **Data Structure**: Shared English word definitions with individual maturity/progress tracking
- **AI Enhancement**: Automatic multilingual content generation for English vocabulary cards using local LLM
- **Language**: English vocabulary learning application with Korean/English definition modes

## Development Process

**CRITICAL**: Always follow the proper development workflow: **Develop → Test → Commit**

### 1. Development Phase
- Make code changes as needed
- Ensure syntax and logic are correct
- Update related documentation

### 2. Testing Phase
Before any commit, MUST test all functionality:

#### Manual Testing Checklist:
- **Frontend**: Navigate to http://localhost:5173/admin.html
- **Login**: Use admin credentials (admin/admin123)
- **Word Management**: Test word listing, filtering, search
- **Edit Modal**: Click "수정" button on any word - modal should open
- **Bulk Actions**: Test select all, individual selection, floating action bar
- **Backend API**: Check browser dev tools for API errors
- **Database**: Verify changes persist after page refresh

#### Quick Test Commands:
```bash
# Check services are running
ps aux | grep -E "(go run|npm run dev)"

# Check ports are accessible  
curl http://localhost:8081/health
curl http://localhost:5173

# Check for JavaScript errors in browser console
# Check for failed API calls in Network tab
```

### 3. Commit Phase
Only commit after successful testing:
```bash
git add .
git status  # Review changes
git commit -m "Descriptive commit message with testing notes"
```

## Testing Strategy

### Functional Testing Areas:
1. **Authentication**: Login/logout flows
2. **CRUD Operations**: Create, Read, Update, Delete words
3. **UI Components**: Modals, forms, buttons, navigation
4. **State Management**: Selection state, pagination, filtering
5. **API Integration**: Backend communication, error handling
6. **Responsive Design**: Mobile and desktop layouts

### Error Monitoring:
- Browser console for JavaScript errors
- Network tab for failed API calls
- Backend logs for server errors
- Database integrity checks

## Related Systems

The LLM integration system in `/home/nem/project/gptoss/smart_rag_complete.py` provides:
- ChromaDB vector storage
- Sentence transformer embeddings
- RAG (Retrieval Augmented Generation) capabilities
- Interactive query interface