#!/usr/bin/env python3
"""
AMKI Data Integrity Checker and Cleaner

This tool validates and cleans the AMKI database to ensure data quality and consistency.
It checks for various data integrity issues and provides options to fix them.

Usage:
    python3 data_integrity_checker.py [options]
    
    Options:
        --check-all         Run all integrity checks
        --check-words       Check word data integrity
        --check-metadata    Check metadata consistency
        --check-pos         Check part-of-speech data
        --check-relations   Check relational data integrity
        --fix               Apply automatic fixes for detected issues
        --dry-run           Show what would be fixed without making changes
        --report            Generate detailed report
        --export PATH       Export findings to file
        
Examples:
    python3 data_integrity_checker.py --check-all --report
    python3 data_integrity_checker.py --check-words --fix
    python3 data_integrity_checker.py --check-all --dry-run
"""

import sys
import os
import sqlite3
import json
import argparse
import logging
from typing import List, Dict, Any, Tuple, Optional
from datetime import datetime
from collections import defaultdict

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler('data_integrity_checker.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

class IntegrityIssue:
    """Represents a data integrity issue"""
    
    def __init__(self, category: str, severity: str, description: str, 
                 affected_records: List[int] = None, fix_suggestion: str = None):
        self.category = category
        self.severity = severity  # 'critical', 'warning', 'info'
        self.description = description
        self.affected_records = affected_records or []
        self.fix_suggestion = fix_suggestion
        self.created_at = datetime.now().isoformat()
    
    def to_dict(self) -> Dict:
        return {
            'category': self.category,
            'severity': self.severity,
            'description': self.description,
            'affected_records': self.affected_records,
            'fix_suggestion': self.fix_suggestion,
            'created_at': self.created_at
        }

class DataIntegrityChecker:
    """Comprehensive data integrity checker for AMKI database"""
    
    def __init__(self, db_path: str = None):
        """Initialize the integrity checker"""
        self.db_path = db_path or self._find_database()
        if not os.path.exists(self.db_path):
            raise FileNotFoundError(f"Database not found: {self.db_path}")
        
        self.issues = []
        self.stats = {
            'total_words': 0,
            'complete_words': 0,
            'incomplete_words': 0,
            'error_words': 0,
            'words_with_pos': 0,
            'words_with_metadata': 0,
            'orphaned_records': 0,
            'duplicate_words': 0
        }
        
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
    
    def check_all(self) -> List[IntegrityIssue]:
        """Run all integrity checks"""
        logger.info("Starting comprehensive data integrity check...")
        
        self.issues = []
        
        # Gather basic statistics
        self._gather_statistics()
        
        # Run all checks
        self._check_word_data()
        self._check_metadata_consistency()
        self._check_pos_data()
        self._check_relational_integrity()
        self._check_duplicates()
        self._check_orphaned_records()
        self._check_data_consistency()
        
        logger.info(f"Integrity check complete. Found {len(self.issues)} issues.")
        return self.issues
    
    def _gather_statistics(self):
        """Gather basic database statistics"""
        with sqlite3.connect(self.db_path) as db:
            cursor = db.cursor()
            
            # Word statistics
            cursor.execute("SELECT COUNT(*) FROM words")
            self.stats['total_words'] = cursor.fetchone()[0]
            
            cursor.execute("SELECT COUNT(*) FROM words WHERE status = 'complete'")
            self.stats['complete_words'] = cursor.fetchone()[0]
            
            cursor.execute("SELECT COUNT(*) FROM words WHERE status = 'incomplete'")
            self.stats['incomplete_words'] = cursor.fetchone()[0]
            
            cursor.execute("SELECT COUNT(*) FROM words WHERE status = 'error'")
            self.stats['error_words'] = cursor.fetchone()[0]
            
            # Related data statistics
            cursor.execute("SELECT COUNT(DISTINCT word_id) FROM word_types")
            self.stats['words_with_pos'] = cursor.fetchone()[0]
            
            cursor.execute("SELECT COUNT(DISTINCT word_id) FROM word_metadata")
            self.stats['words_with_metadata'] = cursor.fetchone()[0]
    
    def _check_word_data(self):
        """Check word table data integrity"""
        logger.info("Checking word data integrity...")
        
        with sqlite3.connect(self.db_path) as db:
            cursor = db.cursor()
            
            # Check for null or empty words
            cursor.execute("SELECT id FROM words WHERE word IS NULL OR word = ''")
            empty_words = [row[0] for row in cursor.fetchall()]
            if empty_words:
                self.issues.append(IntegrityIssue(
                    category="word_data",
                    severity="critical",
                    description=f"Found {len(empty_words)} words with null or empty word field",
                    affected_records=empty_words,
                    fix_suggestion="Delete these invalid word records"
                ))
            
            # Check for words without definitions
            cursor.execute("""
                SELECT id FROM words 
                WHERE (korean_def IS NULL OR korean_def = '') 
                AND (english_def IS NULL OR english_def = '')
                AND status = 'complete'
            """)
            no_definitions = [row[0] for row in cursor.fetchall()]
            if no_definitions:
                self.issues.append(IntegrityIssue(
                    category="word_data",
                    severity="warning",
                    description=f"Found {len(no_definitions)} complete words without any definitions",
                    affected_records=no_definitions,
                    fix_suggestion="Mark these words as incomplete or add definitions"
                ))
            
            # Check for extremely long words (likely data entry errors)
            cursor.execute("SELECT id, word FROM words WHERE LENGTH(word) > 50")
            long_words = cursor.fetchall()
            if long_words:
                long_word_ids = [row[0] for row in long_words]
                self.issues.append(IntegrityIssue(
                    category="word_data",
                    severity="warning",
                    description=f"Found {len(long_words)} words with suspicious length (>50 chars)",
                    affected_records=long_word_ids,
                    fix_suggestion="Review these words for data entry errors"
                ))
            
            # Check for words with special characters (using LIKE instead of REGEXP)
            cursor.execute("""
                SELECT id, word FROM words 
                WHERE word LIKE '%[%' OR word LIKE '%]%' OR word LIKE '%{%' OR word LIKE '%}%'
                OR word LIKE '%(%' OR word LIKE '%)%' OR word LIKE '%@%' OR word LIKE '%#%'
                OR word LIKE '%$%' OR word LIKE '%&%' OR word LIKE '%*%' OR word LIKE '%+%'
                OR word LIKE '%=%' OR word LIKE '%<%' OR word LIKE '%>%' OR word LIKE '%?%'
                OR word LIKE '%!%' OR word LIKE '%^%' OR word LIKE '%~%' OR word LIKE '%`%'
                OR word LIKE '%|%' OR word LIKE '%\\%' OR word LIKE '%/%' OR word LIKE '%:%'
                OR word LIKE '%;%' OR word LIKE '%,%' OR word LIKE '%.%'
            """)
            special_char_words = cursor.fetchall()
            if special_char_words:
                special_ids = [row[0] for row in special_char_words]
                self.issues.append(IntegrityIssue(
                    category="word_data",
                    severity="info",
                    description=f"Found {len(special_char_words)} words with special characters",
                    affected_records=special_ids,
                    fix_suggestion="Review for proper English words vs. technical terms"
                ))
    
    def _check_metadata_consistency(self):
        """Check metadata consistency"""
        logger.info("Checking metadata consistency...")
        
        with sqlite3.connect(self.db_path) as db:
            cursor = db.cursor()
            
            # Check for metadata with invalid categories
            valid_categories = ['academic', 'business', 'casual', 'technical', 'medical', 
                              'legal', 'scientific', 'literary', 'colloquial']
            
            cursor.execute("""
                SELECT word_id, category FROM word_metadata 
                WHERE category NOT IN ({})
            """.format(','.join('?' * len(valid_categories))), valid_categories)
            
            invalid_categories = cursor.fetchall()
            if invalid_categories:
                invalid_ids = [row[0] for row in invalid_categories]
                self.issues.append(IntegrityIssue(
                    category="metadata",
                    severity="warning",
                    description=f"Found {len(invalid_categories)} metadata records with invalid categories",
                    affected_records=invalid_ids,
                    fix_suggestion="Update categories to valid values"
                ))
            
            # Check for metadata with invalid difficulty levels
            cursor.execute("""
                SELECT word_id FROM word_metadata 
                WHERE difficulty_level < 1 OR difficulty_level > 10
            """)
            invalid_difficulty = [row[0] for row in cursor.fetchall()]
            if invalid_difficulty:
                self.issues.append(IntegrityIssue(
                    category="metadata",
                    severity="warning",
                    description=f"Found {len(invalid_difficulty)} metadata records with invalid difficulty levels",
                    affected_records=invalid_difficulty,
                    fix_suggestion="Set difficulty levels to 1-10 range"
                ))
            
            # Check for invalid JSON in tags and examples
            cursor.execute("SELECT word_id, tags, example_sentences FROM word_metadata")
            for word_id, tags, examples in cursor.fetchall():
                if tags:
                    try:
                        json.loads(tags)
                    except json.JSONDecodeError:
                        self.issues.append(IntegrityIssue(
                            category="metadata",
                            severity="warning",
                            description=f"Invalid JSON in tags for word_id {word_id}",
                            affected_records=[word_id],
                            fix_suggestion="Fix JSON formatting in tags field"
                        ))
                
                if examples:
                    try:
                        json.loads(examples)
                    except json.JSONDecodeError:
                        self.issues.append(IntegrityIssue(
                            category="metadata",
                            severity="warning",
                            description=f"Invalid JSON in example_sentences for word_id {word_id}",
                            affected_records=[word_id],
                            fix_suggestion="Fix JSON formatting in example_sentences field"
                        ))
    
    def _check_pos_data(self):
        """Check part-of-speech data integrity"""
        logger.info("Checking POS data integrity...")
        
        with sqlite3.connect(self.db_path) as db:
            cursor = db.cursor()
            
            # Check for invalid POS types
            valid_pos_types = ['noun', 'verb', 'adjective', 'adverb', 'pronoun', 
                             'preposition', 'conjunction', 'interjection', 'determiner']
            
            cursor.execute("""
                SELECT word_id, type FROM word_types 
                WHERE type NOT IN ({})
            """.format(','.join('?' * len(valid_pos_types))), valid_pos_types)
            
            invalid_pos = cursor.fetchall()
            if invalid_pos:
                invalid_pos_ids = [row[0] for row in invalid_pos]
                self.issues.append(IntegrityIssue(
                    category="pos_data",
                    severity="warning",
                    description=f"Found {len(invalid_pos)} POS records with invalid types",
                    affected_records=invalid_pos_ids,
                    fix_suggestion="Update to valid POS types"
                ))
            
            # Check for words without primary POS
            cursor.execute("""
                SELECT word_id FROM word_types 
                WHERE word_id NOT IN (
                    SELECT word_id FROM word_types WHERE is_primary = 1
                )
                GROUP BY word_id
            """)
            no_primary_pos = [row[0] for row in cursor.fetchall()]
            if no_primary_pos:
                self.issues.append(IntegrityIssue(
                    category="pos_data",
                    severity="warning",
                    description=f"Found {len(no_primary_pos)} words without primary POS designation",
                    affected_records=no_primary_pos,
                    fix_suggestion="Set one POS as primary for each word"
                ))
            
            # Check for words with multiple primary POS
            cursor.execute("""
                SELECT word_id, COUNT(*) FROM word_types 
                WHERE is_primary = 1 
                GROUP BY word_id 
                HAVING COUNT(*) > 1
            """)
            multiple_primary = [row[0] for row in cursor.fetchall()]
            if multiple_primary:
                self.issues.append(IntegrityIssue(
                    category="pos_data",
                    severity="warning",
                    description=f"Found {len(multiple_primary)} words with multiple primary POS",
                    affected_records=multiple_primary,
                    fix_suggestion="Ensure only one POS is marked as primary per word"
                ))
    
    def _check_relational_integrity(self):
        """Check foreign key relationships"""
        logger.info("Checking relational integrity...")
        
        with sqlite3.connect(self.db_path) as db:
            cursor = db.cursor()
            
            # Check orphaned word_types
            cursor.execute("""
                SELECT id FROM word_types 
                WHERE word_id NOT IN (SELECT id FROM words)
            """)
            orphaned_pos = [row[0] for row in cursor.fetchall()]
            if orphaned_pos:
                self.issues.append(IntegrityIssue(
                    category="relational",
                    severity="critical",
                    description=f"Found {len(orphaned_pos)} orphaned word_types records",
                    affected_records=orphaned_pos,
                    fix_suggestion="Delete orphaned word_types records"
                ))
            
            # Check orphaned word_metadata
            cursor.execute("""
                SELECT id FROM word_metadata 
                WHERE word_id NOT IN (SELECT id FROM words)
            """)
            orphaned_metadata = [row[0] for row in cursor.fetchall()]
            if orphaned_metadata:
                self.issues.append(IntegrityIssue(
                    category="relational",
                    severity="critical",
                    description=f"Found {len(orphaned_metadata)} orphaned word_metadata records",
                    affected_records=orphaned_metadata,
                    fix_suggestion="Delete orphaned word_metadata records"
                ))
            
            # Check orphaned synonyms, antonyms, derivatives
            for table in ['synonyms', 'antonyms', 'derivatives']:
                cursor.execute(f"""
                    SELECT id FROM {table} 
                    WHERE word_id NOT IN (SELECT id FROM words)
                """)
                orphaned = [row[0] for row in cursor.fetchall()]
                if orphaned:
                    self.issues.append(IntegrityIssue(
                        category="relational",
                        severity="warning",
                        description=f"Found {len(orphaned)} orphaned {table} records",
                        affected_records=orphaned,
                        fix_suggestion=f"Delete orphaned {table} records"
                    ))
    
    def _check_duplicates(self):
        """Check for duplicate records"""
        logger.info("Checking for duplicates...")
        
        with sqlite3.connect(self.db_path) as db:
            cursor = db.cursor()
            
            # Check for duplicate words
            cursor.execute("""
                SELECT word, COUNT(*) as count 
                FROM words 
                GROUP BY LOWER(word) 
                HAVING count > 1
            """)
            duplicates = cursor.fetchall()
            if duplicates:
                self.stats['duplicate_words'] = len(duplicates)
                for word, count in duplicates:
                    cursor.execute("SELECT id FROM words WHERE LOWER(word) = LOWER(?)", (word,))
                    duplicate_ids = [row[0] for row in cursor.fetchall()]
                    
                    self.issues.append(IntegrityIssue(
                        category="duplicates",
                        severity="warning",
                        description=f"Found {count} duplicate entries for word '{word}'",
                        affected_records=duplicate_ids,
                        fix_suggestion="Merge or remove duplicate word entries"
                    ))
    
    def _check_orphaned_records(self):
        """Check for orphaned records"""
        logger.info("Checking for orphaned records...")
        
        # This is covered in _check_relational_integrity but we count them here
        orphaned_count = 0
        for issue in self.issues:
            if issue.category == "relational":
                orphaned_count += len(issue.affected_records)
        
        self.stats['orphaned_records'] = orphaned_count
    
    def _check_data_consistency(self):
        """Check for data consistency issues"""
        logger.info("Checking data consistency...")
        
        with sqlite3.connect(self.db_path) as db:
            cursor = db.cursor()
            
            # Check for words marked complete but missing essential data
            cursor.execute("""
                SELECT id FROM words 
                WHERE status = 'complete' 
                AND (
                    (korean_def IS NULL OR korean_def = '') 
                    AND (english_def IS NULL OR english_def = '')
                )
            """)
            incomplete_complete = [row[0] for row in cursor.fetchall()]
            if incomplete_complete:
                self.issues.append(IntegrityIssue(
                    category="consistency",
                    severity="warning",
                    description=f"Found {len(incomplete_complete)} words marked complete but missing definitions",
                    affected_records=incomplete_complete,
                    fix_suggestion="Update status to incomplete or add missing definitions"
                ))
            
            # Check for date inconsistencies
            cursor.execute("""
                SELECT id FROM words 
                WHERE updated_at < created_at
            """)
            date_inconsistent = [row[0] for row in cursor.fetchall()]
            if date_inconsistent:
                self.issues.append(IntegrityIssue(
                    category="consistency",
                    severity="info",
                    description=f"Found {len(date_inconsistent)} words with updated_at before created_at",
                    affected_records=date_inconsistent,
                    fix_suggestion="Fix timestamp inconsistencies"
                ))
    
    def fix_issues(self, dry_run: bool = False) -> Dict[str, int]:
        """Fix automatically resolvable issues"""
        logger.info(f"Starting issue fixes (dry_run: {dry_run})...")
        
        fixed_counts = defaultdict(int)
        
        with sqlite3.connect(self.db_path) as db:
            cursor = db.cursor()
            
            for issue in self.issues:
                if issue.severity == "critical":
                    fixed_counts[issue.category] += self._fix_critical_issue(cursor, issue, dry_run)
                elif issue.severity == "warning" and issue.category in ["relational", "duplicates"]:
                    fixed_counts[issue.category] += self._fix_warning_issue(cursor, issue, dry_run)
            
            if not dry_run:
                db.commit()
        
        return dict(fixed_counts)
    
    def _fix_critical_issue(self, cursor, issue: IntegrityIssue, dry_run: bool) -> int:
        """Fix critical issues"""
        fixed = 0
        
        if issue.category == "word_data" and "null or empty word field" in issue.description:
            # Delete words with null/empty word field
            for word_id in issue.affected_records:
                if dry_run:
                    logger.info(f"DRY RUN - Would delete word with ID {word_id}")
                else:
                    cursor.execute("DELETE FROM words WHERE id = ?", (word_id,))
                fixed += 1
        
        elif issue.category == "relational":
            # Delete orphaned records
            if "word_types" in issue.description:
                table = "word_types"
            elif "word_metadata" in issue.description:
                table = "word_metadata"
            else:
                return fixed
            
            for record_id in issue.affected_records:
                if dry_run:
                    logger.info(f"DRY RUN - Would delete orphaned {table} record {record_id}")
                else:
                    cursor.execute(f"DELETE FROM {table} WHERE id = ?", (record_id,))
                fixed += 1
        
        return fixed
    
    def _fix_warning_issue(self, cursor, issue: IntegrityIssue, dry_run: bool) -> int:
        """Fix warning-level issues"""
        fixed = 0
        
        if issue.category == "word_data" and "without any definitions" in issue.description:
            # Mark complete words without definitions as incomplete
            for word_id in issue.affected_records:
                if dry_run:
                    logger.info(f"DRY RUN - Would mark word {word_id} as incomplete")
                else:
                    cursor.execute("UPDATE words SET status = 'incomplete' WHERE id = ?", (word_id,))
                fixed += 1
        
        return fixed
    
    def generate_report(self) -> Dict[str, Any]:
        """Generate comprehensive integrity report"""
        report = {
            'timestamp': datetime.now().isoformat(),
            'database_path': self.db_path,
            'statistics': self.stats,
            'summary': {
                'total_issues': len(self.issues),
                'critical_issues': len([i for i in self.issues if i.severity == 'critical']),
                'warning_issues': len([i for i in self.issues if i.severity == 'warning']),
                'info_issues': len([i for i in self.issues if i.severity == 'info']),
            },
            'issues_by_category': {},
            'issues': [issue.to_dict() for issue in self.issues]
        }
        
        # Group issues by category
        for issue in self.issues:
            if issue.category not in report['issues_by_category']:
                report['issues_by_category'][issue.category] = []
            report['issues_by_category'][issue.category].append(issue.to_dict())
        
        return report
    
    def export_report(self, filepath: str) -> bool:
        """Export report to file"""
        try:
            report = self.generate_report()
            
            if filepath.endswith('.json'):
                with open(filepath, 'w', encoding='utf-8') as f:
                    json.dump(report, f, indent=2, ensure_ascii=False)
            else:
                # Export as readable text
                with open(filepath, 'w', encoding='utf-8') as f:
                    f.write("AMKI Data Integrity Report\n")
                    f.write("=" * 50 + "\n\n")
                    f.write(f"Generated: {report['timestamp']}\n")
                    f.write(f"Database: {report['database_path']}\n\n")
                    
                    # Statistics
                    f.write("Database Statistics:\n")
                    f.write("-" * 20 + "\n")
                    for key, value in report['statistics'].items():
                        f.write(f"{key.replace('_', ' ').title()}: {value}\n")
                    f.write("\n")
                    
                    # Summary
                    f.write("Issue Summary:\n")
                    f.write("-" * 15 + "\n")
                    for key, value in report['summary'].items():
                        f.write(f"{key.replace('_', ' ').title()}: {value}\n")
                    f.write("\n")
                    
                    # Issues by category
                    for category, issues in report['issues_by_category'].items():
                        f.write(f"\n{category.upper()} Issues:\n")
                        f.write("-" * (len(category) + 8) + "\n")
                        for issue in issues:
                            f.write(f"[{issue['severity'].upper()}] {issue['description']}\n")
                            if issue['affected_records']:
                                f.write(f"  Affected records: {len(issue['affected_records'])}\n")
                            if issue['fix_suggestion']:
                                f.write(f"  Fix: {issue['fix_suggestion']}\n")
                            f.write("\n")
            
            logger.info(f"Report exported to {filepath}")
            return True
            
        except Exception as e:
            logger.error(f"Failed to export report: {e}")
            return False

def main():
    """Main entry point"""
    parser = argparse.ArgumentParser(
        description="AMKI Data Integrity Checker and Cleaner",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__
    )
    
    parser.add_argument('--check-all', action='store_true', help='Run all integrity checks')
    parser.add_argument('--check-words', action='store_true', help='Check word data integrity')
    parser.add_argument('--check-metadata', action='store_true', help='Check metadata consistency')
    parser.add_argument('--check-pos', action='store_true', help='Check part-of-speech data')
    parser.add_argument('--check-relations', action='store_true', help='Check relational data integrity')
    parser.add_argument('--fix', action='store_true', help='Apply automatic fixes for detected issues')
    parser.add_argument('--dry-run', action='store_true', help='Show what would be fixed without making changes')
    parser.add_argument('--report', action='store_true', help='Generate detailed report')
    parser.add_argument('--export', type=str, help='Export findings to file')
    parser.add_argument('--db', type=str, help='Path to database file')
    
    args = parser.parse_args()
    
    # Default to check-all if no specific checks specified
    if not any([args.check_all, args.check_words, args.check_metadata, 
                args.check_pos, args.check_relations]):
        args.check_all = True
    
    try:
        # Initialize checker
        checker = DataIntegrityChecker(db_path=args.db)
        
        # Run checks
        if args.check_all:
            issues = checker.check_all()
        else:
            issues = []
            if args.check_words:
                checker._check_word_data()
            if args.check_metadata:
                checker._check_metadata_consistency()
            if args.check_pos:
                checker._check_pos_data()
            if args.check_relations:
                checker._check_relational_integrity()
            issues = checker.issues
        
        # Display results
        print(f"\nData Integrity Check Results:")
        print(f"Total Issues Found: {len(issues)}")
        
        critical_issues = [i for i in issues if i.severity == 'critical']
        warning_issues = [i for i in issues if i.severity == 'warning']
        info_issues = [i for i in issues if i.severity == 'info']
        
        print(f"Critical Issues: {len(critical_issues)}")
        print(f"Warning Issues: {len(warning_issues)}")
        print(f"Info Issues: {len(info_issues)}")
        
        # Show statistics
        print(f"\nDatabase Statistics:")
        for key, value in checker.stats.items():
            print(f"  {key.replace('_', ' ').title()}: {value}")
        
        # Apply fixes if requested
        if args.fix or args.dry_run:
            if args.dry_run:
                print("\nDRY RUN MODE - No changes will be made")
            
            fixed_counts = checker.fix_issues(dry_run=args.dry_run)
            
            if fixed_counts:
                print(f"\nFixed Issues:")
                for category, count in fixed_counts.items():
                    print(f"  {category}: {count} issues fixed")
            else:
                print("\nNo automatically fixable issues found")
        
        # Generate report if requested
        if args.report:
            report = checker.generate_report()
            print(f"\nDetailed Report:")
            print(json.dumps(report, indent=2, ensure_ascii=False))
        
        # Export if requested
        if args.export:
            success = checker.export_report(args.export)
            if success:
                print(f"\nReport exported to: {args.export}")
            else:
                print(f"\nFailed to export report to: {args.export}")
    
    except Exception as e:
        logger.error(f"Fatal error: {e}")
        sys.exit(1)

if __name__ == "__main__":
    main()