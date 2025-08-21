package services

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
)

type LLMService struct {
	BaseURL string
	Model   string
}

type ChatMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type ChatRequest struct {
	Model       string        `json:"model"`
	Messages    []ChatMessage `json:"messages"`
	MaxTokens   int          `json:"max_tokens"`
	Temperature float64      `json:"temperature"`
}

type ChatResponse struct {
	Choices []struct {
		Message struct {
			Content string `json:"content"`
		} `json:"message"`
	} `json:"choices"`
}

type WordDefinition struct {
	KoreanDef     string   `json:"korean_def,omitempty"`
	EnglishDef    string   `json:"english_def,omitempty"`
	Pronunciation string   `json:"pronunciation,omitempty"`
	Etymology     string   `json:"etymology,omitempty"`
	Synonyms      []string `json:"synonyms,omitempty"`
	Antonyms      []string `json:"antonyms,omitempty"`
	Derivatives   []struct {
		Word string `json:"word"`
		Type string `json:"type"`
	} `json:"derivatives,omitempty"`
}

func NewLLMService() *LLMService {
	return &LLMService{
		BaseURL: "http://localhost:11434/v1",
		Model:   "gpt-oss:20b",
	}
}

func (s *LLMService) GenerateDefinition(word string, mode string) (*WordDefinition, error) {
	var prompt string
	
	if mode == "korean" {
		prompt = fmt.Sprintf(`Word: "%s"

Return JSON only:
{
  "korean_def": "핵심 한국어 뜻",
  "pronunciation": "/발음/",
  "etymology": "어원",
  "synonyms": ["동의어1", "동의어2", "동의어3"],
  "antonyms": ["반의어1", "반의어2"],
  "derivatives": [
    {"word": "파생어1", "type": "품사"},
    {"word": "파생어2", "type": "품사"}
  ]
}`, word)
	} else {
		prompt = fmt.Sprintf(`Word: "%s"

Return JSON only:
{
  "english_def": "core definition",
  "pronunciation": "/pronunciation/",
  "etymology": "etymology", 
  "synonyms": ["synonym1", "synonym2", "synonym3"],
  "antonyms": ["antonym1", "antonym2"],
  "derivatives": [
    {"word": "derivative1", "type": "part of speech"},
    {"word": "derivative2", "type": "part of speech"}
  ]
}`, word)
	}

	chatReq := ChatRequest{
		Model: s.Model,
		Messages: []ChatMessage{
			{
				Role:    "system",
				Content: "Return valid JSON only. No explanation.",
			},
			{
				Role:    "user",
				Content: prompt,
			},
		},
		MaxTokens:   4000,
		Temperature: 0.1,
	}

	jsonData, err := json.Marshal(chatReq)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal request: %w", err)
	}

	log.Printf("=== LLM Request for word: %s ===", word)
	log.Printf("Request URL: %s", s.BaseURL+"/chat/completions")
	log.Printf("Request Payload: %s", string(jsonData))
	
	resp, err := http.Post(s.BaseURL+"/chat/completions", "application/json", bytes.NewBuffer(jsonData))
	if err != nil {
		log.Printf("=== LLM ERROR for word: %s ===", word)
		log.Printf("HTTP Error: %v", err)
		return nil, fmt.Errorf("failed to send request to Ollama: %w", err)
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		log.Printf("Failed to read response: %v", err)
		return nil, fmt.Errorf("failed to read response: %w", err)
	}

	if resp.StatusCode != http.StatusOK {
		log.Printf("=== LLM ERROR for word: %s ===", word)
		log.Printf("HTTP Status: %d", resp.StatusCode)
		log.Printf("Error Response: %s", string(body))
		return nil, fmt.Errorf("Ollama returned status %d: %s", resp.StatusCode, string(body))
	}

	log.Printf("=== LLM Response for word: %s ===", word)
	log.Printf("HTTP Status: %d", resp.StatusCode)
	log.Printf("Raw Response: %s", string(body))

	var chatResp ChatResponse
	if err := json.Unmarshal(body, &chatResp); err != nil {
		log.Printf("=== LLM ERROR for word: %s ===", word)
		log.Printf("JSON Unmarshal Error: %v", err)
		log.Printf("Response Body: %s", string(body))
		return nil, fmt.Errorf("failed to unmarshal Ollama response: %w", err)
	}

	if len(chatResp.Choices) == 0 {
		log.Printf("=== LLM ERROR for word: %s ===", word)
		log.Printf("No choices in response")
		log.Printf("Response: %+v", chatResp)
		return nil, fmt.Errorf("no choices in Ollama response")
	}

	content := chatResp.Choices[0].Message.Content
	content = strings.TrimSpace(content)
	
	log.Printf("=== LLM Content Processing for word: %s ===", word)
	log.Printf("Content before cleaning: %s", content)
	
	// Sometimes LLM wraps JSON in code blocks, so clean it up
	if strings.HasPrefix(content, "```json") {
		content = strings.TrimPrefix(content, "```json")
		content = strings.TrimSuffix(content, "```")
		content = strings.TrimSpace(content)
	} else if strings.HasPrefix(content, "```") {
		content = strings.TrimPrefix(content, "```")
		content = strings.TrimSuffix(content, "```")
		content = strings.TrimSpace(content)
	}

	log.Printf("Content after cleaning: %s", content)

	// Check if response appears to be truncated (doesn't end with } or contains incomplete JSON)
	if !strings.HasSuffix(strings.TrimSpace(content), "}") {
		log.Printf("=== LLM WARNING for word: %s ===", word)
		log.Printf("Response appears to be truncated (doesn't end with })")
		log.Printf("Truncated content: %s", content)
	}

	var definition WordDefinition
	if err := json.Unmarshal([]byte(content), &definition); err != nil {
		log.Printf("=== LLM ERROR for word: %s ===", word)
		log.Printf("JSON Parse Error: %v", err)
		log.Printf("Content to parse: %s", content)
		
		// If JSON parsing failed but we have content, it might be truncated
		if len(content) > 100 && strings.Contains(content, `"`) {
			return nil, fmt.Errorf("response appears truncated or malformed JSON: %w", err)
		}
		
		return nil, fmt.Errorf("failed to parse definition JSON: %w", err)
	}

	log.Printf("=== LLM SUCCESS for word: %s ===", word)
	if mode == "korean" {
		log.Printf("Korean Definition: %s", definition.KoreanDef)
	} else {
		log.Printf("English Definition: %s", definition.EnglishDef)
	}
	log.Printf("Pronunciation: %s", definition.Pronunciation)
	log.Printf("Etymology: %s", definition.Etymology)
	log.Printf("Synonyms: %v", definition.Synonyms)
	log.Printf("Antonyms: %v", definition.Antonyms)
	log.Printf("Derivatives: %v", definition.Derivatives)

	return &definition, nil
}

