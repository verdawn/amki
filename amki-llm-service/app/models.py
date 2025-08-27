"""
Pydantic models for the LLM service API
"""

from pydantic import BaseModel, Field, validator
from typing import List, Optional, Dict, Any
from datetime import datetime
from enum import Enum

class LanguageMode(str, Enum):
    """Language mode for definition generation"""
    korean = "korean"
    english = "english"
    both = "both"

class WordDefinitionRequest(BaseModel):
    """Request model for word definition generation"""
    word: str = Field(
        ..., 
        min_length=1, 
        max_length=100,
        description="English word to generate definition for"
    )
    language_mode: LanguageMode = Field(
        default=LanguageMode.korean,
        description="Language mode for definition"
    )
    include_etymology: bool = Field(
        default=True,
        description="Include etymology information"
    )
    include_examples: bool = Field(
        default=True, 
        description="Include usage examples"
    )
    
    @validator('word')
    def validate_word(cls, v):
        """Validate word contains only valid characters"""
        import re
        if not re.match(r'^[a-zA-Z\s\-\']+$', v):
            raise ValueError('Word contains invalid characters')
        return v.strip().lower()

class DerivativeWord(BaseModel):
    """Model for derivative words"""
    word: str
    type: str  # noun, verb, adjective, adverb, etc.

class ExampleSentence(BaseModel):
    """Model for example sentences"""
    example: str
    translation: Optional[str] = None

class WordDefinitionResponse(BaseModel):
    """Response model for generated word definition"""
    word: str
    korean_def: Optional[str] = None
    english_def: Optional[str] = None
    pronunciation: Optional[str] = None
    etymology: Optional[str] = None
    synonyms: List[str] = Field(default_factory=list)
    antonyms: List[str] = Field(default_factory=list)
    derivatives: List[DerivativeWord] = Field(default_factory=list)
    examples: List[ExampleSentence] = Field(default_factory=list)
    generated_at: datetime = Field(default_factory=datetime.utcnow)
    language_mode: LanguageMode
    model_used: str

class HealthResponse(BaseModel):
    """Health check response model"""
    status: str
    timestamp: datetime
    ollama_status: bool
    model: str
    version: str
    uptime_seconds: Optional[float] = None

class PIIDetectionResult(BaseModel):
    """PII detection result"""
    has_pii: bool
    detected_types: List[str] = Field(default_factory=list)
    confidence_score: float = Field(ge=0.0, le=1.0)

class RateLimitInfo(BaseModel):
    """Rate limit information"""
    requests_remaining: int
    reset_time: datetime
    window_seconds: int

class ErrorResponse(BaseModel):
    """Error response model"""
    error: str
    detail: Optional[str] = None
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    request_id: Optional[str] = None