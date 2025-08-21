# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

AMKI is an English vocabulary learning web application for Korean speakers, inspired by Anki, featuring spaced repetition flashcards. The project consists of:

- **Frontend**: Vite + React + TypeScript, TailwindCSS
- **Backend**: Go with Gin framework
- **Database**: SQLite3
- **AI Integration**: Local LLM (gpt-oss:20b) for automatic word definitions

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

## Running the Application

1. **Start Ollama** (make sure gpt-oss:20b model is available)
2. **Start Backend**: `cd backend && go run cmd/server/main.go`
3. **Start Frontend**: `cd frontend && npm run dev`

Access the app at http://localhost:5173

## Documentation Structure

All project documentation is centralized in the `/docs/` directory:

- **docs/README.md** - Backend documentation and API reference
- **docs/FRONTEND_README.md** - Frontend setup and development guide
- **docs/BACKUP_GUIDE.md** - Comprehensive backup strategies and procedures
- **docs/BACKUP_PROCESS.md** - Operational backup processes and troubleshooting
- **docs/REFACTORING_PLAN.md** - Frontend refactoring documentation
- **DESIGN.md** - High-level system design and architecture
- **CLAUDE.md** - This file (project guidance for Claude Code)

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

## Related Systems

The LLM integration system in `/home/nem/project/gptoss/smart_rag_complete.py` provides:
- ChromaDB vector storage
- Sentence transformer embeddings
- RAG (Retrieval Augmented Generation) capabilities
- Interactive query interface