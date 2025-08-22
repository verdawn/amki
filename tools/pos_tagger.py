#!/usr/bin/env python3
"""
AMKI Part-of-Speech Tagger

This tool automatically tags English words with their grammatical parts of speech
using spaCy NLP library. It processes words from the AMKI database and stores
the results in the word_types table.

Usage:
    python3 pos_tagger.py [options]
    
    Options:
        --word WORD     Tag a single word (for testing)
        --batch SIZE    Process in batches (default: 100)
        --limit LIMIT   Limit number of words to process
        --dry-run       Show what would be done without making changes
        --force         Force reprocessing of already tagged words
        
Examples:
    python3 pos_tagger.py --word "running"
    python3 pos_tagger.py --batch 50 --limit 1000
    python3 pos_tagger.py --dry-run
"""

import sys
import os
import sqlite3
import json
import argparse
import logging
from typing import List, Dict, Optional, Tuple
from datetime import datetime

try:
    import spacy
    from spacy.lang.en import English
except ImportError:
    print("Error: spaCy not installed. Run: pip install spacy")
    print("Also download the English model: python -m spacy download en_core_web_sm")
    sys.exit(1)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler('pos_tagger.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

class POSResult:
    """Represents a part-of-speech tagging result"""
    
    def __init__(self, word_type: str, confidence: float, is_primary: bool, details: Dict = None):
        self.word_type = word_type
        self.confidence = confidence
        self.is_primary = is_primary
        self.details = details or {}
    
    def to_dict(self) -> Dict:
        return {
            'type': self.word_type,
            'confidence': self.confidence,
            'is_primary': self.is_primary,
            'details': self.details
        }

class WordPOSTagger:
    """Main POS tagging class using spaCy"""
    
    # spaCy POS tag mapping to our simplified system
    POS_MAPPING = {
        'NOUN': 'noun',
        'PROPN': 'noun',        # Proper nouns are still nouns
        'VERB': 'verb',
        'AUX': 'verb',          # Auxiliary verbs are still verbs
        'ADJ': 'adjective',
        'ADV': 'adverb',
        'PRON': 'pronoun',
        'ADP': 'preposition',
        'CCONJ': 'conjunction',
        'SCONJ': 'conjunction', # Subordinating conjunctions
        'INTJ': 'interjection',
        'DET': 'determiner',
        'NUM': 'determiner',    # Numbers often function as determiners
        'PART': 'particle',     # Particles (to, not, etc.)
    }
    
    def __init__(self, db_path: str = None, model_name: str = "en_core_web_sm"):
        """Initialize the POS tagger with spaCy model and database"""
        try:
            self.nlp = spacy.load(model_name)
            logger.info(f"Loaded spaCy model: {model_name}")
        except OSError:
            logger.error(f"spaCy model '{model_name}' not found.")
            logger.error("Download it with: python -m spacy download en_core_web_sm")
            raise
        
        self.db_path = db_path or self._find_database()
        if not os.path.exists(self.db_path):
            raise FileNotFoundError(f"Database not found: {self.db_path}")
        
        logger.info(f"Using database: {self.db_path}")
    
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
    
    def tag_word(self, word: str, context: str = None) -> List[POSResult]:
        """
        Tag a single word with part-of-speech information
        
        Args:
            word: The word to tag
            context: Optional context sentence to improve accuracy
            
        Returns:
            List of POSResult objects
        """
        if not word or not word.strip():
            return []
        
        word = word.strip().lower()
        
        # Use context if provided, otherwise create simple sentences
        if context:
            doc = self.nlp(context)
            # Find the word in context
            word_tokens = [token for token in doc if token.text.lower() == word]
        else:
            # Create multiple contexts to get different POS possibilities
            contexts = [
                f"The {word} is important.",      # Noun context
                f"I {word} every day.",           # Verb context  
                f"It is very {word}.",            # Adjective context
                f"She did it {word}.",            # Adverb context
            ]
            
            word_tokens = []
            for ctx in contexts:
                doc = self.nlp(ctx)
                word_tokens.extend([token for token in doc if token.text.lower() == word])
        
        # Collect POS results
        pos_counts = {}
        pos_details = {}
        
        for token in word_tokens:
            if token.pos_ in self.POS_MAPPING:
                mapped_pos = self.POS_MAPPING[token.pos_]
                pos_counts[mapped_pos] = pos_counts.get(mapped_pos, 0) + 1
                
                if mapped_pos not in pos_details:
                    pos_details[mapped_pos] = {
                        'spacy_pos': token.pos_,
                        'spacy_tag': token.tag_,
                        'lemma': token.lemma_,
                        'dependency': token.dep_
                    }
        
        # Convert counts to results
        results = []
        total_occurrences = sum(pos_counts.values())
        
        if total_occurrences == 0:
            # Fallback: analyze the word in isolation
            doc = self.nlp(word)
            if doc and len(doc) > 0:
                token = doc[0]
                if token.pos_ in self.POS_MAPPING:
                    mapped_pos = self.POS_MAPPING[token.pos_]
                    results.append(POSResult(
                        word_type=mapped_pos,
                        confidence=0.6,  # Lower confidence for isolated analysis
                        is_primary=True,
                        details={
                            'spacy_pos': token.pos_,
                            'spacy_tag': token.tag_,
                            'lemma': token.lemma_,
                            'method': 'isolated'
                        }
                    ))
            return results
        
        # Sort by frequency and create results
        sorted_pos = sorted(pos_counts.items(), key=lambda x: x[1], reverse=True)
        
        for i, (pos_type, count) in enumerate(sorted_pos):
            confidence = count / total_occurrences
            is_primary = (i == 0)  # Most frequent is primary
            
            results.append(POSResult(
                word_type=pos_type,
                confidence=confidence,
                is_primary=is_primary,
                details=pos_details.get(pos_type, {})
            ))
        
        return results
    
    def get_untagged_words(self, limit: int = None) -> List[Tuple[int, str]]:
        """Get words that haven't been tagged yet"""
        with sqlite3.connect(self.db_path) as db:
            cursor = db.cursor()
            
            query = """
                SELECT w.id, w.word 
                FROM words w 
                WHERE w.id NOT IN (SELECT DISTINCT word_id FROM word_types WHERE word_id IS NOT NULL)
                AND w.word IS NOT NULL 
                AND w.word != ''
                ORDER BY w.id
            """
            
            if limit:
                query += f" LIMIT {limit}"
            
            cursor.execute(query)
            return cursor.fetchall()
    
    def save_pos_results(self, word_id: int, word: str, results: List[POSResult], dry_run: bool = False) -> bool:
        """Save POS tagging results to database"""
        if not results:
            logger.warning(f"No POS results for word '{word}' (ID: {word_id})")
            return False
        
        if dry_run:
            logger.info(f"DRY RUN - Would save {len(results)} POS tags for '{word}':")
            for result in results:
                logger.info(f"  - {result.word_type} (confidence: {result.confidence:.2f}, primary: {result.is_primary})")
            return True
        
        try:
            with sqlite3.connect(self.db_path) as db:
                cursor = db.cursor()
                
                for result in results:
                    cursor.execute("""
                        INSERT INTO word_types (word_id, type, is_primary, created_at)
                        VALUES (?, ?, ?, ?)
                    """, (
                        word_id,
                        result.word_type,
                        result.is_primary,
                        datetime.now().isoformat()
                    ))
                
                db.commit()
                logger.info(f"Saved {len(results)} POS tags for '{word}' (ID: {word_id})")
                return True
                
        except Exception as e:
            logger.error(f"Error saving POS results for '{word}': {e}")
            return False
    
    def process_batch(self, batch_size: int = 100, limit: int = None, dry_run: bool = False, force: bool = False) -> Dict:
        """Process words in batches"""
        
        if force:
            # Get all words if forcing reprocessing
            with sqlite3.connect(self.db_path) as db:
                cursor = db.cursor()
                query = "SELECT id, word FROM words WHERE word IS NOT NULL AND word != '' ORDER BY id"
                if limit:
                    query += f" LIMIT {limit}"
                cursor.execute(query)
                all_words = cursor.fetchall()
        else:
            all_words = self.get_untagged_words(limit)
        
        if not all_words:
            logger.info("No words to process")
            return {'processed': 0, 'successful': 0, 'failed': 0}
        
        logger.info(f"Found {len(all_words)} words to process")
        
        stats = {'processed': 0, 'successful': 0, 'failed': 0}
        
        # Process in batches
        for i in range(0, len(all_words), batch_size):
            batch = all_words[i:i + batch_size]
            logger.info(f"Processing batch {i//batch_size + 1}/{(len(all_words)-1)//batch_size + 1} ({len(batch)} words)")
            
            for word_id, word in batch:
                try:
                    stats['processed'] += 1
                    
                    if force and not dry_run:
                        # Delete existing POS tags if forcing
                        with sqlite3.connect(self.db_path) as db:
                            cursor = db.cursor()
                            cursor.execute("DELETE FROM word_types WHERE word_id = ?", (word_id,))
                            db.commit()
                    
                    # Tag the word
                    results = self.tag_word(word)
                    
                    if results:
                        success = self.save_pos_results(word_id, word, results, dry_run)
                        if success:
                            stats['successful'] += 1
                        else:
                            stats['failed'] += 1
                    else:
                        logger.warning(f"No POS tags generated for '{word}'")
                        stats['failed'] += 1
                    
                    # Progress logging
                    if stats['processed'] % 50 == 0:
                        logger.info(f"Progress: {stats['processed']}/{len(all_words)} words processed")
                
                except Exception as e:
                    logger.error(f"Error processing word '{word}' (ID: {word_id}): {e}")
                    stats['failed'] += 1
        
        return stats

def main():
    """Main entry point"""
    parser = argparse.ArgumentParser(
        description="AMKI Part-of-Speech Tagger",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__
    )
    
    parser.add_argument('--word', type=str, help='Tag a single word (for testing)')
    parser.add_argument('--batch', type=int, default=100, help='Batch size for processing (default: 100)')
    parser.add_argument('--limit', type=int, help='Limit number of words to process')
    parser.add_argument('--dry-run', action='store_true', help='Show what would be done without making changes')
    parser.add_argument('--force', action='store_true', help='Force reprocessing of already tagged words')
    parser.add_argument('--db', type=str, help='Path to database file')
    parser.add_argument('--model', type=str, default='en_core_web_sm', help='spaCy model to use')
    
    args = parser.parse_args()
    
    try:
        # Initialize tagger
        tagger = WordPOSTagger(db_path=args.db, model_name=args.model)
        
        if args.word:
            # Single word mode
            print(f"Tagging word: '{args.word}'")
            results = tagger.tag_word(args.word)
            
            if results:
                print("Results:")
                for result in results:
                    print(f"  - {result.word_type} (confidence: {result.confidence:.2f}, primary: {result.is_primary})")
                    if result.details:
                        print(f"    Details: {result.details}")
            else:
                print("No POS tags found")
        
        else:
            # Batch processing mode
            print("Starting batch POS tagging...")
            if args.dry_run:
                print("DRY RUN MODE - No changes will be made")
            
            stats = tagger.process_batch(
                batch_size=args.batch,
                limit=args.limit,
                dry_run=args.dry_run,
                force=args.force
            )
            
            print("\nProcessing complete!")
            print(f"Words processed: {stats['processed']}")
            print(f"Successfully tagged: {stats['successful']}")
            print(f"Failed: {stats['failed']}")
            
            if stats['processed'] > 0:
                success_rate = (stats['successful'] / stats['processed']) * 100
                print(f"Success rate: {success_rate:.1f}%")
    
    except Exception as e:
        logger.error(f"Fatal error: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()