// GenerateDefinitionWithRetry attempts to generate definition with retry logic for truncated responses
func (s *LLMService) GenerateDefinitionWithRetry(word string, mode string, maxRetries int) (*WordDefinition, error) {
	for attempt := 0; attempt < maxRetries; attempt++ {
		log.Printf("=== LLM Attempt %d/%d for word: %s, mode: %s ===", attempt+1, maxRetries, word, mode)
		
		definition, err := s.GenerateDefinition(word, mode)
		if err != nil {
			// If it's a truncation error and we have retries left, try again with shorter prompt
			if strings.Contains(err.Error(), "truncated") && attempt < maxRetries-1 {
				log.Printf("Truncation detected, retrying with shorter prompt...")
				continue
			}
			// If it's the last attempt or not a truncation error, return the error
			if attempt == maxRetries-1 {
				return nil, fmt.Errorf("failed after %d attempts: %w", maxRetries, err)
			}
			continue
		}
		
		// Success - validate that we got meaningful content
		if mode == "korean" && definition.KoreanDef != "" {
			return definition, nil
		} else if mode == "english" && definition.EnglishDef != "" {
			return definition, nil
		}
		
		// If we didn't get the expected content, retry
		if attempt < maxRetries-1 {
			log.Printf("Empty definition received, retrying...")
			continue
		}
	}
	
	return nil, fmt.Errorf("failed to generate meaningful definition after %d attempts", maxRetries)
}

// GenerateCompleteDefinition implements progressive query strategy
func (s *LLMService) GenerateCompleteDefinition(word string) (*WordDefinition, error) {
	log.Printf("=== Starting progressive query strategy for word: %s ===", word)
	
	// Phase 1: Try single comprehensive query (Korean + English)
	definition, err := s.tryComprehensiveQuery(word)
	if err == nil && s.isDefinitionComplete(definition) {
		log.Printf("Phase 1 SUCCESS: Comprehensive query succeeded for word: %s", word)
		return definition, nil
	}
	log.Printf("Phase 1 FAILED: %v", err)
	
	// Phase 2: Try two separate queries (Korean, then English)
	definition, err = s.tryTwoPartQuery(word)
	if err == nil && (definition.KoreanDef != "" || definition.EnglishDef != "") {
		log.Printf("Phase 2 SUCCESS: Two-part query succeeded for word: %s", word)
		return definition, nil
	}
	log.Printf("Phase 2 FAILED: %v", err)
	
	// Phase 3: Try three minimal queries (definition only, pronunciation+etymology, synonyms+antonyms+derivatives)
	definition, err = s.tryThreePartQuery(word)
	if err == nil && (definition.KoreanDef != "" || definition.EnglishDef != "") {
		log.Printf("Phase 3 SUCCESS: Three-part query succeeded for word: %s", word)
		return definition, nil
	}
	log.Printf("Phase 3 FAILED: %v", err)
	
	// All phases failed
	return nil, fmt.Errorf("all progressive query phases failed for word: %s, final error: %v", word, err)
}

