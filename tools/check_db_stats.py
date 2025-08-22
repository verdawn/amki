#!/usr/bin/env python3
import sqlite3

db_path = "../backend/amki.db"

with sqlite3.connect(db_path) as db:
    cursor = db.cursor()
    
    # Total words
    cursor.execute("SELECT COUNT(*) FROM words WHERE word IS NOT NULL AND word != ''")
    total_words = cursor.fetchone()[0]
    
    # Words already tagged
    cursor.execute("SELECT COUNT(DISTINCT word_id) FROM word_types WHERE word_id IS NOT NULL")
    tagged_words = cursor.fetchone()[0]
    
    # Untagged words
    cursor.execute("""
        SELECT COUNT(*) FROM words 
        WHERE id NOT IN (SELECT DISTINCT word_id FROM word_types WHERE word_id IS NOT NULL)
        AND word IS NOT NULL AND word != ''
    """)
    untagged_words = cursor.fetchone()[0]
    
    print(f"Total words: {total_words}")
    print(f"Tagged words: {tagged_words}")
    print(f"Untagged words: {untagged_words}")
    print(f"Progress: {tagged_words}/{total_words} ({(tagged_words/total_words*100):.1f}%)")