package utils

import (
	"fmt"
	"log"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
)

// POSTaggingService provides Go interface to NLTK POS tagger
type POSTaggingService struct {
	pythonPath   string
	scriptPath   string
	databasePath string
}

// POSResult represents a POS tagging result
type POSResult struct {
	Type       string                 `json:"type"`
	Confidence float64                `json:"confidence"`
	IsPrimary  bool                   `json:"is_primary"`
	Details    map[string]interface{} `json:"details"`
}

// NewPOSTaggingService creates a new POS tagging service
func NewPOSTaggingService(dbPath string) (*POSTaggingService, error) {
	// Find the Python script
	possiblePaths := []string{
		"../tools/nltk_pos_tagger.py",
		"../../tools/nltk_pos_tagger.py", 
		"./tools/nltk_pos_tagger.py",
		"./nltk_pos_tagger.py",
	}
	
	var scriptPath string
	for _, path := range possiblePaths {
		if absPath, err := filepath.Abs(path); err == nil {
			scriptPath = absPath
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
	
	return &POSTaggingService{
		pythonPath:   pythonPath,
		scriptPath:   scriptPath,
		databasePath: dbPath,
	}, nil
}

// TagWord tags a single word and returns POS results
func (pts *POSTaggingService) TagWord(word string) ([]POSResult, error) {
	if word == "" {
		return nil, fmt.Errorf("word cannot be empty")
	}
	
	args := []string{
		pts.scriptPath,
		"--word", word,
		"--db", pts.databasePath,
	}
	
	cmd := exec.Command(pts.pythonPath, args...)
	output, err := cmd.CombinedOutput()
	if err != nil {
		return nil, fmt.Errorf("failed to execute POS tagger: %v\nOutput: %s", err, string(output))
	}
	
	return pts.parseOutput(string(output)), nil
}

// ProcessUntaggedWords processes all untagged words in the database
func (pts *POSTaggingService) ProcessUntaggedWords(batchSize int, limit int) error {
	args := []string{
		pts.scriptPath,
		"--batch", strconv.Itoa(batchSize),
		"--db", pts.databasePath,
	}
	
	if limit > 0 {
		args = append(args, "--limit", strconv.Itoa(limit))
	}
	
	log.Printf("Processing untagged words with batch size %d", batchSize)
	
	cmd := exec.Command(pts.pythonPath, args...)
	output, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("batch processing failed: %v\nOutput: %s", err, string(output))
	}
	
	log.Printf("Batch processing completed successfully")
	return nil
}

// ReprocessAllWords forces reprocessing of all words (use with caution)
func (pts *POSTaggingService) ReprocessAllWords(batchSize int, limit int) error {
	args := []string{
		pts.scriptPath,
		"--batch", strconv.Itoa(batchSize),
		"--force",
		"--db", pts.databasePath,
	}
	
	if limit > 0 {
		args = append(args, "--limit", strconv.Itoa(limit))
	}
	
	log.Printf("Force reprocessing words with batch size %d", batchSize)
	
	cmd := exec.Command(pts.pythonPath, args...)
	output, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("force reprocessing failed: %v\nOutput: %s", err, string(output))
	}
	
	log.Printf("Force reprocessing completed successfully")
	return nil
}

// CheckStatus returns the current status of POS tagging
func (pts *POSTaggingService) CheckStatus() (map[string]interface{}, error) {
	args := []string{
		pts.scriptPath,
		"--dry-run",
		"--db", pts.databasePath,
	}
	
	cmd := exec.Command(pts.pythonPath, args...)
	output, err := cmd.CombinedOutput()
	if err != nil {
		return nil, fmt.Errorf("status check failed: %v\nOutput: %s", err, string(output))
	}
	
	// Parse output to extract status information
	status := map[string]interface{}{
		"python_path":   pts.pythonPath,
		"script_path":   pts.scriptPath,
		"database_path": pts.databasePath,
		"status":        "available",
	}
	
	// Extract word counts from output
	lines := strings.Split(string(output), "\n")
	for _, line := range lines {
		if strings.Contains(line, "words to process") {
			// Parse number of untagged words
			parts := strings.Fields(line)
			for i, part := range parts {
				if part == "Found" && i+1 < len(parts) {
					if count, err := strconv.Atoi(parts[i+1]); err == nil {
						status["untagged_words"] = count
					}
					break
				}
			}
		}
	}
	
	return status, nil
}

// parseOutput parses the Python script output to extract POS results
func (pts *POSTaggingService) parseOutput(output string) []POSResult {
	results := []POSResult{}
	lines := strings.Split(output, "\n")
	
	for _, line := range lines {
		line = strings.TrimSpace(line)
		if strings.HasPrefix(line, "- ") {
			if result, err := pts.parseResultLine(line); err == nil {
				results = append(results, result)
			}
		}
	}
	
	return results
}

// parseResultLine parses a single result line
func (pts *POSTaggingService) parseResultLine(line string) (POSResult, error) {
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
	
	var confidence float64 = 1.0
	var isPrimary bool
	
	for _, param := range params {
		if strings.HasPrefix(param, "confidence: ") {
			confidenceStr := strings.TrimPrefix(param, "confidence: ")
			if conf, err := strconv.ParseFloat(confidenceStr, 64); err == nil {
				confidence = conf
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

// IsAvailable checks if the POS tagging service is available
func (pts *POSTaggingService) IsAvailable() bool {
	// Check Python interpreter
	if _, err := exec.LookPath(pts.pythonPath); err != nil {
		return false
	}
	
	// Test NLTK installation
	cmd := exec.Command(pts.pythonPath, "-c", "import nltk; print('OK')")
	return cmd.Run() == nil
}

// GetInfo returns service information
func (pts *POSTaggingService) GetInfo() map[string]interface{} {
	return map[string]interface{}{
		"service":       "POS Tagging Service",
		"backend":       "NLTK (Python)",
		"python_path":   pts.pythonPath,
		"script_path":   pts.scriptPath,
		"database_path": pts.databasePath,
		"available":     pts.IsAvailable(),
		"version":       "1.0.0",
	}
}