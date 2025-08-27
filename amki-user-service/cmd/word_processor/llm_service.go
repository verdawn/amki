package main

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

func NewLLMService(baseURL, model string) *LLMService {
	return &LLMService{
		BaseURL: baseURL,
		Model:   model,
	}
}

func (s *LLMService) GenerateCompleteDefinition(word string) (*WordDefinition, error) {
	// Phase 1: Try single comprehensive query
	definition, err := s.tryComprehensiveQuery(word)
	if err == nil && s.isDefinitionComplete(definition) {
		log.Printf("Phase 1 success for word: %s", word)
		return definition, nil
	}
	log.Printf("Phase 1 failed for word: %s, error: %v", word, err)

	// Phase 2: Try two separate queries
	definition, err = s.tryTwoPartQuery(word)
	if err == nil && (definition.KoreanDef != "" || definition.EnglishDef != "") {
		log.Printf("Phase 2 success for word: %s", word)
		return definition, nil
	}
	log.Printf("Phase 2 failed for word: %s, error: %v", word, err)

	// Phase 3: Try three minimal queries
	definition, err = s.tryThreePartQuery(word)
	if err == nil && (definition.KoreanDef != "" || definition.EnglishDef != "") {
		log.Printf("Phase 3 success for word: %s", word)
		return definition, nil
	}
	log.Printf("Phase 3 failed for word: %s, error: %v", word, err)

	return nil, fmt.Errorf("all progressive query phases failed for word: %s", word)
}

func (s *LLMService) tryComprehensiveQuery(word string) (*WordDefinition, error) {
	prompt := fmt.Sprintf(`Word: "%s"

Provide a complete definition in this EXACT JSON format:
{
  "korean_def": "한국어 뜻",
  "english_def": "English definition",
  "pronunciation": "/phonetic/",
  "etymology": "word origin",
  "synonyms": ["word1", "word2"],
  "antonyms": ["word1", "word2"],
  "derivatives": [{"word": "derivative", "type": "noun/verb/adj"}]
}

Requirements:
- korean_def: Natural Korean translation
- english_def: Clear English definition
- pronunciation: IPA or simple phonetic
- etymology: Brief word origin
- synonyms/antonyms: 2-3 common words each
- derivatives: Related forms with part of speech

Return only valid JSON.`, word)

	return s.queryLLM(prompt, 4000)
}

func (s *LLMService) tryTwoPartQuery(word string) (*WordDefinition, error) {
	// Korean query
	koreanPrompt := fmt.Sprintf(`Word: "%s"

JSON format only:
{
  "korean_def": "한국어 자연스러운 뜻 설명",
  "pronunciation": "/발음기호/",
  "etymology": "어원 설명"
}`, word)

	koreanResult, err := s.queryLLM(koreanPrompt, 2000)
	if err != nil {
		log.Printf("Korean query failed for %s: %v", word, err)
	}

	// English query
	englishPrompt := fmt.Sprintf(`Word: "%s"

JSON format only:
{
  "english_def": "Clear English definition",
  "synonyms": ["synonym1", "synonym2"],
  "antonyms": ["antonym1", "antonym2"],
  "derivatives": [{"word": "derivative", "type": "part_of_speech"}]
}`, word)

	englishResult, err2 := s.queryLLM(englishPrompt, 2000)
	if err2 != nil {
		log.Printf("English query failed for %s: %v", word, err2)
	}

	// Merge results
	merged := &WordDefinition{}
	if koreanResult != nil {
		merged.KoreanDef = koreanResult.KoreanDef
		merged.Pronunciation = koreanResult.Pronunciation
		merged.Etymology = koreanResult.Etymology
	}
	if englishResult != nil {
		merged.EnglishDef = englishResult.EnglishDef
		merged.Synonyms = englishResult.Synonyms
		merged.Antonyms = englishResult.Antonyms
		merged.Derivatives = englishResult.Derivatives
	}

	if merged.KoreanDef == "" && merged.EnglishDef == "" {
		return nil, fmt.Errorf("both Korean and English queries failed")
	}

	return merged, nil
}

