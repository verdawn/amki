package utils

import (
	"fmt"
	"log"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
)

// LLMMetadataService provides Go interface to LLM metadata generator
type LLMMetadataService struct {
	pythonPath   string
	scriptPath   string
	databasePath string
	llmURL       string
	model        string
}

// WordMetadata represents generated metadata
type WordMetadata struct {
	DifficultyLevel    int      `json:"difficulty_level"`
	Category          string   `json:"category"`
	Tags              []string `json:"tags"`
	PhoneticIPA       string   `json:"phonetic_ipa"`
	ExampleSentences  []string `json:"example_sentences"`
	SyllableCount     int      `json:"syllable_count"`
	IsCompound        bool     `json:"is_compound"`
	RootWord          string   `json:"root_word"`
	LanguageOrigin    string   `json:"language_origin"`
	Notes             string   `json:"notes"`
	WordLength        int      `json:"word_length"`
}

// NewLLMMetadataService creates a new LLM metadata service
func NewLLMMetadataService(dbPath string, llmURL string, model string) (*LLMMetadataService, error) {
	// Find the Python script
	possiblePaths := []string{
		"../tools/llm_metadata_generator.py",
		"../../tools/llm_metadata_generator.py", 
		"./tools/llm_metadata_generator.py",
		"./llm_metadata_generator.py",
	}
	
	var scriptPath string
	for _, path := range possiblePaths {
		if absPath, err := filepath.Abs(path); err == nil {
			scriptPath = absPath
			break
		}
	}
	
	if scriptPath == "" {
		return nil, fmt.Errorf("could not find llm_metadata_generator.py script")
	}
	
	// Find Python interpreter
	pythonPath := "python3"
	if _, err := exec.LookPath("python3"); err != nil {
		pythonPath = "python"
		if _, err := exec.LookPath("python"); err != nil {
			return nil, fmt.Errorf("could not find Python interpreter")
		}
	}
	
	// Set defaults
	if llmURL == "" {
		llmURL = "http://localhost:11434/v1/chat/completions"
	}
	if model == "" {
		model = "gpt-oss:20b"
	}
	
	return &LLMMetadataService{
		pythonPath:   pythonPath,
		scriptPath:   scriptPath,
		databasePath: dbPath,
		llmURL:       llmURL,
		model:        model,
	}, nil
}

// GenerateMetadata generates metadata for a single word
func (lms *LLMMetadataService) GenerateMetadata(word string) (*WordMetadata, error) {
	if word == "" {
		return nil, fmt.Errorf("word cannot be empty")
	}
	
	args := []string{
		lms.scriptPath,
		"--word", word,
		"--db", lms.databasePath,
		"--llm-url", lms.llmURL,
		"--model", lms.model,
	}
	
	cmd := exec.Command(lms.pythonPath, args...)
	output, err := cmd.CombinedOutput()
	if err != nil {
		return nil, fmt.Errorf("failed to execute metadata generator: %v\nOutput: %s", err, string(output))
	}
	
	return lms.parseOutput(string(output)), nil
}

// ProcessUntaggedWords processes all words without metadata
func (lms *LLMMetadataService) ProcessUntaggedWords(batchSize int, limit int) error {
	args := []string{
		lms.scriptPath,
		"--batch", strconv.Itoa(batchSize),
		"--db", lms.databasePath,
		"--llm-url", lms.llmURL,
		"--model", lms.model,
	}
	
	if limit > 0 {
		args = append(args, "--limit", strconv.Itoa(limit))
	}
	
	log.Printf("Processing words without metadata with batch size %d", batchSize)
	
	cmd := exec.Command(lms.pythonPath, args...)
	output, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("batch processing failed: %v\nOutput: %s", err, string(output))
	}
	
	log.Printf("Batch metadata generation completed successfully")
	return nil
}

// RegenerateAllMetadata forces regeneration of all metadata (use with caution)
func (lms *LLMMetadataService) RegenerateAllMetadata(batchSize int, limit int) error {
	args := []string{
		lms.scriptPath,
		"--batch", strconv.Itoa(batchSize),
		"--force",
		"--db", lms.databasePath,
		"--llm-url", lms.llmURL,
		"--model", lms.model,
	}
	
	if limit > 0 {
		args = append(args, "--limit", strconv.Itoa(limit))
	}
	
	log.Printf("Force regenerating metadata with batch size %d", batchSize)
	
	cmd := exec.Command(lms.pythonPath, args...)
	output, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("force regeneration failed: %v\nOutput: %s", err, string(output))
	}
	
	log.Printf("Force metadata regeneration completed successfully")
	return nil
}

