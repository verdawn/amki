#!/usr/bin/env python3
"""
AMKI LLM-based Word Metadata Generator

This tool automatically generates comprehensive metadata for English words using LLM.
It can generate categories, difficulty levels, example sentences, and other metadata.

Usage:
    python3 llm_metadata_generator.py [options]
    
    Options:
        --word WORD         Generate metadata for a single word (for testing)
        --batch SIZE        Process in batches (default: 50)  
        --limit LIMIT       Limit number of words to process
        --dry-run           Show what would be done without making changes
        --force             Force regeneration of existing metadata
        --llm-url URL       LLM API endpoint (default: http://localhost:11434/v1/chat/completions)
        --model MODEL       LLM model name (default: gpt-oss:20b)
        
Examples:
    python3 llm_metadata_generator.py --word "sophisticated"
    python3 llm_metadata_generator.py --batch 25 --limit 100
    python3 llm_metadata_generator.py --dry-run
"""

import sys
import os
import sqlite3
import json
import argparse
import logging
import requests
import time
from typing import List, Dict, Optional, Tuple
from datetime import datetime

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler('llm_metadata_generator.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

class WordMetadata:
    """Represents word metadata"""
    
    def __init__(self):
        self.difficulty_level = None  # 1-10 scale
        self.frequency_rank = None    # Word frequency ranking
        self.category = ""            # academic, business, casual, etc.
        self.tags = []               # List of tags
        self.phonetic_ipa = ""       # IPA pronunciation
        self.example_sentences = []   # List of example sentences
        self.notes = ""              # Additional notes
        self.word_length = None      # Character count
        self.syllable_count = None   # Number of syllables
        self.is_compound = False     # Is it a compound word
        self.root_word = ""          # Root or base form
        self.language_origin = ""    # Etymology/origin language
    
    def to_dict(self) -> Dict:
        return {
            'difficulty_level': self.difficulty_level,
            'frequency_rank': self.frequency_rank,
            'category': self.category,
            'tags': json.dumps(self.tags),
            'phonetic_ipa': self.phonetic_ipa,
            'example_sentences': json.dumps(self.example_sentences),
            'notes': self.notes,
            'word_length': self.word_length,
            'syllable_count': self.syllable_count,
            'is_compound': self.is_compound,
            'root_word': self.root_word,
            'language_origin': self.language_origin,
        }

class LLMMetadataGenerator:
    """LLM-based metadata generator for English words"""
    
    # Category mapping
    CATEGORIES = [
        'academic', 'business', 'casual', 'technical', 'medical', 
        'legal', 'scientific', 'literary', 'colloquial'
    ]
    
    def __init__(self, db_path: str = None, llm_url: str = None, model: str = None):
        """Initialize the metadata generator"""
        self.db_path = db_path or self._find_database()
        if not os.path.exists(self.db_path):
            raise FileNotFoundError(f"Database not found: {self.db_path}")
        
        self.llm_url = llm_url or "http://localhost:11434/v1/chat/completions"
        self.model = model or "gpt-oss:20b"
        
        logger.info(f"Using database: {self.db_path}")
        logger.info(f"Using LLM: {self.llm_url} (model: {self.model})")
        
        # Test LLM connection
        self._test_llm_connection()
    
    def _find_database(self) -> str:
        """Find the AMKI database file"""
        possible_paths = [
            "../backend/amki.db",
            "../amki.db", 
            "./amki.db",
            "../backend/database.db"
        ]
        
        for path in possible_paths:
            if os.path.exists(path):
                return path
        
        raise FileNotFoundError("Could not find AMKI database file")
    
    def _test_llm_connection(self):
        """Test connection to LLM API"""
        try:
            response = requests.post(
                self.llm_url,
                json={
                    "model": self.model,
                    "messages": [
                        {"role": "user", "content": "Hello, can you respond with just 'OK'?"}
                    ],
                    "max_tokens": 10,
                    "temperature": 0
                },
                timeout=30
            )
            
            if response.status_code == 200:
                logger.info("LLM connection successful")
            else:
                raise Exception(f"LLM returned status {response.status_code}")
                
        except Exception as e:
            logger.error(f"LLM connection failed: {e}")
            raise Exception(f"Cannot connect to LLM at {self.llm_url}: {e}")
    
    def generate_metadata(self, word: str, word_type: str = None, existing_data: Dict = None) -> WordMetadata:
        """
        Generate comprehensive metadata for a word using LLM
        
        Args:
            word: The word to analyze
            word_type: Primary part of speech (optional)
            existing_data: Existing word data (definitions, etc.)
            
        Returns:
            WordMetadata object
        """
        if not word or not word.strip():
            raise ValueError("Word cannot be empty")
        
        word = word.strip()
        
        # Prepare the prompt
        prompt = self._build_metadata_prompt(word, word_type, existing_data)
        
        try:
            # Call LLM
            response = requests.post(
                self.llm_url,
                json={
                    "model": self.model,
                    "messages": [
                        {"role": "system", "content": "You are an expert linguist and English language educator. Provide accurate, educational metadata for English words in the exact JSON format requested."},
                        {"role": "user", "content": prompt}
                    ],
                    "max_tokens": 1000,
                    "temperature": 0.3
                },
                timeout=60
            )
            
            if response.status_code != 200:
                raise Exception(f"LLM API error: {response.status_code} - {response.text}")
            
            # Parse response
            result = response.json()
            content = result.get('choices', [{}])[0].get('message', {}).get('content', '')
            
            return self._parse_llm_response(word, content)
            
        except Exception as e:
            logger.error(f"Error generating metadata for '{word}': {e}")
            # Return basic metadata as fallback
            return self._generate_basic_metadata(word)
    
    def _build_metadata_prompt(self, word: str, word_type: str = None, existing_data: Dict = None) -> str:
        """Build the LLM prompt for metadata generation"""
        
        context = f"Word: '{word}'"
        if word_type:
            context += f"\nPrimary part of speech: {word_type}"
        
        if existing_data:
            if existing_data.get('korean_def'):
                context += f"\nKorean definition: {existing_data['korean_def']}"
            if existing_data.get('english_def'):
                context += f"\nEnglish definition: {existing_data['english_def']}"
        
        categories_str = ", ".join(self.CATEGORIES)
        
        prompt = f"""Analyze the English word and provide comprehensive metadata in JSON format.

{context}

Please provide the following information in valid JSON format:

{{
  "difficulty_level": [1-10 integer, where 1=very easy, 10=very advanced],
  "category": "[one of: {categories_str}]",
  "tags": ["tag1", "tag2", "tag3"],
  "phonetic_ipa": "/ɪˈɡzɑːmp(ə)l/",
  "example_sentences": ["sentence1", "sentence2", "sentence3"],
  "syllable_count": [number of syllables],
  "is_compound": [true/false],
  "root_word": "base form if different",
  "language_origin": "origin language (e.g., Latin, Greek, Germanic, etc.)",
  "notes": "brief educational note about usage or meaning"
}}

Guidelines:
- Difficulty: Consider vocabulary level, usage frequency, and complexity
- Category: Choose the most appropriate primary context
- Tags: 3-5 relevant descriptive tags (e.g., "emotion", "formal", "technical")
- IPA: Standard International Phonetic Alphabet notation
- Examples: 3 clear, educational sentences showing different uses
- Syllables: Count carefully (e.g., "ex-am-ple" = 3)
- Compound: True if made of two+ words (e.g., "homework", "worldwide")
- Root: Base form or different form if applicable
- Origin: Primary etymology source
- Notes: Brief tip about usage, formality, or meaning nuances

Respond with ONLY the JSON object, no additional text."""

        return prompt
    
    def _parse_llm_response(self, word: str, content: str) -> WordMetadata:
        """Parse LLM response and create WordMetadata object"""
        metadata = WordMetadata()
        
        try:
            # Extract JSON from response
            content = content.strip()
            if content.startswith('```json'):
                content = content[7:]
            if content.endswith('```'):
                content = content[:-3]
            content = content.strip()
            
            data = json.loads(content)
            
            # Map data to metadata object
            metadata.difficulty_level = data.get('difficulty_level')
            metadata.category = data.get('category', '')
            metadata.tags = data.get('tags', [])
            metadata.phonetic_ipa = data.get('phonetic_ipa', '')
            metadata.example_sentences = data.get('example_sentences', [])
            metadata.syllable_count = data.get('syllable_count')
            metadata.is_compound = data.get('is_compound', False)
            metadata.root_word = data.get('root_word', '')
            metadata.language_origin = data.get('language_origin', '')
            metadata.notes = data.get('notes', '')
            
            # Calculate word length
            metadata.word_length = len(word)
            
            # Validate difficulty level
            if metadata.difficulty_level and (metadata.difficulty_level < 1 or metadata.difficulty_level > 10):
                metadata.difficulty_level = 5  # Default to medium
            
            # Validate category
            if metadata.category not in self.CATEGORIES:
                metadata.category = 'casual'  # Default category
            
            logger.debug(f"Successfully parsed metadata for '{word}'")
            return metadata
            
        except Exception as e:
            logger.warning(f"Failed to parse LLM response for '{word}': {e}")
            return self._generate_basic_metadata(word)
    
    def _generate_basic_metadata(self, word: str) -> WordMetadata:
        """Generate basic fallback metadata"""
        metadata = WordMetadata()
        metadata.word_length = len(word)
        metadata.syllable_count = self._count_syllables(word)
        metadata.category = 'casual'
        metadata.difficulty_level = 5  # Medium difficulty as default
        metadata.is_compound = '-' in word or len(word.split()) > 1
        metadata.notes = "Metadata generated with basic fallback method"
        return metadata
    
    def _count_syllables(self, word: str) -> int:
        """Simple syllable counter"""
        word = word.lower()
        vowels = 'aeiouy'
        syllable_count = 0
        prev_was_vowel = False
        
        for char in word:
            is_vowel = char in vowels
            if is_vowel and not prev_was_vowel:
                syllable_count += 1
            prev_was_vowel = is_vowel
        
        # Handle silent 'e'
        if word.endswith('e') and syllable_count > 1:
            syllable_count -= 1
        
        return max(1, syllable_count)
    
    def get_words_without_metadata(self, limit: int = None) -> List[Tuple[int, str, Dict]]:
        """Get words that don't have metadata yet"""
        with sqlite3.connect(self.db_path) as db:
            cursor = db.cursor()
            
            query = """
                SELECT w.id, w.word, w.korean_def, w.english_def, w.status
                FROM words w 
                WHERE w.id NOT IN (SELECT DISTINCT word_id FROM word_metadata WHERE word_id IS NOT NULL)
                AND w.word IS NOT NULL 
                AND w.word != ''
                AND w.status = 'complete'
                ORDER BY w.id
            """
            
            if limit:
                query += f" LIMIT {limit}"
            
            cursor.execute(query)
            rows = cursor.fetchall()
            
            # Convert to list of tuples with word data
            result = []
            for row in rows:
                word_id, word, korean_def, english_def, status = row
                word_data = {
                    'korean_def': korean_def,
                    'english_def': english_def,
                    'status': status
                }
                result.append((word_id, word, word_data))
            
            return result
    
    def save_metadata(self, word_id: int, word: str, metadata: WordMetadata, dry_run: bool = False) -> bool:
        """Save metadata to database"""
        if dry_run:
            logger.info(f"DRY RUN - Would save metadata for '{word}' (ID: {word_id}):")
            logger.info(f"  Difficulty: {metadata.difficulty_level}/10")
            logger.info(f"  Category: {metadata.category}")
            logger.info(f"  Tags: {metadata.tags}")
            logger.info(f"  Syllables: {metadata.syllable_count}")
            logger.info(f"  Examples: {len(metadata.example_sentences)} sentences")
            return True
        
        try:
            with sqlite3.connect(self.db_path) as db:
                cursor = db.cursor()
                
                # Insert or update metadata
                cursor.execute("""
                    INSERT OR REPLACE INTO word_metadata (
                        word_id, difficulty_level, frequency_rank, category, tags,
                        phonetic_ipa, audio_url, example_sentences, notes, source,
                        word_length, syllable_count, is_compound, root_word,
                        language_origin, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, (
                    word_id,
                    metadata.difficulty_level,
                    metadata.frequency_rank,
                    metadata.category,
                    json.dumps(metadata.tags),
                    metadata.phonetic_ipa,
                    "",  # audio_url
                    json.dumps(metadata.example_sentences),
                    metadata.notes,
                    "llm_generated",
                    metadata.word_length,
                    metadata.syllable_count,
                    metadata.is_compound,
                    metadata.root_word,
                    metadata.language_origin,
                    datetime.now().isoformat(),
                    datetime.now().isoformat()
                ))
                
                db.commit()
                logger.info(f"Saved metadata for '{word}' (ID: {word_id})")
                return True
                
        except Exception as e:
            logger.error(f"Error saving metadata for '{word}': {e}")
            return False
    
    def process_batch(self, batch_size: int = 50, limit: int = None, dry_run: bool = False, force: bool = False) -> Dict:
        """Process words in batches"""
        
        if force:
            # Get all complete words if forcing regeneration
            with sqlite3.connect(self.db_path) as db:
                cursor = db.cursor()
                query = """
                    SELECT id, word, korean_def, english_def, status 
                    FROM words 
                    WHERE word IS NOT NULL AND word != '' AND status = 'complete'
                    ORDER BY id
                """
                if limit:
                    query += f" LIMIT {limit}"
                cursor.execute(query)
                rows = cursor.fetchall()
                
                all_words = []
                for row in rows:
                    word_id, word, korean_def, english_def, status = row
                    word_data = {
                        'korean_def': korean_def,
                        'english_def': english_def,
                        'status': status
                    }
                    all_words.append((word_id, word, word_data))
        else:
            all_words = self.get_words_without_metadata(limit)
        
        if not all_words:
            logger.info("No words to process")
            return {'processed': 0, 'successful': 0, 'failed': 0}
        
        logger.info(f"Found {len(all_words)} words to process")
        
        stats = {'processed': 0, 'successful': 0, 'failed': 0}
        
        # Process in batches
        for i in range(0, len(all_words), batch_size):
            batch = all_words[i:i + batch_size]
            logger.info(f"Processing batch {i//batch_size + 1}/{(len(all_words)-1)//batch_size + 1} ({len(batch)} words)")
            
            for word_id, word, word_data in batch:
                try:
                    stats['processed'] += 1
                    
                    if force and not dry_run:
                        # Delete existing metadata if forcing
                        with sqlite3.connect(self.db_path) as db:
                            cursor = db.cursor()
                            cursor.execute("DELETE FROM word_metadata WHERE word_id = ?", (word_id,))
                            db.commit()
                    
                    # Generate metadata using LLM
                    metadata = self.generate_metadata(word, existing_data=word_data)
                    
                    if metadata:
                        success = self.save_metadata(word_id, word, metadata, dry_run)
                        if success:
                            stats['successful'] += 1
                        else:
                            stats['failed'] += 1
                    else:
                        logger.warning(f"No metadata generated for '{word}'")
                        stats['failed'] += 1
                    
                    # Progress logging
                    if stats['processed'] % 10 == 0:
                        logger.info(f"Progress: {stats['processed']}/{len(all_words)} words processed")
                    
                    # Add small delay to avoid overwhelming the LLM
                    time.sleep(0.5)
                
                except Exception as e:
                    logger.error(f"Error processing word '{word}' (ID: {word_id}): {e}")
                    stats['failed'] += 1
        
        return stats

def main():
    """Main entry point"""
    parser = argparse.ArgumentParser(
        description="AMKI LLM-based Word Metadata Generator",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__
    )
    
    parser.add_argument('--word', type=str, help='Generate metadata for a single word (for testing)')
    parser.add_argument('--batch', type=int, default=50, help='Batch size for processing (default: 50)')
    parser.add_argument('--limit', type=int, help='Limit number of words to process')
    parser.add_argument('--dry-run', action='store_true', help='Show what would be done without making changes')
    parser.add_argument('--force', action='store_true', help='Force regeneration of existing metadata')
    parser.add_argument('--db', type=str, help='Path to database file')
    parser.add_argument('--llm-url', type=str, default='http://localhost:11434/v1/chat/completions', help='LLM API endpoint')
    parser.add_argument('--model', type=str, default='gpt-oss:20b', help='LLM model name')
    
    args = parser.parse_args()
    
    try:
        # Initialize generator
        generator = LLMMetadataGenerator(
            db_path=args.db,
            llm_url=args.llm_url,
            model=args.model
        )
        
        if args.word:
            # Single word mode
            print(f"Generating metadata for word: '{args.word}'")
            metadata = generator.generate_metadata(args.word)
            
            if metadata:
                print("Generated metadata:")
                print(f"  Difficulty: {metadata.difficulty_level}/10")
                print(f"  Category: {metadata.category}")
                print(f"  Tags: {metadata.tags}")
                print(f"  IPA: {metadata.phonetic_ipa}")
                print(f"  Syllables: {metadata.syllable_count}")
                print(f"  Compound: {metadata.is_compound}")
                print(f"  Origin: {metadata.language_origin}")
                print(f"  Examples: {metadata.example_sentences}")
                print(f"  Notes: {metadata.notes}")
            else:
                print("No metadata generated")
        
        else:
            # Batch processing mode
            print("Starting batch metadata generation with LLM...")
            if args.dry_run:
                print("DRY RUN MODE - No changes will be made")
            
            stats = generator.process_batch(
                batch_size=args.batch,
                limit=args.limit,
                dry_run=args.dry_run,
                force=args.force
            )
            
            print("\nProcessing complete!")
            print(f"Words processed: {stats['processed']}")
            print(f"Successfully generated: {stats['successful']}")
            print(f"Failed: {stats['failed']}")
            
            if stats['processed'] > 0:
                success_rate = (stats['successful'] / stats['processed']) * 100
                print(f"Success rate: {success_rate:.1f}%")
    
    except Exception as e:
        logger.error(f"Fatal error: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()