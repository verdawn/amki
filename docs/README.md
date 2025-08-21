# AMKI Backend

AMKI (Anki-inspired Korean vocabulary learning app) backend API server built with Go and Gin framework.

## Project Structure

```
backend/
├── cmd/                    # Command-line applications
│   ├── server/            # Main API server
│   │   └── main.go        # Server entry point
│   ├── word_processor/    # Standalone LLM word processor utility
│   ├── create_admin.go    # Admin creation utility
│   └── delete_word.go     # Word deletion utility
├── controllers/           # HTTP request handlers
├── database/             # Database configuration and initialization
├── models/               # Data models and structures
├── services/             # Business logic services
│   ├── llm_service.go    # LLM integration service
│   └── spaced_repetition.go # Spaced repetition algorithm
├── auth/                 # Authentication middleware
├── go.mod                # Go module file
├── go.sum                # Go dependencies checksum
└── amki.db              # SQLite database file
```

## Features

- **User Management**: Registration, authentication, profile management
- **Word Management**: CRUD operations for English vocabulary words
- **Deck Management**: Organize words into study decks
- **Spaced Repetition**: Intelligent scheduling based on user performance
- **Admin Panel**: Administrative interface for content management
- **LLM Integration**: Automatic word definition generation using local LLM
- **Study Sessions**: Track learning progress and statistics

## Getting Started

### Prerequisites

- Go 1.23 or higher
- SQLite3
- Ollama with gpt-oss:20b model (for LLM features)

### Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   go mod download
   ```

3. Initialize the database:
   ```bash
   go run cmd/create_admin.go
   ```

4. Start the server:
   ```bash
   go run cmd/server/main.go
   ```

The API server will be available at `http://localhost:8081`

### Additional Utilities

- **Create Admin**: `go run cmd/create_admin.go`
- **Delete Word**: `go run cmd/delete_word.go <word>`
- **Word Processor**: `cd cmd/word_processor && ./word_processor -dir <directory>`

## API Endpoints

### Authentication
- `POST /auth/register` - User registration
- `POST /auth/login` - User login
- `POST /admin/auth/register` - Admin registration
- `POST /admin/auth/login` - Admin login

### User API (Protected)
- `GET /api/profile` - Get user profile
- `GET/POST/PUT/DELETE /api/words` - Word management
- `GET/POST/DELETE /api/decks` - Deck management
- `GET /api/study/due` - Get due words for study
- `GET /api/study/stats` - Get study statistics

### Admin API (Admin Protected)
- `GET /admin/api/users` - Get all users
- `GET/POST/PUT/DELETE /admin/api/words` - Admin word management
- `GET/POST/PUT/DELETE /admin/api/decks` - Admin deck management
- `POST /admin/api/decks/from-file` - Create deck from file

## Configuration

- **Database**: SQLite file at `./amki.db`
- **Port**: 8081 (configurable in main.go)
- **LLM URL**: http://localhost:11434/v1/chat/completions (Ollama)

## Development

### Running in Development
```bash
# Start backend server
go run cmd/server/main.go

# Run word processor utility
cd cmd/word_processor
./word_processor -dir /path/to/word/files

# Create admin user
go run cmd/create_admin.go
```

### Building for Production
```bash
# Build main server
go build -o bin/server cmd/server/main.go

# Build word processor
cd cmd/word_processor
go build -o word_processor .
```

## Database Schema

The application uses SQLite with the following main tables:
- `users` - User accounts and authentication
- `admins` - Administrator accounts
- `words` - English vocabulary words with definitions
- `user_words` - User progress and spaced repetition data
- `decks` - Word collections/decks
- `deck_words` - Deck-word relationships
- `study_sessions` - Learning session tracking

## LLM Integration

The application integrates with a local LLM (gpt-oss:20b via Ollama) for:
- Automatic English/Korean definition generation
- Etymology and pronunciation information
- Synonyms, antonyms, and word derivatives
- Progressive query strategy for handling response truncation