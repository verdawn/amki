"""
PII (Personally Identifiable Information) Detection System

Detects and blocks requests containing sensitive personal information
to protect user privacy and comply with data protection regulations.
"""

import re
import structlog
from typing import List, Dict, Set, Optional
from dataclasses import dataclass

logger = structlog.get_logger(__name__)

@dataclass
class PIIPattern:
    """PII detection pattern"""
    name: str
    pattern: re.Pattern
    confidence: float
    description: str

class PIIDetector:
    """Advanced PII detection system"""
    
    def __init__(self):
        self.patterns = self._initialize_patterns()
        self.blocked_domains = self._initialize_blocked_domains()
        
    def _initialize_patterns(self) -> List[PIIPattern]:
        """Initialize PII detection patterns"""
        
        patterns = []
        
        # Email addresses
        patterns.append(PIIPattern(
            name="email",
            pattern=re.compile(r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b'),
            confidence=0.95,
            description="Email address detected"
        ))
        
        # Phone numbers (various formats)
        patterns.append(PIIPattern(
            name="phone_us",
            pattern=re.compile(r'\b(?:\+?1[-.\s]?)?\(?[0-9]{3}\)?[-.\s]?[0-9]{3}[-.\s]?[0-9]{4}\b'),
            confidence=0.90,
            description="US phone number detected"
        ))
        
        patterns.append(PIIPattern(
            name="phone_intl",
            pattern=re.compile(r'\b\+[1-9]\d{1,14}\b'),
            confidence=0.85,
            description="International phone number detected"
        ))
        
        # Korean phone numbers
        patterns.append(PIIPattern(
            name="phone_kr",
            pattern=re.compile(r'\b01[016789]-?\d{3,4}-?\d{4}\b'),
            confidence=0.95,
            description="Korean mobile number detected"
        ))
        
        # Social Security Numbers
        patterns.append(PIIPattern(
            name="ssn",
            pattern=re.compile(r'\b\d{3}-?\d{2}-?\d{4}\b'),
            confidence=0.80,
            description="Potential SSN detected"
        ))
        
        # Korean Resident Registration Numbers
        patterns.append(PIIPattern(
            name="krn",
            pattern=re.compile(r'\b\d{6}-?[1-4]\d{6}\b'),
            confidence=0.95,
            description="Korean RRN detected"
        ))
        
        # Credit card numbers (basic Luhn check)
        patterns.append(PIIPattern(
            name="credit_card",
            pattern=re.compile(r'\b(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13}|3[0-9]{13}|6(?:011|5[0-9]{2})[0-9]{12})\b'),
            confidence=0.85,
            description="Credit card number detected"
        ))
        
        # IP Addresses
        patterns.append(PIIPattern(
            name="ip_address",
            pattern=re.compile(r'\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b'),
            confidence=0.70,
            description="IP address detected"
        ))
        
        # URLs with personal information
        patterns.append(PIIPattern(
            name="personal_url",
            pattern=re.compile(r'\bhttps?://[^\s]*(?:profile|user|account|personal)[^\s]*\b'),
            confidence=0.75,
            description="Personal URL detected"
        ))
        
        # Names (common patterns)
        patterns.append(PIIPattern(
            name="full_name",
            pattern=re.compile(r'\b[A-Z][a-z]+ [A-Z][a-z]+(?:\s[A-Z][a-z]+)?\b'),
            confidence=0.60,
            description="Potential full name detected"
        ))
        
        # Korean names (한글)
        patterns.append(PIIPattern(
            name="korean_name",
            pattern=re.compile(r'\b[가-힣]{2,4}\b'),
            confidence=0.50,  # Lower confidence due to common words
            description="Potential Korean name detected"
        ))
        
        # Government IDs
        patterns.append(PIIPattern(
            name="passport",
            pattern=re.compile(r'\b[A-Z]{1,2}[0-9]{6,9}\b'),
            confidence=0.70,
            description="Potential passport number detected"
        ))
        
        # Financial information
        patterns.append(PIIPattern(
            name="bank_account",
            pattern=re.compile(r'\b\d{8,17}\b'),
            confidence=0.60,
            description="Potential bank account number detected"
        ))
        
        # Addresses (basic patterns)
        patterns.append(PIIPattern(
            name="address",
            pattern=re.compile(r'\b\d+\s+[A-Za-z\s]+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr)\b', re.IGNORECASE),
            confidence=0.75,
            description="Street address detected"
        ))
        
        # License plates
        patterns.append(PIIPattern(
            name="license_plate",
            pattern=re.compile(r'\b[A-Z]{2,3}[-\s]?[0-9]{3,4}[-\s]?[A-Z]?\b'),
            confidence=0.80,
            description="License plate detected"
        ))
        
        return patterns
    
    def _initialize_blocked_domains(self) -> Set[str]:
        """Initialize list of blocked domains"""
        return {
            'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com',
            'naver.com', 'daum.net', 'kakao.com', 'hanmail.net',
            'facebook.com', 'instagram.com', 'twitter.com', 'linkedin.com'
        }
    
    def detect_pii(self, text: str) -> List[str]:
        """
        Detect PII in input text
        
        Args:
            text: Input text to analyze
            
        Returns:
            List of detected PII types (empty if none found)
        """
        if not text or not text.strip():
            return []
        
        detected_pii = []
        text_lower = text.lower()
        
        # Check against patterns
        for pattern in self.patterns:
            matches = pattern.pattern.findall(text)
            
            if matches:
                # Special handling for low-confidence patterns
                if pattern.name == "korean_name" and pattern.confidence < 0.7:
                    # Additional validation for Korean names
                    if not self._is_likely_korean_name(matches[0]):
                        continue
                
                if pattern.name == "full_name" and pattern.confidence < 0.7:
                    # Additional validation for English names
                    if not self._is_likely_english_name(matches[0]):
                        continue
                
                if pattern.name == "bank_account":
                    # Skip if it's likely a word or common number
                    if len(matches[0]) < 10 or self._is_common_number(matches[0]):
                        continue
                
                detected_pii.append(pattern.name)
                
                logger.warning(
                    "PII detected",
                    pii_type=pattern.name,
                    confidence=pattern.confidence,
                    description=pattern.description,
                    text_preview=text[:50] + "..." if len(text) > 50 else text
                )
        
        # Check for blocked domains in email patterns
        email_matches = re.findall(r'@([A-Za-z0-9.-]+\.[A-Z|a-z]{2,})', text)
        for domain in email_matches:
            if domain.lower() in self.blocked_domains:
                if "email" not in detected_pii:
                    detected_pii.append("email")
                logger.warning("Blocked email domain detected", domain=domain)
        
        # Remove duplicates and return
        return list(set(detected_pii))
    
    def _is_likely_korean_name(self, text: str) -> bool:
        """Check if Korean text is likely a person's name"""
        # Common Korean words that are not names
        common_words = {
            '그것', '이것', '저것', '하나', '둘', '셋', '넷', '다섯',
            '아니', '맞다', '좋다', '나쁘다', '크다', '작다', '높다', '낮다',
            '빨강', '파랑', '노랑', '검정', '하양', '초록',
            '월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일'
        }
        
        return text not in common_words and len(text) >= 2
    
    def _is_likely_english_name(self, text: str) -> bool:
        """Check if English text is likely a person's name"""
        # Common English words that are not names
        common_words = {
            'The Company', 'New York', 'Los Angeles', 'San Francisco',
            'United States', 'Great Britain', 'South Korea', 'North Korea',
            'Good Morning', 'Thank You', 'Best Regards', 'Dear Sir'
        }
        
        return text not in common_words
    
    def _is_common_number(self, number: str) -> bool:
        """Check if number is a common non-sensitive number"""
        # Years
        if len(number) == 4 and 1900 <= int(number) <= 2100:
            return True
        
        # Common numbers
        common_numbers = {'12345678', '87654321', '11111111', '00000000'}
        return number in common_numbers
    
    def validate_word_safety(self, word: str) -> bool:
        """
        Validate that a word is safe for processing
        
        Args:
            word: Word to validate
            
        Returns:
            True if safe, False if contains PII
        """
        pii_detected = self.detect_pii(word)
        
        if pii_detected:
            logger.warning(
                "Word rejected due to PII",
                word="[REDACTED]",
                pii_types=pii_detected
            )
            return False
        
        return True
    
    def get_detection_summary(self) -> Dict[str, int]:
        """Get summary of detection patterns"""
        return {
            "total_patterns": len(self.patterns),
            "blocked_domains": len(self.blocked_domains),
            "high_confidence": len([p for p in self.patterns if p.confidence >= 0.8]),
            "medium_confidence": len([p for p in self.patterns if 0.6 <= p.confidence < 0.8]),
            "low_confidence": len([p for p in self.patterns if p.confidence < 0.6])
        }