// CheckStatus returns the current status of metadata generation
func (lms *LLMMetadataService) CheckStatus() (map[string]interface{}, error) {
	args := []string{
		lms.scriptPath,
		"--dry-run",
		"--db", lms.databasePath,
		"--llm-url", lms.llmURL,
		"--model", lms.model,
	}
	
	cmd := exec.Command(lms.pythonPath, args...)
	output, err := cmd.CombinedOutput()
	if err != nil {
		return nil, fmt.Errorf("status check failed: %v\nOutput: %s", err, string(output))
	}
	
	// Parse output to extract status information
	status := map[string]interface{}{
		"python_path":   lms.pythonPath,
		"script_path":   lms.scriptPath,
		"database_path": lms.databasePath,
		"llm_url":       lms.llmURL,
		"model":         lms.model,
		"status":        "available",
	}
	
	// Extract word counts from output
	lines := strings.Split(string(output), "\n")
	for _, line := range lines {
		if strings.Contains(line, "words to process") {
			// Parse number of words without metadata
			parts := strings.Fields(line)
			for i, part := range parts {
				if part == "Found" && i+1 < len(parts) {
					if count, err := strconv.Atoi(parts[i+1]); err == nil {
						status["words_without_metadata"] = count
					}
					break
				}
			}
		}
	}
	
	return status, nil
}

// parseOutput parses the Python script output to extract metadata
func (lms *LLMMetadataService) parseOutput(output string) *WordMetadata {
	metadata := &WordMetadata{}
	lines := strings.Split(output, "\n")
	
	for _, line := range lines {
		line = strings.TrimSpace(line)
		
		if strings.HasPrefix(line, "Difficulty: ") {
			diffStr := strings.TrimPrefix(line, "Difficulty: ")
			diffStr = strings.Split(diffStr, "/")[0]
			if diff, err := strconv.Atoi(diffStr); err == nil {
				metadata.DifficultyLevel = diff
			}
		} else if strings.HasPrefix(line, "Category: ") {
			metadata.Category = strings.TrimPrefix(line, "Category: ")
		} else if strings.HasPrefix(line, "Tags: ") {
			tagsStr := strings.TrimPrefix(line, "Tags: ")
			// Parse tags from string representation like "['tag1', 'tag2', 'tag3']"
			tagsStr = strings.Trim(tagsStr, "[]")
			if tagsStr != "" {
				tagParts := strings.Split(tagsStr, "', '")
				for i, tag := range tagParts {
					tagParts[i] = strings.Trim(tag, "'\"")
				}
				metadata.Tags = tagParts
			}
		} else if strings.HasPrefix(line, "IPA: ") {
			metadata.PhoneticIPA = strings.TrimPrefix(line, "IPA: ")
		} else if strings.HasPrefix(line, "Syllables: ") {
			syllStr := strings.TrimPrefix(line, "Syllables: ")
			if syll, err := strconv.Atoi(syllStr); err == nil {
				metadata.SyllableCount = syll
			}
		} else if strings.HasPrefix(line, "Compound: ") {
			compStr := strings.TrimPrefix(line, "Compound: ")
			metadata.IsCompound = compStr == "True"
		} else if strings.HasPrefix(line, "Origin: ") {
			metadata.LanguageOrigin = strings.TrimPrefix(line, "Origin: ")
		} else if strings.HasPrefix(line, "Examples: ") {
			examplesStr := strings.TrimPrefix(line, "Examples: ")
			// Parse examples from string representation
			examplesStr = strings.Trim(examplesStr, "[]")
			if examplesStr != "" {
				exampleParts := strings.Split(examplesStr, "', '")
				for i, example := range exampleParts {
					exampleParts[i] = strings.Trim(example, "'\"")
				}
				metadata.ExampleSentences = exampleParts
			}
		} else if strings.HasPrefix(line, "Notes: ") {
			metadata.Notes = strings.TrimPrefix(line, "Notes: ")
		}
	}
	
	return metadata
}

// IsAvailable checks if the LLM metadata service is available
func (lms *LLMMetadataService) IsAvailable() bool {
	// Check Python interpreter
	if _, err := exec.LookPath(lms.pythonPath); err != nil {
		return false
	}
	
	// Test requests library
	cmd := exec.Command(lms.pythonPath, "-c", "import requests; print('OK')")
	if cmd.Run() != nil {
		return false
	}
	
	// Test LLM connection (basic test)
	args := []string{
		lms.scriptPath,
		"--word", "test",
		"--db", lms.databasePath,
		"--llm-url", lms.llmURL,
		"--model", lms.model,
	}
	
	cmd = exec.Command(lms.pythonPath, args...)
	return cmd.Run() == nil
}

// GetInfo returns service information
func (lms *LLMMetadataService) GetInfo() map[string]interface{} {
	return map[string]interface{}{
		"service":       "LLM Metadata Generation Service",
		"backend":       "LLM (Python + Ollama)",
		"python_path":   lms.pythonPath,
		"script_path":   lms.scriptPath,
		"database_path": lms.databasePath,
		"llm_url":       lms.llmURL,
		"model":         lms.model,
		"available":     lms.IsAvailable(),
		"version":       "1.0.0",
	}
}

// GetSupportedCategories returns list of supported word categories
func (lms *LLMMetadataService) GetSupportedCategories() []string {
	return []string{
		"academic", "business", "casual", "technical", "medical", 
		"legal", "scientific", "literary", "colloquial",
	}
}