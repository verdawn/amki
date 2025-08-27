#!/usr/bin/env python3
"""
SQLite to PostgreSQL Migration Script for AMKI
Migrates data from existing SQLite database to new PostgreSQL container
"""

import sqlite3
import psycopg2
import json
import sys
import os
from datetime import datetime

# Database configuration
SQLITE_DB_PATH = "/home/nem/project/amki/shared_amki.db"  # Main shared database
POSTGRES_CONFIG = {
    "host": "localhost",
    "port": 5433,
    "database": "amki_main",
    "user": "postgres",
    "password": "amki_postgres_dev_2025"
}

def log_message(message):
    """Log messages with timestamp"""
    print(f"[{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}] {message}")

def connect_sqlite():
    """Connect to SQLite database"""
    try:
        conn = sqlite3.connect(SQLITE_DB_PATH)
        conn.row_factory = sqlite3.Row  # Enable column access by name
        log_message(f"Connected to SQLite: {SQLITE_DB_PATH}")
        return conn
    except Exception as e:
        log_message(f"Error connecting to SQLite: {e}")
        return None

def connect_postgres():
    """Connect to PostgreSQL database"""
    try:
        conn = psycopg2.connect(**POSTGRES_CONFIG)
        log_message(f"Connected to PostgreSQL: {POSTGRES_CONFIG['host']}:{POSTGRES_CONFIG['port']}")
        return conn
    except Exception as e:
        log_message(f"Error connecting to PostgreSQL: {e}")
        return None

def create_tables(pg_conn):
    """Create tables in PostgreSQL"""
    cursor = pg_conn.cursor()
    
    # Create tables with org_id for multi-tenancy
    tables_sql = """
    -- Users table
    CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(255) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        is_admin BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        org_id TEXT DEFAULT 'default'
    );

    -- Words table (shared vocabulary)
    CREATE TABLE IF NOT EXISTS words (
        id SERIAL PRIMARY KEY,
        word VARCHAR(255) UNIQUE NOT NULL,
        definition TEXT,
        pronunciation VARCHAR(255),
        difficulty INTEGER DEFAULT 1,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    -- User words (personal progress)
    CREATE TABLE IF NOT EXISTS user_words (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        word_id INTEGER REFERENCES words(id) ON DELETE CASCADE,
        familiarity INTEGER DEFAULT 0,
        last_reviewed TIMESTAMP WITH TIME ZONE,
        next_review TIMESTAMP WITH TIME ZONE,
        review_count INTEGER DEFAULT 0,
        streak INTEGER DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        org_id TEXT DEFAULT 'default',
        UNIQUE(user_id, word_id)
    );

    -- Study sessions
    CREATE TABLE IF NOT EXISTS study_sessions (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        session_type VARCHAR(50) DEFAULT 'study',
        total_cards INTEGER DEFAULT 0,
        correct_answers INTEGER DEFAULT 0,
        session_duration INTEGER, -- seconds
        started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        completed_at TIMESTAMP WITH TIME ZONE,
        org_id TEXT DEFAULT 'default'
    );

    -- Decks table
    CREATE TABLE IF NOT EXISTS decks (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        is_public BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        org_id TEXT DEFAULT 'default'
    );

    -- Deck words (many-to-many)
    CREATE TABLE IF NOT EXISTS deck_words (
        id SERIAL PRIMARY KEY,
        deck_id INTEGER REFERENCES decks(id) ON DELETE CASCADE,
        word_id INTEGER REFERENCES words(id) ON DELETE CASCADE,
        added_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(deck_id, word_id)
    );
    """
    
    try:
        cursor.execute(tables_sql)
        pg_conn.commit()
        log_message("PostgreSQL tables created successfully")
    except Exception as e:
        log_message(f"Error creating tables: {e}")
        pg_conn.rollback()
        return False
    finally:
        cursor.close()
    
    return True

def migrate_table_data(sqlite_conn, pg_conn, table_name, column_mapping=None):
    """Migrate data from SQLite table to PostgreSQL table"""
    sqlite_cursor = sqlite_conn.cursor()
    pg_cursor = pg_conn.cursor()
    
    try:
        # Get data from SQLite
        sqlite_cursor.execute(f"SELECT * FROM {table_name}")
        rows = sqlite_cursor.fetchall()
        
        if not rows:
            log_message(f"No data found in {table_name}")
            return True
        
        # Get column names
        columns = [description[0] for description in sqlite_cursor.description]
        
        # Add org_id for multi-tenant tables
        if table_name in ['users', 'user_words', 'study_sessions', 'decks']:
            columns.append('org_id')
        
        # Prepare INSERT statement
        placeholders = ', '.join(['%s'] * len(columns))
        columns_str = ', '.join(columns)
        insert_sql = f"INSERT INTO {table_name} ({columns_str}) VALUES ({placeholders}) ON CONFLICT DO NOTHING"
        
        # Migrate data
        migrated_count = 0
        for row in rows:
            row_data = list(row)
            
            # Add default org_id for multi-tenant tables
            if table_name in ['users', 'user_words', 'study_sessions', 'decks']:
                row_data.append('default')
            
            try:
                pg_cursor.execute(insert_sql, row_data)
                migrated_count += 1
            except Exception as e:
                log_message(f"Error inserting row in {table_name}: {e}")
                continue
        
        pg_conn.commit()
        log_message(f"Migrated {migrated_count} rows from {table_name}")
        return True
        
    except Exception as e:
        log_message(f"Error migrating {table_name}: {e}")
        pg_conn.rollback()
        return False
    finally:
        sqlite_cursor.close()
        pg_cursor.close()

def get_sqlite_tables(sqlite_conn):
    """Get list of tables in SQLite database"""
    cursor = sqlite_conn.cursor()
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
    tables = [row[0] for row in cursor.fetchall()]
    cursor.close()
    return tables

def main():
    """Main migration function"""
    log_message("Starting SQLite to PostgreSQL migration...")
    
    # Check if SQLite database exists
    if not os.path.exists(SQLITE_DB_PATH):
        log_message(f"SQLite database not found: {SQLITE_DB_PATH}")
        return False
    
    # Connect to databases
    sqlite_conn = connect_sqlite()
    if not sqlite_conn:
        return False
    
    pg_conn = connect_postgres()
    if not pg_conn:
        sqlite_conn.close()
        return False
    
    try:
        # Create PostgreSQL tables
        if not create_tables(pg_conn):
            return False
        
        # Get SQLite tables
        sqlite_tables = get_sqlite_tables(sqlite_conn)
        log_message(f"Found SQLite tables: {sqlite_tables}")
        
        # Migrate tables in order (respect foreign key constraints)
        migration_order = ['users', 'words', 'decks', 'user_words', 'deck_words', 'study_sessions']
        
        for table in migration_order:
            if table in sqlite_tables:
                log_message(f"Migrating table: {table}")
                if not migrate_table_data(sqlite_conn, pg_conn, table):
                    log_message(f"Failed to migrate {table}")
                    return False
        
        # Migrate any remaining tables
        for table in sqlite_tables:
            if table not in migration_order:
                log_message(f"Migrating additional table: {table}")
                migrate_table_data(sqlite_conn, pg_conn, table)
        
        log_message("Migration completed successfully!")
        return True
        
    finally:
        sqlite_conn.close()
        pg_conn.close()

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)