// Phase 1: Single comprehensive query
func (s *LLMService) tryComprehensiveQuery(word string) (*WordDefinition, error) {
	prompt := fmt.Sprintf(`Word: "%s"

Return complete JSON:
{
  "korean_def": "핵심 한국어 뜻",
  "english_def": "core English definition",
  "pronunciation": "/pronunciation/",
  "etymology": "etymology",
  "synonyms": ["synonym1", "synonym2", "synonym3"],
  "antonyms": ["antonym1", "antonym2"],
  "derivatives": [
    {"word": "derivative1", "type": "part of speech"},
    {"word": "derivative2", "type": "part of speech"}
  ]
}`, word)

	return s.executeQuery(word, prompt, "comprehensive")
}

// Phase 2: Two separate queries
func (s *LLMService) tryTwoPartQuery(word string) (*WordDefinition, error) {
	// First query: Korean info
	koreanDef, koreanErr := s.GenerateDefinition(word, "korean")
	
	// Second query: English info
	englishDef, englishErr := s.GenerateDefinition(word, "english")
	
	// Merge results
	result := &WordDefinition{}
	
	if koreanErr == nil && koreanDef != nil {
		result.KoreanDef = koreanDef.KoreanDef
		if koreanDef.Pronunciation != "" {
			result.Pronunciation = koreanDef.Pronunciation
		}
		if koreanDef.Etymology != "" {
			result.Etymology = koreanDef.Etymology
		}
		result.Synonyms = append(result.Synonyms, koreanDef.Synonyms...)
		result.Antonyms = append(result.Antonyms, koreanDef.Antonyms...)
		result.Derivatives = append(result.Derivatives, koreanDef.Derivatives...)
	}
	
	if englishErr == nil && englishDef != nil {
		result.EnglishDef = englishDef.EnglishDef
		if result.Pronunciation == "" && englishDef.Pronunciation != "" {
			result.Pronunciation = englishDef.Pronunciation
		}
		if result.Etymology == "" && englishDef.Etymology != "" {
			result.Etymology = englishDef.Etymology
		}
		// Merge arrays (avoiding duplicates would be ideal but keeping simple for now)
		result.Synonyms = append(result.Synonyms, englishDef.Synonyms...)
		result.Antonyms = append(result.Antonyms, englishDef.Antonyms...)
		result.Derivatives = append(result.Derivatives, englishDef.Derivatives...)
	}
	
	if koreanErr != nil && englishErr != nil {
		return nil, fmt.Errorf("both Korean and English queries failed: Korean: %v, English: %v", koreanErr, englishErr)
	}
	
	return result, nil
}

// Phase 3: Three minimal queries
func (s *LLMService) tryThreePartQuery(word string) (*WordDefinition, error) {
	result := &WordDefinition{}
	
	// Query 1: Basic definitions only
	prompt1 := fmt.Sprintf(`Word: "%s"

Return JSON with definitions only:
{
  "korean_def": "핵심 한국어 뜻",
  "english_def": "core English definition"
}`, word)
	
	def1, err1 := s.executeQuery(word, prompt1, "definitions")
	if err1 == nil && def1 != nil {
		result.KoreanDef = def1.KoreanDef
		result.EnglishDef = def1.EnglishDef
	}
	
	// Query 2: Pronunciation and etymology
	prompt2 := fmt.Sprintf(`Word: "%s"

Return JSON:
{
  "pronunciation": "/pronunciation/",
  "etymology": "etymology"
}`, word)
	
	def2, err2 := s.executeQuery(word, prompt2, "pronunciation")
	if err2 == nil && def2 != nil {
		result.Pronunciation = def2.Pronunciation
		result.Etymology = def2.Etymology
	}
	
	// Query 3: Related words
	prompt3 := fmt.Sprintf(`Word: "%s"

Return JSON:
{
  "synonyms": ["synonym1", "synonym2"],
  "antonyms": ["antonym1", "antonym2"],
  "derivatives": [
    {"word": "derivative1", "type": "type1"},
    {"word": "derivative2", "type": "type2"}
  ]
}`, word)
	
	def3, err3 := s.executeQuery(word, prompt3, "related")
	if err3 == nil && def3 != nil {
		result.Synonyms = def3.Synonyms
		result.Antonyms = def3.Antonyms
		result.Derivatives = def3.Derivatives
	}
	
	// Check if we got at least basic definitions
	if result.KoreanDef == "" && result.EnglishDef == "" {
		return nil, fmt.Errorf("failed to get basic definitions: def_err=%v, pron_err=%v, rel_err=%v", err1, err2, err3)
	}
	
	return result, nil
}

