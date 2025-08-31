# AMKI - Korean Vocabulary Learning Application

> **Anki-inspired English vocabulary learning platform for Korean speakers with AI-powered definitions**

[![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)](https://github.com/your-username/amki)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Go](https://img.shields.io/badge/go-1.23+-00ADD8.svg)](https://golang.org/)
[![React](https://img.shields.io/badge/react-18+-61DAFB.svg)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/typescript-5+-3178C6.svg)](https://www.typescriptlang.org/)

## 🚀 Features

- **🤖 AI-Powered Definitions**: Automatic English/Korean definition generation using local LLM (gpt-oss:20b)
- **📚 Spaced Repetition**: Intelligent learning algorithm based on forgetting curve
- **🎯 Dual Language Modes**: Korean/English definition modes for flexible learning
- **👥 User Management**: Individual accounts with personal progress tracking
- **📊 Admin Dashboard**: Desktop-optimized management interface
- **🔄 Automated Backups**: Comprehensive database backup system
- **📱 Responsive Design**: Mobile-friendly interface with desktop optimization

## 🏗️ Architecture

### Current State (Post-Migration)
```
AMKI/
├── backend/           # Legacy Go + Gin + SQLite3 (원본 시스템)
├── frontend/          # Legacy React + TypeScript + TailwindCSS (원본 시스템)
├── amki-user-service/ # Microservice: 사용자 API
├── amki-admin-service/# Microservice: 관리자 API
├── amki-llm-service/  # Microservice: LLM 처리
├── infrastructure/    # PostgreSQL + Docker Compose
├── docs/              # All project documentation
├── word_list/         # Word corpus files (gitignored)
└── .env.example       # Environment configuration template
```

### Tech Stack

- **Legacy Frontend**: Vite + React 18 + TypeScript + TailwindCSS v4
- **Legacy Backend**: Go 1.23 + Gin + GORM + SQLite3
- **New Backend**: Go 1.23 + Gin + GORM + PostgreSQL
- **AI**: Ollama + gpt-oss:20b (local LLM) + Python FastAPI
- **Database**: PostgreSQL (migrated from SQLite3)
- **Infrastructure**: Docker Compose + PostgreSQL containers
- **Version Control**: Git with security-focused .gitignore

## 📋 Prerequisites

- **Go 1.23+**
- **Node.js 18+**
- **Docker & Docker Compose**
- **PostgreSQL 15+**
- **Python 3.9+** (for LLM service)
- **Ollama with gpt-oss:20b model**

## 🚀 Quick Start

### 1. Clone & Setup
```bash
git clone <repository-url>
cd amki

# Setup frontend environment
cp frontend/.env.example frontend/.env
# Edit frontend/.env with your configuration

# Install frontend dependencies
cd frontend && npm install
```

### 2. Start Services

#### Option A: Legacy System (단일 서버)
```bash
# Terminal 1: Start Ollama (ensure gpt-oss:20b model is available)
ollama serve

# Terminal 2: Start Backend
cd backend && go run cmd/server/main.go

# Terminal 3: Start Frontend
cd frontend && npm run dev
```

#### Option B: Microservices (권장)
```bash
# Terminal 1: Start Infrastructure
cd infrastructure && docker-compose up -d

# Terminal 2: Start User Service
cd amki-user-service && go run cmd/server/main.go

# Terminal 3: Start Admin Service
cd amki-admin-service && go run cmd/server/main.go

# Terminal 4: Start LLM Service
cd amki-llm-service && python app.py

# Terminal 5: Start Frontend (if using legacy)
cd frontend && npm run dev
```

### 3. Access Application

#### Legacy System
- **User Interface**: http://localhost:5173
- **Admin Interface**: http://localhost:5173/admin.html
- **API**: http://localhost:8081

#### Microservices
- **User Service API**: http://localhost:8081
- **Admin Service API**: http://localhost:8082
- **LLM Service API**: http://localhost:8083
- **PostgreSQL**: localhost:5433

## 📖 Documentation

All documentation is organized in the [`/docs`](./docs) directory:

| Document | Description |
|----------|-------------|
| [Master Documentation](MASTER_DOCUMENTATION.md) | Complete project overview and architecture |
| [PostgreSQL Backup Guide](docs/POSTGRESQL_BACKUP_GUIDE.md) | Database backup strategies and procedures |
| [Microservices Strategy](MICROSERVICES_STRATEGY.md) | Multi-agent architecture and migration |
| [Refactoring Plan](docs/archived/REFACTORING_PLAN_COMPLETED.md) | Completed frontend architecture decisions |
| [Design Doc](DESIGN.md) | System architecture overview |
| [Claude Guide](CLAUDE.md) | AI development guidance |

## 🛠️ Development

### Backend Commands
```bash
cd backend

# Start main server
go run cmd/server/main.go

# Create admin user
go run cmd/create_admin.go

# Database backup
./backup.sh

# Word processing utility
cd cmd/word_processor && ./word_processor -dir /path/to/words
```

### Frontend Commands
```bash
cd frontend

# Development server
npm run dev

# Build for production
npm run build

# Type checking
npm run type-check

# Linting
npm run lint
```

## 🔐 Security & Backup

### Current Database Status
- **Migration Status**: ✅ SQLite → PostgreSQL 완료 (8,252개 단어 성공적 이전)
- **Legacy Backup System**: SQLite 자동 백업 (02:30 AM daily)
- **PostgreSQL Backup**: Docker volume 영구 저장 + pg_dump 백업
- **Retention**: Last 10 backups kept
- **Verification**: Automatic integrity checks

### Security Features
- JWT 기반 인증 시스템
- Environment variables isolation
- Database credentials protection
- Container-based service isolation
- Comprehensive .gitignore

## 📊 Database Schema

### PostgreSQL (Current)
- **users**: User accounts and authentication
- **admins**: Administrator accounts  
- **words**: English vocabulary with AI definitions (**8,252개 단어**)
- **user_words**: Individual progress tracking
- **decks**: Word collections
- **deck_words**: Deck-word relationships
- **study_sessions**: Learning session data

### Migration Status
- ✅ **Complete**: SQLite → PostgreSQL (8,252개 단어 성공적 마이그레이션)
- ✅ **Services**: 마이크로서비스 아키텍처 구축
- ⏳ **Frontend**: 레거시 시스템 사용 중 (마이그레이션 예정)

Current database contains **8,252+ words** with automated LLM-generated definitions.

## 🔄 Data Processing

### Legacy Word Processor (SQLite 시절)
```bash
cd backend/cmd/word_processor
./word_processor -dir /path/to/word/files -workers 1
```

### Current LLM Service (Microservice)
```bash
# LLM 서비스를 통한 단어 정의 생성
curl -X POST http://localhost:8083/api/definitions \
  -H "Content-Type: application/json" \
  -d '{"word": "example", "mode": "korean"}'
```

Features:
- Progressive LLM query strategy (3-phase fallback)
- Real-time processing logs
- PII detection and masking
- Rate limiting and cost control
- FastAPI-based microservice architecture

## 🤝 Contributing

1. Follow the existing code style and architecture
2. Update documentation for any changes
3. Test thoroughly before committing
4. Use the provided backup system during development

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- Inspired by [Anki](https://apps.ankiweb.net/)
- Built with [Claude Code](https://claude.ai/code)
- LLM integration via [Ollama](https://ollama.ai/)

---

**🤖 Generated with [Claude Code](https://claude.ai/code)**