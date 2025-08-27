package main

import (
	"bufio"
	"database/sql"
	"flag"
	"fmt"
	"io/fs"
	"log"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	_ "github.com/mattn/go-sqlite3"
)

type WordProcessor struct {
	db          *sql.DB
	llmService  *LLMService
	concurrency int
	logFile     *os.File
}

type ProcessStats struct {
	TotalWords   int
	Processed    int
	Errors       int
	Skipped      int
	StartTime    time.Time
	mu           sync.Mutex
}

func (s *ProcessStats) IncrementProcessed() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.Processed++
}

func (s *ProcessStats) IncrementErrors() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.Errors++
}

func (s *ProcessStats) IncrementSkipped() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.Skipped++
}

func (s *ProcessStats) GetStats() (int, int, int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.Processed, s.Errors, s.Skipped
}

func main() {
	var (
		dirPath     = flag.String("dir", "", "Directory path containing word files")
		dbPath      = flag.String("db", "/home/nem/project/amki/backend/amki.db", "Path to SQLite database")
		concurrency = flag.Int("workers", 1, "Number of concurrent workers")
		llmURL      = flag.String("llm", "http://localhost:11434/v1/chat/completions", "LLM API URL")
		logPath     = flag.String("log", "word_processor.log", "Log file path")
		dryRun      = flag.Bool("dry-run", false, "Only show what would be processed without actually processing")
	)
	flag.Parse()

	if *dirPath == "" {
		fmt.Println("Usage: go run main.go -dir /path/to/word/files")
		fmt.Println("Options:")
		fmt.Println("  -dir string     Directory path containing word files (required)")
		fmt.Println("  -db string      Path to SQLite database (default: /home/nem/project/amki/backend/amki.db)")
		fmt.Println("  -workers int    Number of concurrent workers (default: 1)")
		fmt.Println("  -llm string     LLM API URL (default: http://localhost:11434/v1/chat/completions)")
		fmt.Println("  -log string     Log file path (default: word_processor.log)")
		fmt.Println("  -dry-run       Only show what would be processed without actually processing")
		os.Exit(1)
	}

	// Setup logging
	logFile, err := os.OpenFile(*logPath, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0666)
	if err != nil {
		log.Fatalf("Failed to open log file: %v", err)
	}
	defer logFile.Close()

	log.SetOutput(logFile)
	log.Printf("Starting word processor: dir=%s, workers=%d, dry-run=%t", *dirPath, *concurrency, *dryRun)

	// Connect to database
	db, err := sql.Open("sqlite3", *dbPath)
	if err != nil {
		log.Fatalf("Failed to connect to database: %v", err)
	}
	defer db.Close()

	// Initialize LLM service
	llmService := &LLMService{
		BaseURL: *llmURL,
		Model:   "gpt-oss:20b",
	}

	processor := &WordProcessor{
		db:          db,
		llmService:  llmService,
		concurrency: *concurrency,
		logFile:     logFile,
	}

	// Get all words from files
	words, err := processor.readWordsFromDirectory(*dirPath)
	if err != nil {
		log.Fatalf("Failed to read words: %v", err)
	}

	fmt.Printf("Found %d words from %s\n", len(words), *dirPath)

	if *dryRun {
		fmt.Println("DRY RUN - Words that would be processed:")
		for i, word := range words {
			if i < 10 { // Show first 10 as preview
				fmt.Printf("  %s\n", word)
			} else if i == 10 {
				fmt.Printf("  ... and %d more words\n", len(words)-10)
				break
			}
		}
		return
	}

	// Process words
	stats := &ProcessStats{
		TotalWords: len(words),
		StartTime:  time.Now(),
	}

	err = processor.processWords(words, stats)
	if err != nil {
		log.Fatalf("Failed to process words: %v", err)
	}

	// Print final stats
	processed, errors, skipped := stats.GetStats()
	duration := time.Since(stats.StartTime)
	
	fmt.Printf("\n=== Processing Complete ===\n")
	fmt.Printf("Total words: %d\n", stats.TotalWords)
	fmt.Printf("Processed: %d\n", processed)
	fmt.Printf("Errors: %d\n", errors)
	fmt.Printf("Skipped: %d\n", skipped)
	fmt.Printf("Duration: %s\n", duration)
	fmt.Printf("Rate: %.2f words/minute\n", float64(processed)/duration.Minutes())
	
	log.Printf("Processing complete: %d processed, %d errors, %d skipped in %s", 
		processed, errors, skipped, duration)
}

func (wp *WordProcessor) readWordsFromDirectory(dirPath string) ([]string, error) {
	var allWords []string
	wordSet := make(map[string]bool) // To avoid duplicates

	err := filepath.WalkDir(dirPath, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}

		// Skip directories and non-text files
		if d.IsDir() {
			return nil
		}

		ext := strings.ToLower(filepath.Ext(path))
		if ext != ".txt" && ext != ".csv" {
			fmt.Printf("Skipping non-text file: %s\n", path)
			return nil
		}

		fmt.Printf("Reading file: %s\n", path)

		file, err := os.Open(path)
		if err != nil {
			log.Printf("Failed to open file %s: %v", path, err)
			return nil // Continue with other files
		}
		defer file.Close()

		scanner := bufio.NewScanner(file)
		lineNum := 0
		fileWords := 0

		for scanner.Scan() {
			lineNum++
			line := strings.TrimSpace(scanner.Text())
			
			// Skip empty lines and comments
			if line == "" || strings.HasPrefix(line, "#") || strings.HasPrefix(line, "//") {
				continue
			}

			// Handle CSV format (take first column)
			if ext == ".csv" {
				parts := strings.Split(line, ",")
				if len(parts) > 0 {
					line = strings.TrimSpace(strings.Trim(parts[0], "\""))
				}
			}

			// Basic word validation
			word := strings.ToLower(line)
			if len(word) < 2 || len(word) > 50 {
				continue
			}

			// Check for valid English word (basic check)
			if !isValidWord(word) {
				continue
			}

			// Add to set to avoid duplicates
			if !wordSet[word] {
				wordSet[word] = true
				allWords = append(allWords, word)
				fileWords++
			}
		}

		if err := scanner.Err(); err != nil {
			log.Printf("Error reading file %s: %v", path, err)
		}

		fmt.Printf("  Added %d unique words from %s\n", fileWords, filepath.Base(path))
		return nil
	})

	return allWords, err
}

