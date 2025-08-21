#!/bin/bash

# AMKI Database Backup Script
# Usage: ./backup.sh [quick|full]

DB_PATH="amki.db"
BACKUP_DIR="backups"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${BLUE}🔄 Starting AMKI database backup...${NC}"

# Create backup directory
mkdir -p "$BACKUP_DIR"

# Function to create binary backup
create_binary_backup() {
    BINARY_BACKUP="$BACKUP_DIR/amki_backup_$TIMESTAMP.db"
    cp "$DB_PATH" "$BINARY_BACKUP"
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ Binary backup created: $BINARY_BACKUP${NC}"
        return 0
    else
        echo -e "${RED}❌ Failed to create binary backup${NC}"
        return 1
    fi
}

# Function to create SQL dump
create_sql_dump() {
    SQL_BACKUP="$BACKUP_DIR/amki_dump_$TIMESTAMP.sql"
    sqlite3 "$DB_PATH" .dump > "$SQL_BACKUP"
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ SQL dump created: $SQL_BACKUP${NC}"
        return 0
    else
        echo -e "${RED}❌ Failed to create SQL dump${NC}"
        return 1
    fi
}

# Function to show database stats
show_stats() {
    echo -e "\n${BLUE}📊 Database Statistics:${NC}"
    
    # Database file size
    if [ -f "$DB_PATH" ]; then
        SIZE=$(du -h "$DB_PATH" | cut -f1)
        echo -e "   💾 Database size: $SIZE"
    fi
    
    # Record counts
    tables=("users" "admins" "words" "user_words" "decks" "deck_words" "study_sessions")
    for table in "${tables[@]}"; do
        count=$(sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM $table;" 2>/dev/null)
        if [ $? -eq 0 ]; then
            echo -e "   📋 $table: $count records"
        else
            echo -e "   ❌ $table: Error reading"
        fi
    done
}

# Function to clean old backups (keep last 10)
clean_old_backups() {
    echo -e "\n${YELLOW}🧹 Cleaning old backups (keeping last 10)...${NC}"
    
    # Clean binary backups
    ls -t $BACKUP_DIR/amki_backup_*.db 2>/dev/null | tail -n +11 | while read file; do
        rm "$file" && echo -e "${YELLOW}🗑️  Removed: $(basename $file)${NC}"
    done
    
    # Clean SQL dumps
    ls -t $BACKUP_DIR/amki_dump_*.sql 2>/dev/null | tail -n +11 | while read file; do
        rm "$file" && echo -e "${YELLOW}🗑️  Removed: $(basename $file)${NC}"
    done
}

# Function to verify backup integrity
verify_backup() {
    BACKUP_FILE="$1"
    echo -e "\n${BLUE}🔍 Verifying backup integrity...${NC}"
    
    # Test if backup can be opened
    sqlite3 "$BACKUP_FILE" "SELECT COUNT(*) FROM sqlite_master;" >/dev/null 2>&1
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ Backup integrity verified${NC}"
        return 0
    else
        echo -e "${RED}❌ Backup integrity check failed${NC}"
        return 1
    fi
}

# Main backup process
main() {
    local mode="${1:-full}"
    
    if [ ! -f "$DB_PATH" ]; then
        echo -e "${RED}❌ Database file not found: $DB_PATH${NC}"
        exit 1
    fi
    
    echo -e "   🎯 Mode: $mode"
    echo -e "   📅 Timestamp: $TIMESTAMP"
    
    # Always create binary backup
    create_binary_backup
    BINARY_SUCCESS=$?
    
    # Create SQL dump for full backup or if requested
    if [ "$mode" = "full" ] || [ "$mode" = "sql" ]; then
        create_sql_dump
        SQL_SUCCESS=$?
    fi
    
    # Show stats
    show_stats
    
    # Verify backup
    if [ $BINARY_SUCCESS -eq 0 ]; then
        verify_backup "$BACKUP_DIR/amki_backup_$TIMESTAMP.db"
    fi
    
    # Clean old backups
    clean_old_backups
    
    echo -e "\n${GREEN}🎉 Database backup completed successfully!${NC}"
    echo -e "${BLUE}📁 Backup location: $BACKUP_DIR/${NC}"
}

# Check if sqlite3 is installed
if ! command -v sqlite3 &> /dev/null; then
    echo -e "${RED}❌ sqlite3 is not installed. Please install it first:${NC}"
    echo -e "${YELLOW}   sudo apt install sqlite3${NC}"
    exit 1
fi

# Run main function
main "$@"