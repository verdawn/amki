#!/bin/bash

# AMKI PostgreSQL Docker Backup Cron Jobs Installation Script

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

PROJECT_DIR="/home/nem/project/amki"
SCRIPT_DIR="$PROJECT_DIR/scripts"
BACKUP_SCRIPT="$SCRIPT_DIR/postgresql_backup_docker.sh"

echo -e "${BLUE}🔄 Installing AMKI PostgreSQL Docker backup cron jobs...${NC}"

# Check if backup script exists
if [ ! -f "$BACKUP_SCRIPT" ]; then
    echo -e "${RED}❌ Backup script not found: $BACKUP_SCRIPT${NC}"
    exit 1
fi

# Check if script is executable
if [ ! -x "$BACKUP_SCRIPT" ]; then
    echo -e "${YELLOW}🔧 Making backup script executable...${NC}"
    chmod +x "$BACKUP_SCRIPT"
fi

# Create directories if they don't exist
mkdir -p "$PROJECT_DIR/backups"
mkdir -p "$PROJECT_DIR/logs"

# Create new crontab content
CRON_CONTENT="# AMKI PostgreSQL Docker Container Backup Cron Jobs
# Generated on $(date '+%Y-%m-%d %H:%M:%S')
# Updated for PostgreSQL Docker container

# Daily full backup at 2:30 AM (Korean time)
# Includes SQL dump, binary backup, schema backup, and physical backup
30 2 * * * cd $PROJECT_DIR && $BACKUP_SCRIPT full >> logs/cron_backup.log 2>&1

# Quick binary backup every 6 hours during development (6 AM, 12 PM, 6 PM, 12 AM)
# Only creates compressed binary backup for faster execution
0 0,6,12,18 * * * cd $PROJECT_DIR && $BACKUP_SCRIPT quick >> logs/cron_backup.log 2>&1

# Weekly backup cleanup and maintenance on Sunday at 3 AM
# Removes backups older than 7 days and rotates logs
0 3 * * 0 cd $PROJECT_DIR && find backups/ -name \"amki_*\" -mtime +7 -delete && echo \"[$(date)] Weekly cleanup completed\" >> logs/cron_backup.log 2>&1

# Monthly log rotation on the 1st day at 4 AM
# Archives old logs and starts fresh monthly log files
0 4 1 * * cd $PROJECT_DIR && [ -f logs/cron_backup.log ] && mv logs/cron_backup.log logs/cron_backup.log.\$(date +\\%Y\\%m) && echo \"[$(date)] Log rotation completed\" >> logs/cron_backup.log 2>&1

# Database health check every day at 1 AM
# Verifies PostgreSQL container and database connectivity
0 1 * * * cd $PROJECT_DIR && docker exec amki-postgres psql -U postgres -d amki_main -c \"SELECT 'DB Health Check OK', NOW();\" >> logs/health_check.log 2>&1 || echo \"[$(date)] Database health check failed\" >> logs/health_check.log 2>&1

# Docker container health check every hour
# Ensures PostgreSQL container is running and healthy
0 * * * * docker ps --format \"table {{.Names}}\\t{{.Status}}\" | grep amki-postgres >> logs/container_health.log 2>&1 || echo \"[$(date)] Container health check failed\" >> logs/container_health.log 2>&1"

# Save current crontab as backup
echo -e "${BLUE}💾 Backing up current crontab...${NC}"
crontab -l > "$PROJECT_DIR/logs/crontab_backup_$(date +%Y%m%d_%H%M%S).txt" 2>/dev/null || echo "No existing crontab found"

# Install new cron jobs
echo "$CRON_CONTENT" | crontab -

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ PostgreSQL Docker backup cron jobs installed successfully!${NC}"
    echo ""
    echo -e "${BLUE}📋 Installed cron jobs:${NC}"
    echo "   🕐 02:30 - Daily full backup (SQL + Binary + Schema + Physical)"
    echo "   🕐 00:00, 06:00, 12:00, 18:00 - Quick binary backups"
    echo "   🕐 01:00 - Daily database health check"
    echo "   🕐 Every hour - Docker container health check"
    echo "   🕐 03:00 (Sunday) - Weekly cleanup"
    echo "   🕐 04:00 (1st day) - Monthly log rotation"
    echo ""
    echo -e "${BLUE}📁 Log files:${NC}"
    echo "   📝 logs/cron_backup.log - Backup operation logs"
    echo "   📝 logs/health_check.log - Database health check logs"
    echo "   📝 logs/container_health.log - Docker container health logs"
    echo ""
    echo -e "${YELLOW}💡 To view current cron jobs: crontab -l${NC}"
    echo -e "${YELLOW}💡 To test backup manually: $BACKUP_SCRIPT full${NC}"
    echo -e "${YELLOW}💡 To test container access: docker exec amki-postgres psql -U postgres -d amki_main -c \"SELECT NOW();\"${NC}"
else
    echo -e "${RED}❌ Failed to install cron jobs${NC}"
    exit 1
fi

# Test backup script
echo -e "${BLUE}🧪 Testing Docker backup script...${NC}"
if $BACKUP_SCRIPT --help >/dev/null 2>&1; then
    echo -e "${GREEN}✅ Backup script is working${NC}"
else
    echo -e "${YELLOW}⚠️  Backup script test failed, but cron jobs are installed${NC}"
fi

# Test Docker container access
echo -e "${BLUE}🐳 Testing Docker container access...${NC}"
if docker exec amki-postgres psql -U postgres -d amki_main -c "SELECT 'Connection test OK', NOW();" >/dev/null 2>&1; then
    echo -e "${GREEN}✅ Docker container access working${NC}"
else
    echo -e "${RED}❌ Docker container access failed${NC}"
    echo -e "${YELLOW}💡 Make sure PostgreSQL container is running: docker compose up -d postgres${NC}"
fi

echo -e "${GREEN}🎉 Setup completed!${NC}"