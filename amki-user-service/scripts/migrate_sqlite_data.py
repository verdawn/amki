#!/usr/bin/env python3
"""
SQLite to PostgreSQL Data Migration Script
Migrates words, decks, and user data from the pre-migration SQLite backup
to the new PostgreSQL microservices architecture.
"""

import sqlite3
import psycopg2
import json
import sys
from datetime import datetime
import uuid

# SQLite source database
SQLITE_DB = "backups/pre_migration_20250822_140214.db"

# PostgreSQL target database
POSTGRES_CONFIG = {
    'host': 'localhost',
    'port': 5433,
    'database': 'amki_main',
    'user': 'amki_user_service',
    'password': 'amki_user_service_2025'
}

# For now, use a fixed Keycloak user ID for kyusik.shin
# In a real scenario, this would be obtained from Keycloak admin API
KYUSIK_KEYCLOAK_ID = str(uuid.uuid4())  # Generate a UUID for migration
DEFAULT_ORG_ID = "default"

def connect_sqlite():
    """Connect to SQLite source database"""
    return sqlite3.connect(SQLITE_DB)

def connect_postgres():
    """Connect to PostgreSQL target database"""
    conn = psycopg2.connect(**POSTGRES_CONFIG)
    conn.autocommit = False
    return conn

def migrate_words(sqlite_conn, postgres_conn):
    """Migrate words from SQLite to PostgreSQL"""
    print("Migrating words...")
    
    sqlite_cursor = sqlite_conn.cursor()
    postgres_cursor = postgres_conn.cursor()
    
    # Get all words from SQLite
    sqlite_cursor.execute("""
        SELECT id, word, korean_def, english_def, pronunciation, etymology,
               created_at, updated_at, status, error_message
        FROM words
        ORDER BY id
    """)
    
    words = sqlite_cursor.fetchall()
    print(f"Found {len(words)} words to migrate")
    
    migrated_count = 0
    skipped_count = 0
    word_id_mapping = {}
    
    for row in words:
        old_id, word, korean_def, english_def, pronunciation, etymology, created_at, updated_at, status, error_message = row
        
        try:
            # Check if word already exists in PostgreSQL
            postgres_cursor.execute("SELECT id FROM words WHERE word = %s", (word,))
            existing = postgres_cursor.fetchone()
            
            if existing:
                word_id_mapping[old_id] = existing[0]
                skipped_count += 1
                continue
            
            # Insert word into PostgreSQL
            postgres_cursor.execute("""
                INSERT INTO words (word, korean_def, english_def, pronunciation, etymology, 
                                 created_at, updated_at, status, error_message)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING id
            """, (word, korean_def, english_def, pronunciation, etymology,
                  created_at, updated_at, status or 'pending', error_message))
            
            new_id = postgres_cursor.fetchone()[0]
            word_id_mapping[old_id] = new_id
            migrated_count += 1
            
            if migrated_count % 100 == 0:
                print(f"Migrated {migrated_count} words...")
                
        except Exception as e:
            print(f"Error migrating word '{word}': {e}")
            postgres_conn.rollback()
            return None
    
    print(f"Words migration completed: {migrated_count} migrated, {skipped_count} skipped")
    return word_id_mapping

def migrate_synonyms_antonyms_derivatives(sqlite_conn, postgres_conn, word_id_mapping):
    """Migrate related word data (synonyms, antonyms, derivatives)"""
    print("Migrating synonyms, antonyms, and derivatives...")
    
    sqlite_cursor = sqlite_conn.cursor()
    postgres_cursor = postgres_conn.cursor()
    
    # Migrate synonyms
    sqlite_cursor.execute("SELECT word_id, synonym FROM synonyms")
    synonyms = sqlite_cursor.fetchall()
    
    for word_id, synonym in synonyms:
        if word_id in word_id_mapping:
            new_word_id = word_id_mapping[word_id]
            try:
                postgres_cursor.execute(
                    "INSERT INTO synonyms (word_id, synonym) VALUES (%s, %s)",
                    (new_word_id, synonym)
                )
            except Exception as e:
                print(f"Error migrating synonym for word_id {new_word_id}: {e}")
    
    # Migrate antonyms
    sqlite_cursor.execute("SELECT word_id, antonym FROM antonyms")
    antonyms = sqlite_cursor.fetchall()
    
    for word_id, antonym in antonyms:
        if word_id in word_id_mapping:
            new_word_id = word_id_mapping[word_id]
            try:
                postgres_cursor.execute(
                    "INSERT INTO antonyms (word_id, antonym) VALUES (%s, %s)",
                    (new_word_id, antonym)
                )
            except Exception as e:
                print(f"Error migrating antonym for word_id {new_word_id}: {e}")
    
    # Migrate derivatives
    sqlite_cursor.execute("SELECT word_id, derivative, type FROM derivatives")
    derivatives = sqlite_cursor.fetchall()
    
    for word_id, derivative, derivative_type in derivatives:
        if word_id in word_id_mapping:
            new_word_id = word_id_mapping[word_id]
            try:
                postgres_cursor.execute(
                    "INSERT INTO derivatives (word_id, derivative, type) VALUES (%s, %s, %s)",
                    (new_word_id, derivative, derivative_type)
                )
            except Exception as e:
                print(f"Error migrating derivative for word_id {new_word_id}: {e}")

