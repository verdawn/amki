#!/usr/bin/env python3
"""
Public Decks Migration Script
Migrates public decks (일상1000, 토플3000, IT3000) and assigns them to kyusik.shin
"""

import sqlite3
import psycopg2
import uuid
from datetime import datetime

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

# Use a fixed Keycloak user ID for kyusik.shin and system
KYUSIK_KEYCLOAK_ID = "af47935c-f8c1-4e54-94b5-1e9c8a7b3d2f"  
SYSTEM_USER_ID = "00000000-0000-0000-0000-000000000000"  # System/admin user for public decks
DEFAULT_ORG_ID = "default"

def connect_sqlite():
    """Connect to SQLite source database"""
    return sqlite3.connect(SQLITE_DB)

def connect_postgres():
    """Connect to PostgreSQL target database"""
    conn = psycopg2.connect(**POSTGRES_CONFIG)
    conn.autocommit = False
    return conn

def migrate_public_decks(sqlite_conn, postgres_conn):
    """Migrate public decks from SQLite and assign to kyusik.shin"""
    print("Migrating public decks...")
    
    sqlite_cursor = sqlite_conn.cursor()
    postgres_cursor = postgres_conn.cursor()
    
    # Get public decks (user_id = 0 means system/public decks)
    sqlite_cursor.execute("""
        SELECT id, name, description, is_public, created_at, updated_at, hash
        FROM decks 
        WHERE user_id = 0 AND is_public = 1
    """, )
    
    public_decks = sqlite_cursor.fetchall()
    print(f"Found {len(public_decks)} public decks:")
    
    for deck in public_decks:
        deck_id, name, description, is_public, created_at, updated_at, deck_hash = deck
        print(f"  - {name} (ID: {deck_id})")
    
    if not public_decks:
        print("No public decks found")
        return True
    
    # Create word_id mapping (SQLite ID -> PostgreSQL ID)
    print("Creating word ID mapping...")
    sqlite_cursor.execute("SELECT id, word FROM words ORDER BY id")
    sqlite_words = {word: sqlite_id for sqlite_id, word in sqlite_cursor.fetchall()}
    
    postgres_cursor.execute("SELECT id, word FROM words ORDER BY id")
    postgres_words = {word: postgres_id for postgres_id, word in postgres_cursor.fetchall()}
    
    word_id_mapping = {}
    for word, sqlite_id in sqlite_words.items():
        if word in postgres_words:
            word_id_mapping[sqlite_id] = postgres_words[word]
    
    print(f"Created mapping for {len(word_id_mapping)} words")
    
    migrated_decks = []
    
    for row in public_decks:
        old_deck_id, name, description, is_public, created_at, updated_at, deck_hash = row
        
        try:
            print(f"\nMigrating public deck: {name}")
            
            # Check if deck already exists
            postgres_cursor.execute("""
                SELECT id FROM decks 
                WHERE name = %s AND is_public = true
            """, (name,))
            
            existing_deck = postgres_cursor.fetchone()
            if existing_deck:
                print(f"  -> Deck '{name}' already exists with ID {existing_deck[0]}")
                new_deck_id = existing_deck[0]
            else:
                # Insert public deck into PostgreSQL with system user ID
                postgres_cursor.execute("""
                    INSERT INTO decks (name, description, is_public, created_at, updated_at, 
                                     hash, org_id, keycloak_user_id)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                    RETURNING id
                """, (name, description, True, created_at, updated_at,
                      deck_hash, DEFAULT_ORG_ID, SYSTEM_USER_ID))
                
                new_deck_id = postgres_cursor.fetchone()[0]
                print(f"  -> Created public deck with new ID: {new_deck_id}")
                
                # Get deck_words for this deck
                sqlite_cursor.execute("""
                    SELECT word_id, deck_words."order", created_at
                    FROM deck_words 
                    WHERE deck_id = ?
                    ORDER BY deck_words."order"
                """, (old_deck_id,))
                
                deck_words = sqlite_cursor.fetchall()
                print(f"  -> Found {len(deck_words)} words in deck")
                
                added_words = 0
                for word_id, order, dw_created_at in deck_words:
                    if word_id in word_id_mapping:
                        new_word_id = word_id_mapping[word_id]
                        try:
                            postgres_cursor.execute("""
                                INSERT INTO deck_words (deck_id, word_id, "order", created_at)
                                VALUES (%s, %s, %s, %s)
                            """, (new_deck_id, new_word_id, order or 0, dw_created_at))
                            added_words += 1
                        except psycopg2.IntegrityError as e:
                            if "duplicate key" in str(e):
                                # Word already in deck, skip
                                postgres_conn.rollback()
                                pass
                            else:
                                print(f"    -> Error adding word {new_word_id}: {e}")
                    else:
                        print(f"    -> Warning: Word ID {word_id} not found in mapping")
                
                print(f"  -> Added {added_words} words to deck")
            
            # Now assign this deck to kyusik.shin via user_decks table
            try:
                # Check if assignment already exists
                postgres_cursor.execute("""
                    SELECT id FROM user_decks 
                    WHERE keycloak_user_id = %s AND deck_id = %s
                """, (KYUSIK_KEYCLOAK_ID, new_deck_id))
                
                if postgres_cursor.fetchone():
                    print(f"  -> Deck already assigned to kyusik.shin")
                else:
                    postgres_cursor.execute("""
                        INSERT INTO user_decks (keycloak_user_id, deck_id, added_at, org_id)
                        VALUES (%s, %s, %s, %s)
                    """, (KYUSIK_KEYCLOAK_ID, new_deck_id, datetime.now(), DEFAULT_ORG_ID))
                    print(f"  -> Assigned deck to kyusik.shin")
                    
                migrated_decks.append((new_deck_id, name))
                
            except Exception as e:
                print(f"  -> Error assigning deck to kyusik.shin: {e}")
                
        except Exception as e:
            print(f"Error migrating deck '{name}': {e}")
            postgres_conn.rollback()
            return False
    
    print(f"\nPublic deck migration summary:")
    print(f"- Total decks processed: {len(public_decks)}")
    print(f"- Decks migrated/assigned: {len(migrated_decks)}")
    print(f"- Assigned to Keycloak User ID: {KYUSIK_KEYCLOAK_ID}")
    print(f"- Organization ID: {DEFAULT_ORG_ID}")
    
    for deck_id, deck_name in migrated_decks:
        print(f"  - {deck_name} (ID: {deck_id})")
    
    return True