func (s *LLMService) tryThreePartQuery(word string) (*WordDefinition, error) {
	definition := &WordDefinition{}

	// Query 1: Basic definitions
	basicPrompt := fmt.Sprintf(`Word: "%s"
JSON: {"korean_def": "한국어 뜻", "english_def": "English definition"}`, word)

	basicResult, err := s.queryLLM(basicPrompt, 1000)
	if err == nil && basicResult != nil {
		definition.KoreanDef = basicResult.KoreanDef
		definition.EnglishDef = basicResult.EnglishDef
	}

	// Query 2: Pronunciation and etymology
	phoneticPrompt := fmt.Sprintf(`Word: "%s"
JSON: {"pronunciation": "/phonetic/", "etymology": "origin"}`, word)

	phoneticResult, err := s.queryLLM(phoneticPrompt, 1000)
	if err == nil && phoneticResult != nil {
		definition.Pronunciation = phoneticResult.Pronunciation
		definition.Etymology = phoneticResult.Etymology
	}

	// Query 3: Related words
	relatedPrompt := fmt.Sprintf(`Word: "%s"
JSON: {"synonyms": ["word1", "word2"], "antonyms": ["word1", "word2"], "derivatives": [{"word": "word", "type": "type"}]}`, word)

	relatedResult, err := s.queryLLM(relatedPrompt, 1000)
	if err == nil && relatedResult != nil {
		definition.Synonyms = relatedResult.Synonyms
		definition.Antonyms = relatedResult.Antonyms
		definition.Derivatives = relatedResult.Derivatives
	}

	if definition.KoreanDef == "" && definition.EnglishDef == "" {
		return nil, fmt.Errorf("basic definition query failed")
	}

	return definition, nil
}

func (s *LLMService) queryLLM(prompt string, maxTokens int) (*WordDefinition, error) {
	chatReq := ChatRequest{
		Model: s.Model,
		Messages: []ChatMessage{
			{
				Role:    "system",
				Content: "You are a dictionary assistant. Always respond with valid JSON only. No additional text or explanation.",
			},
			{
				Role:    "user",
				Content: prompt,
			},
		},
		MaxTokens:   maxTokens,
		Temperature: 0.1,
	}

	jsonData, err := json.Marshal(chatReq)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal request: %w", err)
	}

	resp, err := http.Post(s.BaseURL, "application/json", bytes.NewBuffer(jsonData))
	if err != nil {
		return nil, fmt.Errorf("HTTP request failed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		bodyBytes, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("HTTP error %d: %s", resp.StatusCode, string(bodyBytes))
	}

	body, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to read response: %w", err)
	}

	var chatResp ChatResponse
	if err := json.Unmarshal(body, &chatResp); err != nil {
		return nil, fmt.Errorf("failed to unmarshal response: %w", err)
	}

	if len(chatResp.Choices) == 0 {
		return nil, fmt.Errorf("no choices in response")
	}

	content := strings.TrimSpace(chatResp.Choices[0].Message.Content)
	if content == "" {
		return nil, fmt.Errorf("empty response content")
	}

	// Log the raw response for debugging
	log.Printf("LLM Response for word: %s\nContent: %s", prompt[:50], content)

	// Try to extract JSON from the response
	jsonContent := s.extractJSON(content)
	if jsonContent == "" {
		return nil, fmt.Errorf("no valid JSON found in response: %s", content)
	}

	var definition WordDefinition
	if err := json.Unmarshal([]byte(jsonContent), &definition); err != nil {
		return nil, fmt.Errorf("failed to unmarshal definition JSON: %w", err)
	}

	return &definition, nil
}

func (s *LLMService) extractJSON(content string) string {
	// Find JSON content between { and }
	start := strings.Index(content, "{")
	if start == -1 {
		return ""
	}

	braceCount := 0
	for i := start; i < len(content); i++ {
		switch content[i] {
		case '{':
			braceCount++
		case '}':
			braceCount--
			if braceCount == 0 {
				return content[start : i+1]
			}
		}
	}
	return ""
}

func (s *LLMService) isDefinitionComplete(def *WordDefinition) bool {
	return def != nil &&
		def.KoreanDef != "" &&
		def.EnglishDef != "" &&
		def.Pronunciation != ""
}

func (s *LLMService) isTruncated(content string) bool {
	content = strings.TrimSpace(content)
	if content == "" {
		return true
	}

	// Check if response ends abruptly (not with proper punctuation or closing brace)
	if !strings.HasSuffix(content, "}") &&
		!strings.HasSuffix(content, ".") &&
		!strings.HasSuffix(content, "\"") {
		return true
	}

	// Check for incomplete JSON structure
	openBraces := strings.Count(content, "{")
	closeBraces := strings.Count(content, "}")
	return openBraces != closeBraces
}