def migrate_decks(sqlite_conn, postgres_conn, word_id_mapping):
    """Migrate decks and deck_words"""
    print("Migrating decks...")
    
    sqlite_cursor = sqlite_conn.cursor()
    postgres_cursor = postgres_conn.cursor()
    
    # Get kyusik.shin's user ID from SQLite
    sqlite_cursor.execute("SELECT id FROM users WHERE username = 'kyusik.shin'")
    kyusik_user = sqlite_cursor.fetchone()
    
    if not kyusik_user:
        print("Error: kyusik.shin user not found in SQLite database")
        return
    
    kyusik_sqlite_id = kyusik_user[0]
    
    # Get decks for kyusik.shin
    sqlite_cursor.execute("""
        SELECT id, name, description, is_public, created_at, updated_at, hash
        FROM decks 
        WHERE user_id = ?
    """, (kyusik_sqlite_id,))
    
    decks = sqlite_cursor.fetchall()
    print(f"Found {len(decks)} decks for kyusik.shin")
    
    deck_id_mapping = {}
    
    for row in decks:
        old_deck_id, name, description, is_public, created_at, updated_at, deck_hash = row
        
        try:
            # Insert deck into PostgreSQL with kyusik.shin's Keycloak ID
            postgres_cursor.execute("""
                INSERT INTO decks (name, description, is_public, created_at, updated_at, 
                                 hash, org_id, keycloak_user_id)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING id
            """, (name, description, bool(is_public), created_at, updated_at,
                  deck_hash, DEFAULT_ORG_ID, KYUSIK_KEYCLOAK_ID))
            
            new_deck_id = postgres_cursor.fetchone()[0]
            deck_id_mapping[old_deck_id] = new_deck_id
            
            print(f"Migrated deck: {name} (ID: {old_deck_id} -> {new_deck_id})")
            
            # Migrate deck_words
            sqlite_cursor.execute("""
                SELECT word_id, deck_words.order, created_at
                FROM deck_words 
                WHERE deck_id = ?
            """, (old_deck_id,))
            
            deck_words = sqlite_cursor.fetchall()
            
            for word_id, order, dw_created_at in deck_words:
                if word_id in word_id_mapping:
                    new_word_id = word_id_mapping[word_id]
                    try:
                        postgres_cursor.execute("""
                            INSERT INTO deck_words (deck_id, word_id, "order", created_at)
                            VALUES (%s, %s, %s, %s)
                        """, (new_deck_id, new_word_id, order or 0, dw_created_at))
                    except Exception as e:
                        print(f"Error migrating deck_word: {e}")
            
            print(f"  -> Added {len(deck_words)} words to deck {name}")
            
        except Exception as e:
            print(f"Error migrating deck '{name}': {e}")
            postgres_conn.rollback()
            return None
    
    return deck_id_mapping

def main():
    print("Starting SQLite to PostgreSQL migration...")
    print(f"Source: {SQLITE_DB}")
    print(f"Target: {POSTGRES_CONFIG['host']}:{POSTGRES_CONFIG['port']}/{POSTGRES_CONFIG['database']}")
    print(f"Using Keycloak ID for kyusik.shin: {KYUSIK_KEYCLOAK_ID}")
    print()
    
    try:
        # Connect to databases
        sqlite_conn = connect_sqlite()
        postgres_conn = connect_postgres()
        
        # Migrate words first (required for foreign keys)
        word_id_mapping = migrate_words(sqlite_conn, postgres_conn)
        if word_id_mapping is None:
            print("Words migration failed, aborting")
            return 1
        
        # Migrate related word data
        migrate_synonyms_antonyms_derivatives(sqlite_conn, postgres_conn, word_id_mapping)
        
        # Migrate decks and deck_words
        deck_id_mapping = migrate_decks(sqlite_conn, postgres_conn, word_id_mapping)
        if deck_id_mapping is None:
            print("Decks migration failed, aborting")
            return 1
        
        # Commit transaction
        postgres_conn.commit()
        print("\nMigration completed successfully!")
        print(f"Migrated {len(word_id_mapping)} words and {len(deck_id_mapping)} decks")
        
        # Print summary
        print(f"\nSummary:")
        print(f"- Words: {len(word_id_mapping)}")
        print(f"- Decks: {len(deck_id_mapping)}")
        print(f"- Keycloak User ID: {KYUSIK_KEYCLOAK_ID}")
        print(f"- Organization ID: {DEFAULT_ORG_ID}")
        
        print(f"\nIMPORTANT: Update Keycloak user kyusik.shin to use ID: {KYUSIK_KEYCLOAK_ID}")
        
        return 0
        
    except Exception as e:
        print(f"Migration failed: {e}")
        if 'postgres_conn' in locals():
            postgres_conn.rollback()
        return 1
    
    finally:
        if 'sqlite_conn' in locals():
            sqlite_conn.close()
        if 'postgres_conn' in locals():
            postgres_conn.close()

if __name__ == "__main__":
    sys.exit(main())