def main():
    print("Starting public decks migration...")
    print(f"Source: {SQLITE_DB}")
    print(f"Target: {POSTGRES_CONFIG['host']}:{POSTGRES_CONFIG['port']}/{POSTGRES_CONFIG['database']}")
    print(f"Kyusik.shin Keycloak ID: {KYUSIK_KEYCLOAK_ID}")
    print(f"System User ID: {SYSTEM_USER_ID}")
    print()
    
    try:
        # Connect to databases
        sqlite_conn = connect_sqlite()
        postgres_conn = connect_postgres()
        
        # Migrate public decks and assign to kyusik.shin
        success = migrate_public_decks(sqlite_conn, postgres_conn)
        
        if success:
            # Commit transaction
            postgres_conn.commit()
            print("\n✅ Public deck migration completed successfully!")
            print(f"\nNEXT STEPS:")
            print(f"1. Update kyusik.shin's Keycloak user ID to: {KYUSIK_KEYCLOAK_ID}")
            print(f"2. Ensure kyusik.shin is in the 'default' organization")
            print(f"3. Test login and deck access")
            print(f"4. Kyusik.shin should now see: 일상1000, 토플3000, IT3000 decks")
        else:
            postgres_conn.rollback()
            print("\n❌ Public deck migration failed!")
            return 1
        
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
    import sys
    sys.exit(main())