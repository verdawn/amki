# 🔒 AMKI Database Backup Process Documentation

**Last Updated**: 2025-08-21  
**Status**: ✅ Active and Automated  
**Database Size**: ~2.9 MB (4,920+ words)

---

## 🎯 **Automated Backup Schedule**

### ⏰ **Cron Jobs (Currently Active)**
```bash
# Daily full backup at 2:30 AM (Korean time)
30 2 * * * cd /home/nem/project/amki/backend && ./backup.sh full >> backup.log 2>&1

# Quick backup every 6 hours during development (6 AM, 12 PM, 6 PM, 12 AM)
0 0,6,12,18 * * * cd /home/nem/project/amki/backend && ./backup.sh quick >> backup.log 2>&1

# Weekly maintenance on Sunday at 3 AM
0 3 * * 0 cd /home/nem/project/amki/backend && find backups/ -name "*.db" -o -name "*.sql" | head -20 >> backup.log 2>&1

# Monthly log rotation on the 1st day at 4 AM
0 4 1 * * cd /home/nem/project/amki/backend && [ -f backup.log ] && mv backup.log backup.log.$(date +\%Y\%m) && touch backup.log
```

### 📅 **Backup Frequency**
- **Full Backup**: Daily at 02:30 (Binary + SQL dump)
- **Quick Backup**: Every 6 hours (Binary only)
- **Maintenance**: Weekly cleanup
- **Log Rotation**: Monthly

---

## 📁 **File Structure**

```
backend/
├── backup.sh                    # Main backup script
├── backup.log                   # Current backup log
├── backup.log.YYYYMM           # Archived logs
├── cmd/
│   ├── backup_db.go            # Go backup utility
│   └── server/main.go          # Main server
├── backups/                    # Backup storage
│   ├── amki_backup_YYYYMMDD_HHMMSS.db    # Binary backups
│   └── amki_dump_YYYYMMDD_HHMMSS.sql     # SQL dumps
└── amki.db                     # Main database
```

---

## 🛠️ **Manual Backup Commands**

### 🚀 **Quick Manual Backup**
```bash
# Navigate to backend directory
cd /home/nem/project/amki/backend

# Run backup script
./backup.sh

# Or quick backup only
./backup.sh quick
```

### 🔧 **Alternative Methods**
```bash
# Using Go utility
go run cmd/backup_db.go

# Direct SQLite commands
cp amki.db backups/manual_backup_$(date +%Y%m%d_%H%M%S).db
sqlite3 amki.db .dump > backups/manual_dump_$(date +%Y%m%d_%H%M%S).sql
```

---

## 📊 **Current Database Status**

| Table | Records | Description |
|-------|---------|-------------|
| **users** | 1 | User accounts |
| **admins** | 1 | Administrator accounts |
| **words** | 4,920+ | English vocabulary words |
| **user_words** | 1 | User progress tracking |
| **decks** | 3 | Word collection decks |
| **deck_words** | 5,652+ | Deck-word relationships |
| **study_sessions** | 0 | Learning sessions |

**Total Database Size**: 2.9 MB

---

## 🚨 **Emergency Recovery Procedures**

### 🔄 **Complete Database Restore**
```bash
# 1. Stop all AMKI services
pkill -f "go run cmd/server/main.go"
pkill -f "./word_processor"

# 2. Backup current database (just in case)
cp amki.db amki.db.emergency_backup_$(date +%Y%m%d_%H%M%S)

# 3. Choose recovery method:

# Method A: From Binary Backup (Recommended)
cp backups/amki_backup_YYYYMMDD_HHMMSS.db amki.db

# Method B: From SQL Dump
sqlite3 amki_restored.db < backups/amki_dump_YYYYMMDD_HHMMSS.sql
mv amki.db amki.db.old
mv amki_restored.db amki.db

# 4. Verify database integrity
sqlite3 amki.db "PRAGMA integrity_check;"

# 5. Restart services
go run cmd/server/main.go &
cd cmd/word_processor && ./word_processor -dir /home/nem/project/amki/word_list &
```