func isValidWord(word string) bool {
	// Basic validation: only letters, no numbers or special characters
	for _, r := range word {
		if !((r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z')) {
			return false
		}
	}
	return len(word) >= 2
}

func (wp *WordProcessor) processWords(words []string, stats *ProcessStats) error {
	// Create word channel
	wordChan := make(chan string, 100)
	var wg sync.WaitGroup

	// Start progress reporter
	go wp.reportProgress(stats)

	// Start workers
	for i := 0; i < wp.concurrency; i++ {
		wg.Add(1)
		go func(workerID int) {
			defer wg.Done()
			wp.worker(workerID, wordChan, stats)
		}(i)
	}

	// Send words to workers
	go func() {
		defer close(wordChan)
		for _, word := range words {
			wordChan <- word
		}
	}()

	// Wait for all workers to complete
	wg.Wait()

	return nil
}

func (wp *WordProcessor) worker(workerID int, wordChan <-chan string, stats *ProcessStats) {
	for word := range wordChan {
		err := wp.processWord(word)
		if err != nil {
			log.Printf("Worker %d: Failed to process word '%s': %v", workerID, word, err)
			stats.IncrementErrors()
		} else {
			stats.IncrementProcessed()
		}

		// Small delay to avoid overwhelming the LLM service
		time.Sleep(100 * time.Millisecond)
	}
}

func (wp *WordProcessor) processWord(word string) error {
	// Check if word already exists
	var exists bool
	err := wp.db.QueryRow("SELECT EXISTS(SELECT 1 FROM words WHERE word = ?)", word).Scan(&exists)
	if err != nil {
		return fmt.Errorf("database query error: %w", err)
	}

	if exists {
		return nil // Skip existing words
	}

	// Generate definition using LLM
	definition, err := wp.llmService.GenerateCompleteDefinition(word)
	if err != nil {
		return fmt.Errorf("LLM generation error: %w", err)
	}

	// Insert word into database
	err = wp.insertWord(word, definition)
	if err != nil {
		return fmt.Errorf("database insert error: %w", err)
	}

	log.Printf("Successfully processed word: %s", word)
	return nil
}

func (wp *WordProcessor) insertWord(word string, def *WordDefinition) error {
	// Start transaction
	tx, err := wp.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	// Insert main word
	result, err := tx.Exec(`
		INSERT INTO words (word, korean_def, english_def, pronunciation, etymology, status)
		VALUES (?, ?, ?, ?, ?, 'complete')
	`, word, def.KoreanDef, def.EnglishDef, def.Pronunciation, def.Etymology)

	if err != nil {
		return err
	}

	wordID, err := result.LastInsertId()
	if err != nil {
		return err
	}

	// Insert synonyms
	for _, synonym := range def.Synonyms {
		_, err = tx.Exec(`
			INSERT INTO synonyms (word_id, synonym) VALUES (?, ?)
		`, wordID, synonym)
		if err != nil {
			log.Printf("Failed to insert synonym %s for word %s: %v", synonym, word, err)
		}
	}

	// Insert antonyms
	for _, antonym := range def.Antonyms {
		_, err = tx.Exec(`
			INSERT INTO antonyms (word_id, antonym) VALUES (?, ?)
		`, wordID, antonym)
		if err != nil {
			log.Printf("Failed to insert antonym %s for word %s: %v", antonym, word, err)
		}
	}

	// Insert derivatives
	for _, derivative := range def.Derivatives {
		_, err = tx.Exec(`
			INSERT INTO derivatives (word_id, derivative, type) VALUES (?, ?, ?)
		`, wordID, derivative.Word, derivative.Type)
		if err != nil {
			log.Printf("Failed to insert derivative %s for word %s: %v", derivative.Word, word, err)
		}
	}

	return tx.Commit()
}

func (wp *WordProcessor) reportProgress(stats *ProcessStats) {
	ticker := time.NewTicker(30 * time.Second)
	defer ticker.Stop()

	for range ticker.C {
		processed, errors, skipped := stats.GetStats()
		elapsed := time.Since(stats.StartTime)
		
		if processed+errors+skipped == 0 {
			continue
		}

		progress := float64(processed+errors+skipped) / float64(stats.TotalWords) * 100
		rate := float64(processed) / elapsed.Minutes()

		fmt.Printf("\rProgress: %.1f%% (%d/%d) | Processed: %d | Errors: %d | Rate: %.1f/min", 
			progress, processed+errors+skipped, stats.TotalWords, processed, errors, rate)
	}
}