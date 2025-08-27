"""
Ollama client for LLM communication
"""

import httpx
import json
import structlog
from typing import Dict, List, Optional, Any
from .models import WordDefinitionResponse, LanguageMode, DerivativeWord, ExampleSentence

logger = structlog.get_logger(__name__)

class OllamaClient:
    """Client for communicating with Ollama service"""
    
    def __init__(self, base_url: str, model: str):
        self.base_url = base_url.rstrip('/')
        self.model = model
        self.client = httpx.AsyncClient(timeout=30.0)
        
    async def close(self):
        """Close the HTTP client"""
        await self.client.aclose()
        
    async def health_check(self) -> bool:
        """Check if Ollama service is healthy"""
        try:
            response = await self.client.get(f"{self.base_url}/api/tags")
            return response.status_code == 200
        except Exception as e:
            logger.warning("Ollama health check failed", error=str(e))
            return False
    
    async def generate_definition(
        self, 
        word: str, 
        language_mode: LanguageMode,
        include_etymology: bool = True,
        include_examples: bool = True
    ) -> WordDefinitionResponse:
        """Generate comprehensive word definition"""
        
        try:
            # Try comprehensive query first
            definition = await self._comprehensive_query(
                word, language_mode, include_etymology, include_examples
            )
            
            if definition:
                return definition
                
            logger.warning("Comprehensive query failed, trying split approach", word=word)
            
            # Fallback to split queries
            definition = await self._split_query(
                word, language_mode, include_etymology, include_examples
            )
            
            if definition:
                return definition
                
            logger.warning("Split query failed, trying minimal approach", word=word)
            
            # Final fallback to minimal query
            return await self._minimal_query(word, language_mode)
            
        except Exception as e:
            logger.error("All LLM queries failed", word=word, error=str(e))
            raise Exception(f"Failed to generate definition: {str(e)}")
    
    async def _comprehensive_query(
        self, word: str, language_mode: LanguageMode, 
        include_etymology: bool, include_examples: bool
    ) -> Optional[WordDefinitionResponse]:
        """Single comprehensive query for all information"""
        
        prompt = self._build_comprehensive_prompt(word, language_mode, include_etymology, include_examples)
        
        try:
            response = await self._chat_completion(prompt)
            return self._parse_comprehensive_response(response, word, language_mode)
        except Exception as e:
            logger.warning("Comprehensive query failed", word=word, error=str(e))
            return None
    
    async def _split_query(
        self, word: str, language_mode: LanguageMode,
        include_etymology: bool, include_examples: bool
    ) -> Optional[WordDefinitionResponse]:
        """Split into Korean and English queries"""
        
        korean_info = None
        english_info = None
        
        try:
            # Korean information query
            if language_mode in [LanguageMode.korean, LanguageMode.both]:
                korean_prompt = self._build_korean_prompt(word, include_etymology)
                korean_response = await self._chat_completion(korean_prompt)
                korean_info = self._parse_korean_response(korean_response)
            
            # English information query
            if language_mode in [LanguageMode.english, LanguageMode.both]:
                english_prompt = self._build_english_prompt(word, include_examples)
                english_response = await self._chat_completion(english_prompt)
                english_info = self._parse_english_response(english_response)
            
            # Combine results
            return self._combine_responses(word, language_mode, korean_info, english_info)
            
        except Exception as e:
            logger.warning("Split query failed", word=word, error=str(e))
            return None
    
    async def _minimal_query(self, word: str, language_mode: LanguageMode) -> WordDefinitionResponse:
        """Minimal query for basic definition only"""
        
        if language_mode == LanguageMode.korean:
            prompt = f"영어 단어 '{word}'의 한국어 뜻을 간단히 설명해주세요."
        elif language_mode == LanguageMode.english:
            prompt = f"Define the English word '{word}' in simple terms."
        else:
            prompt = f"영어 단어 '{word}'의 한국어와 영어 정의를 각각 제공해주세요."
        
        try:
            response = await self._chat_completion(prompt)
            return self._parse_minimal_response(response, word, language_mode)
        except Exception as e:
            logger.error("Minimal query failed", word=word, error=str(e))
            # Return basic response
            return WordDefinitionResponse(
                word=word,
                korean_def="정의를 생성할 수 없습니다." if language_mode != LanguageMode.english else None,
                english_def="Unable to generate definition." if language_mode != LanguageMode.korean else None,
                language_mode=language_mode,
                model_used=self.model
            )
    
    async def _chat_completion(self, prompt: str) -> str:
        """Send chat completion request to Ollama"""
        
        payload = {
            "model": self.model,
            "messages": [
                {"role": "user", "content": prompt}
            ],
            "stream": False,
            "options": {
                "temperature": 0.3,
                "top_p": 0.9,
                "max_tokens": 1000
            }
        }
        
        response = await self.client.post(
            f"{self.base_url}/v1/chat/completions",
            json=payload,
            headers={"Content-Type": "application/json"}
        )
        
        if response.status_code != 200:
            raise Exception(f"Ollama API error: {response.status_code} - {response.text}")
        
        result = response.json()
        
        if not result.get("choices") or not result["choices"][0].get("message"):
            raise Exception("Invalid response format from Ollama")
        
        return result["choices"][0]["message"]["content"]
    
    def _build_comprehensive_prompt(
        self, word: str, language_mode: LanguageMode, 
        include_etymology: bool, include_examples: bool
    ) -> str:
        """Build comprehensive prompt for all information"""
        
        base_prompt = f"""
Please provide comprehensive information about the English word "{word}".

Return the information in JSON format with the following structure:
{{
  "korean_def": "Korean definition",
  "english_def": "English definition", 
  "pronunciation": "IPA pronunciation",
  "etymology": "Etymology information",
  "synonyms": ["synonym1", "synonym2"],
  "antonyms": ["antonym1", "antonym2"],
  "derivatives": [
    {{"word": "derivative1", "type": "noun"}},
    {{"word": "derivative2", "type": "verb"}}
  ],
  "examples": [
    {{"example": "Example sentence", "translation": "Korean translation"}}
  ]
}}

Requirements:
"""
        
        if language_mode == LanguageMode.korean:
            base_prompt += "\n- Provide Korean definition and Korean translations for examples"
        elif language_mode == LanguageMode.english:
            base_prompt += "\n- Provide English definition only, no Korean translations"
        else:
            base_prompt += "\n- Provide both Korean and English definitions"
        
        if include_etymology:
            base_prompt += "\n- Include detailed etymology"
        
        if include_examples:
            base_prompt += "\n- Include 2-3 usage examples"
        
        base_prompt += "\n\nRespond only with valid JSON, no additional text."
        
        return base_prompt
    
    def _build_korean_prompt(self, word: str, include_etymology: bool) -> str:
        """Build Korean-focused prompt"""
        prompt = f"""
영어 단어 "{word}"에 대한 한국어 정보를 JSON 형식으로 제공해주세요:

{{
  "korean_def": "한국어 정의",
  "pronunciation": "발음 (IPA)",
  "etymology": "어원"
}}
"""
        if include_etymology:
            prompt += "\n어원 정보를 상세히 포함해주세요."
        
        prompt += "\n\n유효한 JSON만 응답하세요."
        return prompt
    
    def _build_english_prompt(self, word: str, include_examples: bool) -> str:
        """Build English-focused prompt"""
        prompt = f"""
Provide English information about the word "{word}" in JSON format:

{{
  "english_def": "English definition",
  "synonyms": ["synonym1", "synonym2"],
  "antonyms": ["antonym1", "antonym2"],
  "derivatives": [
    {{"word": "derivative1", "type": "part_of_speech"}}
  ],
  "examples": [
    {{"example": "Example sentence"}}
  ]
}}
"""
        if include_examples:
            prompt += "\nInclude 2-3 usage examples."
        
        prompt += "\n\nRespond only with valid JSON."
        return prompt
    
    def _parse_comprehensive_response(
        self, response: str, word: str, language_mode: LanguageMode
    ) -> Optional[WordDefinitionResponse]:
        """Parse comprehensive JSON response"""
        try:
            # Extract JSON from response
            json_str = self._extract_json(response)
            data = json.loads(json_str)
            
            # Parse derivatives
            derivatives = []
            for d in data.get("derivatives", []):
                if isinstance(d, dict) and "word" in d:
                    derivatives.append(DerivativeWord(
                        word=d["word"],
                        type=d.get("type", "unknown")
                    ))
            
            # Parse examples
            examples = []
            for e in data.get("examples", []):
                if isinstance(e, dict) and "example" in e:
                    examples.append(ExampleSentence(
                        example=e["example"],
                        translation=e.get("translation")
                    ))
            
            return WordDefinitionResponse(
                word=word,
                korean_def=data.get("korean_def"),
                english_def=data.get("english_def"),
                pronunciation=data.get("pronunciation"),
                etymology=data.get("etymology"),
                synonyms=data.get("synonyms", []),
                antonyms=data.get("antonyms", []),
                derivatives=derivatives,
                examples=examples,
                language_mode=language_mode,
                model_used=self.model
            )
            
        except Exception as e:
            logger.warning("Failed to parse comprehensive response", 
                          word=word, error=str(e))
            return None
    
    def _parse_korean_response(self, response: str) -> Optional[Dict[str, Any]]:
        """Parse Korean information response"""
        try:
            json_str = self._extract_json(response)
            return json.loads(json_str)
        except Exception as e:
            logger.warning("Failed to parse Korean response", error=str(e))
            return None
    
    def _parse_english_response(self, response: str) -> Optional[Dict[str, Any]]:
        """Parse English information response"""
        try:
            json_str = self._extract_json(response)
            return json.loads(json_str)
        except Exception as e:
            logger.warning("Failed to parse English response", error=str(e))
            return None
    
    def _parse_minimal_response(
        self, response: str, word: str, language_mode: LanguageMode
    ) -> WordDefinitionResponse:
        """Parse minimal response (plain text)"""
        
        korean_def = None
        english_def = None
        
        if language_mode == LanguageMode.korean:
            korean_def = response.strip()
        elif language_mode == LanguageMode.english:
            english_def = response.strip()
        else:
            # Try to split Korean and English parts
            lines = response.strip().split('\n')
            if len(lines) >= 2:
                korean_def = lines[0].strip()
                english_def = lines[1].strip()
            else:
                korean_def = response.strip()
        
        return WordDefinitionResponse(
            word=word,
            korean_def=korean_def,
            english_def=english_def,
            language_mode=language_mode,
            model_used=self.model
        )
    
    def _combine_responses(
        self, word: str, language_mode: LanguageMode,
        korean_info: Optional[Dict[str, Any]],
        english_info: Optional[Dict[str, Any]]
    ) -> WordDefinitionResponse:
        """Combine Korean and English response data"""
        
        derivatives = []
        examples = []
        
        if english_info:
            for d in english_info.get("derivatives", []):
                if isinstance(d, dict) and "word" in d:
                    derivatives.append(DerivativeWord(
                        word=d["word"],
                        type=d.get("type", "unknown")
                    ))
            
            for e in english_info.get("examples", []):
                if isinstance(e, dict) and "example" in e:
                    examples.append(ExampleSentence(
                        example=e["example"],
                        translation=e.get("translation")
                    ))
        
        return WordDefinitionResponse(
            word=word,
            korean_def=korean_info.get("korean_def") if korean_info else None,
            english_def=english_info.get("english_def") if english_info else None,
            pronunciation=korean_info.get("pronunciation") if korean_info else None,
            etymology=korean_info.get("etymology") if korean_info else None,
            synonyms=english_info.get("synonyms", []) if english_info else [],
            antonyms=english_info.get("antonyms", []) if english_info else [],
            derivatives=derivatives,
            examples=examples,
            language_mode=language_mode,
            model_used=self.model
        )
    
    def _extract_json(self, text: str) -> str:
        """Extract JSON from response text"""
        # Find JSON block
        start = text.find('{')
        end = text.rfind('}') + 1
        
        if start == -1 or end == 0:
            raise ValueError("No JSON found in response")
        
        return text[start:end]