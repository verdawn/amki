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

```
AMKI/
├── frontend/          # React + TypeScript + TailwindCSS
├── backend/           # Go + Gin + SQLite3
├── docs/              # All project documentation
├── word_list/         # Word corpus files (gitignored)
└── .env.example       # Environment configuration template
```

### Tech Stack

- **Frontend**: Vite + React 18 + TypeScript + TailwindCSS v4
- **Backend**: Go 1.23 + Gin + GORM + SQLite3
- **AI**: Ollama + gpt-oss:20b (local LLM)
- **Database**: SQLite3 with automated backups
- **Version Control**: Git with security-focused .gitignore

## 📋 Prerequisites

- **Go 1.23+**
- **Node.js 18+**
- **Ollama with gpt-oss:20b model**
- **SQLite3**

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
```bash
# Terminal 1: Start Ollama (ensure gpt-oss:20b model is available)
ollama serve

# Terminal 2: Start Backend
cd backend && go run cmd/server/main.go

# Terminal 3: Start Frontend
cd frontend && npm run dev
```

### 3. Access Application
- **User Interface**: http://localhost:5173
- **Admin Interface**: http://localhost:5173/admin.html
- **API**: http://localhost:8081

## 📖 Documentation

All documentation is organized in the [`/docs`](./docs) directory:

| Document | Description |
|----------|-------------|
| [Backend README](docs/README.md) | API documentation and backend setup |
| [Frontend README](docs/FRONTEND_README.md) | Frontend development guide |
| [Backup Guide](docs/BACKUP_GUIDE.md) | Comprehensive backup strategies |
| [Backup Process](docs/BACKUP_PROCESS.md) | Operational procedures |
| [Refactoring Plan](docs/REFACTORING_PLAN.md) | Frontend architecture decisions |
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

### Automated Backup System
- **Daily full backup**: 02:30 AM
- **Quick backups**: Every 6 hours
- **Retention**: Last 10 backups kept
- **Verification**: Automatic integrity checks

### Security Features
- Environment variables isolation
- Database files excluded from Git
- Backup directory protection
- Comprehensive .gitignore

## 📊 Database Schema

- **users**: User accounts and authentication
- **admins**: Administrator accounts  
- **words**: English vocabulary with AI definitions
- **user_words**: Individual progress tracking
- **decks**: Word collections
- **deck_words**: Deck-word relationships
- **study_sessions**: Learning session data

Current database contains **4,900+ words** with automated LLM-generated definitions.

## 🔄 Data Processing

The project includes a standalone word processor utility for batch LLM processing:

```bash
cd backend/cmd/word_processor
./word_processor -dir /path/to/word/files -workers 1
```

Features:
- Progressive LLM query strategy (3-phase fallback)
- Real-time processing logs
- Batch processing from text files
- Independent from main application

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