// Helper function to execute a single query
func (s *LLMService) executeQuery(word string, prompt string, queryType string) (*WordDefinition, error) {
	log.Printf("=== Executing %s query for word: %s ===", queryType, word)
	
	chatReq := ChatRequest{
		Model: s.Model,
		Messages: []ChatMessage{
			{
				Role:    "system",
				Content: "Return valid JSON only. No explanation.",
			},
			{
				Role:    "user",
				Content: prompt,
			},
		},
		MaxTokens:   4000,
		Temperature: 0.1,
	}

	jsonData, err := json.Marshal(chatReq)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal request: %w", err)
	}

	log.Printf("=== %s Request for word: %s ===", queryType, word)
	log.Printf("Request URL: %s", s.BaseURL+"/chat/completions")
	log.Printf("Request Payload: %s", string(jsonData))
	
	resp, err := http.Post(s.BaseURL+"/chat/completions", "application/json", bytes.NewBuffer(jsonData))
	if err != nil {
		log.Printf("=== %s ERROR for word: %s ===", queryType, word)
		log.Printf("HTTP Error: %v", err)
		return nil, fmt.Errorf("failed to send request to Ollama: %w", err)
	}
	defer resp.Body.Close()

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		log.Printf("Failed to read response: %v", err)
		return nil, fmt.Errorf("failed to read response: %w", err)
	}

	if resp.StatusCode != http.StatusOK {
		log.Printf("=== %s ERROR for word: %s ===", queryType, word)
		log.Printf("HTTP Status: %d", resp.StatusCode)
		log.Printf("Error Response: %s", string(body))
		return nil, fmt.Errorf("Ollama returned status %d: %s", resp.StatusCode, string(body))
	}

	log.Printf("=== %s Response for word: %s ===", queryType, word)
	log.Printf("HTTP Status: %d", resp.StatusCode)
	log.Printf("Raw Response: %s", string(body))

	var chatResp ChatResponse
	if err := json.Unmarshal(body, &chatResp); err != nil {
		log.Printf("=== %s ERROR for word: %s ===", queryType, word)
		log.Printf("JSON Unmarshal Error: %v", err)
		log.Printf("Response Body: %s", string(body))
		return nil, fmt.Errorf("failed to unmarshal Ollama response: %w", err)
	}

	if len(chatResp.Choices) == 0 {
		log.Printf("=== %s ERROR for word: %s ===", queryType, word)
		log.Printf("No choices in response")
		log.Printf("Response: %+v", chatResp)
		return nil, fmt.Errorf("no choices in Ollama response")
	}

	content := chatResp.Choices[0].Message.Content
	content = strings.TrimSpace(content)
	
	log.Printf("=== %s Content Processing for word: %s ===", queryType, word)
	log.Printf("Content before cleaning: %s", content)
	
	// Clean JSON content
	if strings.HasPrefix(content, "```json") {
		content = strings.TrimPrefix(content, "```json")
		content = strings.TrimSuffix(content, "```")
		content = strings.TrimSpace(content)
	} else if strings.HasPrefix(content, "```") {
		content = strings.TrimPrefix(content, "```")
		content = strings.TrimSuffix(content, "```")
		content = strings.TrimSpace(content)
	}

	log.Printf("Content after cleaning: %s", content)

	// Check for truncation
	if !strings.HasSuffix(strings.TrimSpace(content), "}") {
		log.Printf("=== %s WARNING for word: %s ===", queryType, word)
		log.Printf("Response appears to be truncated (doesn't end with })")
		log.Printf("Truncated content: %s", content)
	}

	var definition WordDefinition
	if err := json.Unmarshal([]byte(content), &definition); err != nil {
		log.Printf("=== %s ERROR for word: %s ===", queryType, word)
		log.Printf("JSON Parse Error: %v", err)
		log.Printf("Content to parse: %s", content)
		
		if len(content) > 100 && strings.Contains(content, `"`) {
			return nil, fmt.Errorf("response appears truncated or malformed JSON: %w", err)
		}
		
		return nil, fmt.Errorf("failed to parse definition JSON: %w", err)
	}

	log.Printf("=== %s SUCCESS for word: %s ===", queryType, word)
	return &definition, nil
}

// Helper to check if definition is reasonably complete
func (s *LLMService) isDefinitionComplete(def *WordDefinition) bool {
	if def == nil {
		return false
	}
	// Consider complete if we have both language definitions
	return def.KoreanDef != "" && def.EnglishDef != ""
}