### 🔍 **Backup Verification**
```bash
# Check latest backup
ls -lath backups/ | head -5

# Verify backup integrity
sqlite3 backups/$(ls -t backups/amki_backup_*.db | head -1) "PRAGMA integrity_check;"

# Compare record counts
echo "Current DB words: $(sqlite3 amki.db 'SELECT COUNT(*) FROM words;')"
echo "Backup DB words: $(sqlite3 backups/$(ls -t backups/amki_backup_*.db | head -1) 'SELECT COUNT(*) FROM words;')"
```

---

## 📈 **Monitoring & Maintenance**

### 📋 **Daily Checks**
```bash
# Check backup log
tail -20 backup.log

# Verify recent backups
ls -lah backups/ | head -10

# Check disk usage
du -sh backups/
df -h .
```

### 🔧 **Weekly Maintenance**
```bash
# Manual cleanup (keeps last 10)
./backup.sh  # Includes auto-cleanup

# Check cron jobs
crontab -l

# Verify cron service
systemctl status cron
```

### 📊 **Monthly Reports**
```bash
# Backup statistics
echo "=== AMKI Backup Monthly Report ===" > monthly_report.txt
echo "Generated: $(date)" >> monthly_report.txt
echo "Backup count: $(ls backups/ | wc -l)" >> monthly_report.txt
echo "Total backup size: $(du -sh backups/)" >> monthly_report.txt
echo "Database size: $(du -sh amki.db)" >> monthly_report.txt
sqlite3 amki.db "SELECT 'Words: ' || COUNT(*) FROM words;" >> monthly_report.txt
```

---

## ⚙️ **Configuration Management**

### 🔄 **Modify Backup Schedule**
```bash
# Edit crontab
crontab -e

# Or reinstall from file
crontab /tmp/amki_crontab.txt

# View current schedule
crontab -l
```

### 🎛️ **Backup Script Options**
- `./backup.sh` - Full backup (binary + SQL)
- `./backup.sh quick` - Quick binary backup only
- `./backup.sh full` - Explicit full backup

### 📝 **Environment Variables**
```bash
# Set in script or environment
export BACKUP_DIR="/custom/backup/path"
export BACKUP_RETENTION_COUNT=15
export DB_PATH="/custom/db/path/amki.db"
```

---

## 🚨 **Troubleshooting Guide**

### ❌ **Common Issues**

#### **Permission Denied**
```bash
# Fix script permissions
chmod +x backup.sh
chmod 755 backups/

# Check file ownership
ls -la backup.sh amki.db
```

#### **Cron Job Not Running**
```bash
# Check cron service
systemctl status cron

# Check cron logs
grep CRON /var/log/syslog | tail -10

# Test manual execution
cd /home/nem/project/amki/backend && ./backup.sh
```

#### **Disk Space Issues**
```bash
# Check disk usage
df -h .
du -sh backups/

# Emergency cleanup
find backups/ -name "*.db" -mtime +30 -delete
find backups/ -name "*.sql" -mtime +30 -delete
```

#### **Database Lock Errors**
```bash
# Check for running processes
ps aux | grep -E "(go run|word_processor|sqlite)"

# Kill if necessary
pkill -f "go run cmd/server/main.go"

# Test database access
sqlite3 amki.db "BEGIN; ROLLBACK;"
```

### 🔧 **Recovery Commands**
```bash
# Emergency commands quick reference
# Stop services: pkill -f "go run"
# List backups: ls -lath backups/
# Restore: cp backups/latest.db amki.db
# Verify: sqlite3 amki.db "PRAGMA integrity_check;"
# Restart: go run cmd/server/main.go &
```

---

## 📞 **Support & Documentation**

- **Main Guide**: `BACKUP_GUIDE.md`
- **Script Location**: `./backup.sh`
- **Logs**: `./backup.log`
- **Crontab**: `crontab -l`

### 🔗 **Quick Links**
- Database location: `/home/nem/project/amki/backend/amki.db`
- Backup directory: `/home/nem/project/amki/backend/backups/`
- Server command: `go run cmd/server/main.go`
- Word processor: `cd cmd/word_processor && ./word_processor`

---

**✅ Backup system is active and operational!**  
*Next scheduled backup: Daily at 02:30 AM*