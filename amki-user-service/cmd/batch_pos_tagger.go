package main

import (
	"bufio"
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

// POSResult represents a part-of-speech tagging result
type POSResult struct {
	Type       string                 `json:"type"`
	Confidence float64                `json:"confidence"`
	IsPrimary  bool                   `json:"is_primary"`
	Details    map[string]interface{} `json:"details"`
}

// BatchPOSTagger wraps the NLTK POS tagger for Go usage
type BatchPOSTagger struct {
	pythonPath   string
	scriptPath   string
	databasePath string
}

// NewBatchPOSTagger creates a new batch POS tagger instance
func NewBatchPOSTagger() (*BatchPOSTagger, error) {
	// Find the Python script
	possiblePaths := []string{
		"../tools/nltk_pos_tagger.py",
		"../../tools/nltk_pos_tagger.py", 
		"./tools/nltk_pos_tagger.py",
		"./nltk_pos_tagger.py",
	}
	
	var scriptPath string
	for _, path := range possiblePaths {
		if _, err := os.Stat(path); err == nil {
			scriptPath, _ = filepath.Abs(path)
			break
		}
	}
	
	if scriptPath == "" {
		return nil, fmt.Errorf("could not find nltk_pos_tagger.py script")
	}
	
	// Find Python interpreter
	pythonPath := "python3"
	if _, err := exec.LookPath("python3"); err != nil {
		pythonPath = "python"
		if _, err := exec.LookPath("python"); err != nil {
			return nil, fmt.Errorf("could not find Python interpreter")
		}
	}
	
	// Find database path
	possibleDBPaths := []string{
		"./amki.db",
		"../amki.db",
		"../backend/amki.db",
	}
	
	var dbPath string
	for _, path := range possibleDBPaths {
		if _, err := os.Stat(path); err == nil {
			dbPath, _ = filepath.Abs(path)
			break
		}
	}
	
	if dbPath == "" {
		return nil, fmt.Errorf("could not find amki.db database file")
	}
	
	return &BatchPOSTagger{
		pythonPath:   pythonPath,
		scriptPath:   scriptPath,
		databasePath: dbPath,
	}, nil
}

// TagSingleWord tags a single word and returns the results
func (bt *BatchPOSTagger) TagSingleWord(word string) ([]POSResult, error) {
	if word == "" {
		return nil, fmt.Errorf("word cannot be empty")
	}
	
	args := []string{
		bt.scriptPath,
		"--word", word,
		"--db", bt.databasePath,
	}
	
	cmd := exec.Command(bt.pythonPath, args...)
	
	output, err := cmd.CombinedOutput()
	if err != nil {
		return nil, fmt.Errorf("failed to execute POS tagger: %v\nOutput: %s", err, string(output))
	}
	
	// Parse the output to extract POS results
	// The output format is line-based with patterns like "- noun (confidence: 0.75, primary: true)"
	results := []POSResult{}
	lines := strings.Split(string(output), "\n")
	
	for _, line := range lines {
		line = strings.TrimSpace(line)
		if strings.HasPrefix(line, "- ") {
			result, err := bt.parseResultLine(line)
			if err == nil {
				results = append(results, result)
			}
		}
	}
	
	return results, nil
}

// parseResultLine parses a result line from the Python script output
func (bt *BatchPOSTagger) parseResultLine(line string) (POSResult, error) {
	// Expected format: "- noun (confidence: 0.75, primary: true)"
	line = strings.TrimPrefix(line, "- ")
	
	parts := strings.Split(line, " (")
	if len(parts) != 2 {
		return POSResult{}, fmt.Errorf("invalid result line format")
	}
	
	wordType := strings.TrimSpace(parts[0])
	
	// Parse confidence and primary from the second part
	paramStr := strings.TrimSuffix(parts[1], ")")
	params := strings.Split(paramStr, ", ")
	
	var confidence float64
	var isPrimary bool
	
	for _, param := range params {
		if strings.HasPrefix(param, "confidence: ") {
			confidenceStr := strings.TrimPrefix(param, "confidence: ")
			var err error
			confidence, err = strconv.ParseFloat(confidenceStr, 64)
			if err != nil {
				confidence = 1.0
			}
		} else if strings.HasPrefix(param, "primary: ") {
			primaryStr := strings.TrimPrefix(param, "primary: ")
			isPrimary = primaryStr == "True" || primaryStr == "true"
		}
	}
	
	return POSResult{
		Type:       wordType,
		Confidence: confidence,
		IsPrimary:  isPrimary,
		Details:    map[string]interface{}{"method": "nltk_go_wrapper"},
	}, nil
}

// ProcessBatch processes words in batches
func (bt *BatchPOSTagger) ProcessBatch(batchSize int, limit int, dryRun bool, force bool) (map[string]int, error) {
	args := []string{
		bt.scriptPath,
		"--batch", strconv.Itoa(batchSize),
		"--db", bt.databasePath,
	}
	
	if limit > 0 {
		args = append(args, "--limit", strconv.Itoa(limit))
	}
	
	if dryRun {
		args = append(args, "--dry-run")
	}
	
	if force {
		args = append(args, "--force")
	}
	
	log.Printf("Executing: %s %s", bt.pythonPath, strings.Join(args, " "))
	
	cmd := exec.Command(bt.pythonPath, args...)
	
	// Set up streaming output
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		return nil, fmt.Errorf("failed to create stdout pipe: %v", err)
	}
	
	stderr, err := cmd.StderrPipe()
	if err != nil {
		return nil, fmt.Errorf("failed to create stderr pipe: %v", err)
	}
	
	// Start the command
	if err := cmd.Start(); err != nil {
		return nil, fmt.Errorf("failed to start POS tagger: %v", err)
	}
	
	// Stream output in real-time
	go func() {
		scanner := bufio.NewScanner(stdout)
		for scanner.Scan() {
			log.Printf("[POS-TAGGER] %s", scanner.Text())
		}
	}()
	
	go func() {
		scanner := bufio.NewScanner(stderr)
		for scanner.Scan() {
			log.Printf("[POS-TAGGER-ERR] %s", scanner.Text())
		}
	}()
	
	// Wait for completion
	if err := cmd.Wait(); err != nil {
		return nil, fmt.Errorf("POS tagger failed: %v", err)
	}
	
	log.Println("Batch processing completed successfully")
	
	// Return basic stats (would need to parse from output in real implementation)
	return map[string]int{
		"processed":  0, // Would parse from output
		"successful": 0, // Would parse from output
		"failed":     0, // Would parse from output
	}, nil
}

