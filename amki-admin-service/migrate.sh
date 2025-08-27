#!/bin/bash

# AMKI Database Migration Script
# Safe execution with rollback capability

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

DB_FILE="amki.db"
BACKUP_DIR="backups"
MIGRATION_DIR="migrations"

echo -e "${BLUE}🔄 Starting AMKI Database Migration...${NC}"

# Check if database exists
if [ ! -f "$DB_FILE" ]; then
    echo -e "${RED}❌ Database file $DB_FILE not found!${NC}"
    exit 1
fi

# Create backup directory if it doesn't exist
mkdir -p "$BACKUP_DIR"

# Create migration-specific backup
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
MIGRATION_BACKUP="$BACKUP_DIR/pre_migration_${TIMESTAMP}.db"

echo -e "${BLUE}📁 Creating pre-migration backup...${NC}"
cp "$DB_FILE" "$MIGRATION_BACKUP"

# Verify backup
if [ ! -f "$MIGRATION_BACKUP" ]; then
    echo -e "${RED}❌ Failed to create backup!${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Backup created: $MIGRATION_BACKUP${NC}"

# Create migrations directory if it doesn't exist
mkdir -p "$MIGRATION_DIR"

# Check database integrity before migration
echo -e "${BLUE}🔍 Checking database integrity...${NC}"
if ! sqlite3 "$DB_FILE" "PRAGMA integrity_check;" | grep -q "ok"; then
    echo -e "${RED}❌ Database integrity check failed!${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Database integrity check passed${NC}"

# Function to rollback on error
rollback() {
    echo -e "${YELLOW}⚠️  Migration failed, rolling back...${NC}"
    cp "$MIGRATION_BACKUP" "$DB_FILE"
    echo -e "${GREEN}✅ Database restored from backup${NC}"
    exit 1
}

# Set trap for error handling
trap rollback ERR

# Execute migration
echo -e "${BLUE}🚀 Executing migration 001...${NC}"

# Run the migration with error handling
if sqlite3 "$DB_FILE" < "$MIGRATION_DIR/001_enhance_word_schema.sql"; then
    echo -e "${GREEN}✅ Migration 001 executed successfully${NC}"
else
    echo -e "${RED}❌ Migration failed!${NC}"
    rollback
fi

# Verify database integrity after migration
echo -e "${BLUE}🔍 Verifying database integrity after migration...${NC}"
if ! sqlite3 "$DB_FILE" "PRAGMA integrity_check;" | grep -q "ok"; then
    echo -e "${RED}❌ Database integrity check failed after migration!${NC}"
    rollback
fi

# Check if new tables were created
echo -e "${BLUE}🔍 Verifying new tables...${NC}"
TABLES=$(sqlite3 "$DB_FILE" ".tables" | tr ' ' '\n' | grep -E "(word_types|word_metadata|learning_stats)" | wc -l)
if [ "$TABLES" -ne 3 ]; then
    echo -e "${RED}❌ Not all new tables were created!${NC}"
    rollback
fi

echo -e "${GREEN}✅ All new tables created successfully${NC}"

# Display migration summary
echo -e "${BLUE}📊 Migration Summary:${NC}"
echo "Tables created: 3"
echo "Migration version: $(sqlite3 "$DB_FILE" "SELECT version FROM migration_log ORDER BY executed_at DESC LIMIT 1;")"

# Display new table counts
echo -e "${BLUE}📊 New Table Counts:${NC}"
echo "word_types: $(sqlite3 "$DB_FILE" "SELECT COUNT(*) FROM word_types;")"
echo "word_metadata: $(sqlite3 "$DB_FILE" "SELECT COUNT(*) FROM word_metadata;")"
echo "learning_stats: $(sqlite3 "$DB_FILE" "SELECT COUNT(*) FROM learning_stats;")"

# Show enhanced views
echo -e "${BLUE}👁️  Enhanced Views Created:${NC}"
sqlite3 "$DB_FILE" "
SELECT name FROM sqlite_master 
WHERE type='view' AND name IN ('enhanced_words', 'user_learning_progress');
"

echo -e "${GREEN}🎉 Migration completed successfully!${NC}"
echo -e "${BLUE}💡 Backup stored at: $MIGRATION_BACKUP${NC}"
echo -e "${YELLOW}⚠️  Remember to update your application code to use the new schema${NC}"

# Optional: Remove trap on successful completion
trap - ERR