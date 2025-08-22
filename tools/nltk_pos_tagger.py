#!/usr/bin/env python3
"""
AMKI NLTK-based Part-of-Speech Tagger

This tool automatically tags English words with their grammatical parts of speech
using NLTK library. It's lighter than spaCy and doesn't require large model downloads.

Usage:
    python3 nltk_pos_tagger.py [options]
    
    Options:
        --word WORD     Tag a single word (for testing)
        --batch SIZE    Process in batches (default: 100)  
        --limit LIMIT   Limit number of words to process
        --dry-run       Show what would be done without making changes
        --force         Force reprocessing of already tagged words
        
Examples:
    python3 nltk_pos_tagger.py --word "running"
    python3 nltk_pos_tagger.py --batch 50 --limit 1000
    python3 nltk_pos_tagger.py --dry-run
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
    import nltk
    from nltk import pos_tag, word_tokenize
    from nltk.corpus import wordnet as wn
except ImportError:
    print("Error: NLTK not installed. Run: pip install nltk")
    sys.exit(1)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler('nltk_pos_tagger.log'),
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

class NLTKPOSTagger:
    """NLTK-based POS tagger"""
    
    # NLTK POS tag mapping to our simplified system
    POS_MAPPING = {
        # Nouns
        'NN': 'noun',      # noun, singular
        'NNS': 'noun',     # noun plural
        'NNP': 'noun',     # proper noun, singular
        'NNPS': 'noun',    # proper noun, plural
        
        # Verbs
        'VB': 'verb',      # verb, base form
        'VBD': 'verb',     # verb, past tense
        'VBG': 'verb',     # verb, gerund/present participle
        'VBN': 'verb',     # verb, past participle
        'VBP': 'verb',     # verb, sing. present, non-3d
        'VBZ': 'verb',     # verb, 3rd person sing. present
        
        # Adjectives
        'JJ': 'adjective',  # adjective
        'JJR': 'adjective', # adjective, comparative
        'JJS': 'adjective', # adjective, superlative
        
        # Adverbs
        'RB': 'adverb',     # adverb
        'RBR': 'adverb',    # adverb, comparative
        'RBS': 'adverb',    # adverb, superlative
        'WRB': 'adverb',    # wh-adverb
        
        # Pronouns
        'PRP': 'pronoun',   # personal pronoun
        'PRP$': 'pronoun',  # possessive pronoun
        'WP': 'pronoun',    # wh-pronoun
        'WP$': 'pronoun',   # possessive wh-pronoun
        
        # Prepositions
        'IN': 'preposition', # preposition/subordinating conjunction
        'TO': 'preposition', # "to" as preposition or infinitive marker
        
        # Conjunctions
        'CC': 'conjunction', # coordinating conjunction
        
        # Determiners
        'DT': 'determiner',  # determiner
        'WDT': 'determiner', # wh-determiner
        'PDT': 'determiner', # predeterminer
        
        # Interjections
        'UH': 'interjection', # interjection
        
        # Numbers (treat as determiners)
        'CD': 'determiner',  # cardinal digit
    }
    
    def __init__(self, db_path: str = None):
        """Initialize the POS tagger"""
        self.db_path = db_path or self._find_database()
        if not os.path.exists(self.db_path):
            raise FileNotFoundError(f"Database not found: {self.db_path}")
        
        logger.info(f"Using database: {self.db_path}")
        
        # Download required NLTK data
        self._download_nltk_data()
    
    def _download_nltk_data(self):
        """Download required NLTK datasets"""
        try:
            # Check if punkt tokenizer is available
            nltk.data.find('tokenizers/punkt')
        except LookupError:
            logger.info("Downloading NLTK punkt tokenizer...")
            nltk.download('punkt', quiet=True)
        
        try:
            # Check if averaged_perceptron_tagger is available
            nltk.data.find('taggers/averaged_perceptron_tagger')
        except LookupError:
            logger.info("Downloading NLTK POS tagger...")
            nltk.download('averaged_perceptron_tagger', quiet=True)
        
        try:
            # Check if wordnet is available (for additional context)
            nltk.data.find('corpora/wordnet')
        except LookupError:
            logger.info("Downloading NLTK WordNet...")
            nltk.download('wordnet', quiet=True)
    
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
    
    def tag_word(self, word: str) -> List[POSResult]:
        """
        Tag a single word with part-of-speech information using NLTK
        
        Args:
            word: The word to tag
            
        Returns:
            List of POSResult objects
        """
        if not word or not word.strip():
            return []
        
        word = word.strip()
        results = []
        pos_counts = {}
        
        # Method 1: Tag word in different contexts
        contexts = [
            f"The {word} is here.",          # Noun context
            f"I {word} every day.",          # Verb context
            f"It is very {word}.",           # Adjective context
            f"She did it {word}.",           # Adverb context
            f"A {word} thing happened.",     # Adjective context
        ]
        
        for context in contexts:
            try:
                tokens = word_tokenize(context)
                pos_tags = pos_tag(tokens)
                
                # Find our word in the tagged tokens
                for token, tag in pos_tags:
                    if token.lower() == word.lower():
                        if tag in self.POS_MAPPING:
                            mapped_pos = self.POS_MAPPING[tag]
                            pos_counts[mapped_pos] = pos_counts.get(mapped_pos, 0) + 1
                        break
            except Exception as e:
                logger.warning(f"Error processing context for '{word}': {e}")
        
        # Method 2: Use WordNet for additional context (if available)
        try:
            synsets = wn.synsets(word)
            for synset in synsets[:3]:  # Only check first 3 synsets
                pos = synset.pos()
                if pos == 'n':
                    pos_counts['noun'] = pos_counts.get('noun', 0) + 1
                elif pos == 'v':
                    pos_counts['verb'] = pos_counts.get('verb', 0) + 1
                elif pos == 'a' or pos == 's':  # adjective or adjective satellite
                    pos_counts['adjective'] = pos_counts.get('adjective', 0) + 1
                elif pos == 'r':
                    pos_counts['adverb'] = pos_counts.get('adverb', 0) + 1
        except Exception as e:
            logger.debug(f"WordNet lookup failed for '{word}': {e}")
        
        # Method 3: Simple rule-based fallback
        if not pos_counts:
            rule_based_pos = self._rule_based_pos(word)
            if rule_based_pos:
                pos_counts[rule_based_pos] = 1
        
        # Convert counts to results
        if pos_counts:
            total_count = sum(pos_counts.values())
            sorted_pos = sorted(pos_counts.items(), key=lambda x: x[1], reverse=True)
            
            for i, (pos_type, count) in enumerate(sorted_pos):
                confidence = count / total_count
                is_primary = (i == 0)  # Most frequent is primary
                
                results.append(POSResult(
                    word_type=pos_type,
                    confidence=confidence,
                    is_primary=is_primary,
                    details={
                        'method': 'nltk_combined',
                        'count': count,
                        'total_contexts': total_count
                    }
                ))
        
        return results
    
    def _rule_based_pos(self, word: str) -> Optional[str]:
        """Simple rule-based POS detection as fallback"""
        word = word.lower()
        
        # Common verb endings
        if word.endswith(('ing', 'ed', 'en')):
            return 'verb'
        
        # Common noun endings  
        if word.endswith(('tion', 'sion', 'ment', 'ness', 'ity', 'er', 'or')):
            return 'noun'
        
        # Common adjective endings
        if word.endswith(('ful', 'less', 'able', 'ible', 'ous', 'ive')):
            return 'adjective'
        
        # Common adverb endings
        if word.endswith('ly'):
            return 'adverb'
        
        # Default to noun for unknown words
        return 'noun'
    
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
        description="AMKI NLTK-based Part-of-Speech Tagger",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__
    )
    
    parser.add_argument('--word', type=str, help='Tag a single word (for testing)')
    parser.add_argument('--batch', type=int, default=100, help='Batch size for processing (default: 100)')
    parser.add_argument('--limit', type=int, help='Limit number of words to process')
    parser.add_argument('--dry-run', action='store_true', help='Show what would be done without making changes')
    parser.add_argument('--force', action='store_true', help='Force reprocessing of already tagged words')
    parser.add_argument('--db', type=str, help='Path to database file')
    
    args = parser.parse_args()
    
    try:
        # Initialize tagger
        tagger = NLTKPOSTagger(db_path=args.db)
        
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
            print("Starting batch POS tagging with NLTK...")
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