// CheckDependencies verifies that all required dependencies are available
func (bt *BatchPOSTagger) CheckDependencies() error {
	// Check Python interpreter
	if _, err := exec.LookPath(bt.pythonPath); err != nil {
		return fmt.Errorf("Python interpreter not found: %s", bt.pythonPath)
	}
	
	// Check script file
	if _, err := os.Stat(bt.scriptPath); err != nil {
		return fmt.Errorf("POS tagger script not found: %s", bt.scriptPath)
	}
	
	// Check database file
	if _, err := os.Stat(bt.databasePath); err != nil {
		return fmt.Errorf("database file not found: %s", bt.databasePath)
	}
	
	// Test NLTK installation
	cmd := exec.Command(bt.pythonPath, "-c", "import nltk; print('NLTK available')")
	if err := cmd.Run(); err != nil {
		return fmt.Errorf("NLTK not available in Python environment")
	}
	
	log.Println("All dependencies are available")
	return nil
}

// GetInfo returns information about the tagger configuration
func (bt *BatchPOSTagger) GetInfo() map[string]interface{} {
	return map[string]interface{}{
		"python_path":   bt.pythonPath,
		"script_path":   bt.scriptPath,
		"database_path": bt.databasePath,
		"version":       "1.0.0",
		"description":   "Go wrapper for NLTK-based POS tagger",
	}
}

func main() {
	var (
		word      = flag.String("word", "", "Tag a single word (for testing)")
		batchSize = flag.Int("batch", 100, "Batch size for processing")
		limit     = flag.Int("limit", 0, "Limit number of words to process")
		dryRun    = flag.Bool("dry-run", false, "Show what would be done without making changes")
		force     = flag.Bool("force", false, "Force reprocessing of already tagged words")
		check     = flag.Bool("check", false, "Check dependencies and configuration")
		info      = flag.Bool("info", false, "Show tagger information")
	)
	flag.Parse()
	
	// Initialize the batch POS tagger
	tagger, err := NewBatchPOSTagger()
	if err != nil {
		log.Fatalf("Failed to initialize POS tagger: %v", err)
	}
	
	// Handle different modes
	if *info {
		info := tagger.GetInfo()
		infoJSON, _ := json.MarshalIndent(info, "", "  ")
		fmt.Println(string(infoJSON))
		return
	}
	
	if *check {
		if err := tagger.CheckDependencies(); err != nil {
			log.Fatalf("Dependency check failed: %v", err)
		}
		log.Println("All dependencies satisfied ✓")
		return
	}
	
	if *word != "" {
		// Single word mode
		log.Printf("Tagging word: '%s'", *word)
		
		start := time.Now()
		results, err := tagger.TagSingleWord(*word)
		duration := time.Since(start)
		
		if err != nil {
			log.Fatalf("Failed to tag word: %v", err)
		}
		
		fmt.Printf("Tagging completed in %v\n", duration)
		if len(results) > 0 {
			fmt.Println("Results:")
			for _, result := range results {
				fmt.Printf("  - %s (confidence: %.2f, primary: %t)\n", 
					result.Type, result.Confidence, result.IsPrimary)
			}
		} else {
			fmt.Println("No POS tags found")
		}
		return
	}
	
	// Batch processing mode
	log.Println("Starting batch POS tagging...")
	if *dryRun {
		log.Println("DRY RUN MODE - No changes will be made")
	}
	
	start := time.Now()
	stats, err := tagger.ProcessBatch(*batchSize, *limit, *dryRun, *force)
	duration := time.Since(start)
	
	if err != nil {
		log.Fatalf("Batch processing failed: %v", err)
	}
	
	log.Printf("Batch processing completed in %v", duration)
	fmt.Printf("Statistics: %+v\n", stats)
}