# AMKI Database Backup Guide

## 📋 Overview

This guide covers database backup strategies for AMKI to prevent data loss during development and production.

## 🛠️ Backup Tools Available

### 1. Manual Backup Script (`backup.sh`)
```bash
# Full backup (binary + SQL dump)
./backup.sh

# Quick backup (binary only)
./backup.sh quick
```

### 2. Go Backup Utility (`cmd/backup_db.go`)
```bash
go run cmd/backup_db.go
```

### 3. Manual Commands
```bash
# Binary backup
cp amki.db backups/amki_backup_$(date +%Y%m%d_%H%M%S).db

# SQL dump backup  
sqlite3 amki.db .dump > backups/amki_dump_$(date +%Y%m%d_%H%M%S).sql
```

## 📊 Current Database Status

- **Users**: 1 record
- **Admins**: 1 record  
- **Words**: 4,920+ records
- **Decks**: 3 records
- **Deck Words**: 5,652+ relationships
- **Database Size**: ~2.9 MB

## ⚙️ Automated Backup Setup

### Option 1: Cron Job (Recommended)
```bash
# Edit crontab
crontab -e

# Add entries for automatic backups:

# Daily backup at 2 AM
0 2 * * * cd /home/nem/project/amki/backend && ./backup.sh >> backup.log 2>&1

# Weekly full backup on Sunday at 3 AM
0 3 * * 0 cd /home/nem/project/amki/backend && ./backup.sh full >> backup.log 2>&1

# Quick backup every 4 hours during development
0 */4 * * * cd /home/nem/project/amki/backend && ./backup.sh quick >> backup.log 2>&1
```

### Option 2: Systemd Timer
```bash
# Create backup service
sudo tee /etc/systemd/system/amki-backup.service << EOF
[Unit]
Description=AMKI Database Backup
After=network.target

[Service]
Type=oneshot
User=nem
WorkingDirectory=/home/nem/project/amki/backend
ExecStart=/home/nem/project/amki/backend/backup.sh
EOF

# Create backup timer
sudo tee /etc/systemd/system/amki-backup.timer << EOF
[Unit]
Description=AMKI Database Backup Timer
Requires=amki-backup.service

[Timer]
OnCalendar=daily
Persistent=true

[Install]
WantedBy=timers.target
EOF

# Enable and start
sudo systemctl enable amki-backup.timer
sudo systemctl start amki-backup.timer
```

## 🔄 Backup Restoration

### From Binary Backup
```bash
# Stop backend server first
pkill -f "go run cmd/server/main.go"

# Restore from backup
cp backups/amki_backup_YYYYMMDD_HHMMSS.db amki.db

# Restart server
go run cmd/server/main.go
```

### From SQL Dump
```bash
# Stop backend server
pkill -f "go run cmd/server/main.go"

# Create new database from dump
sqlite3 amki_restored.db < backups/amki_dump_YYYYMMDD_HHMMSS.sql

# Replace current database
mv amki.db amki.db.old
mv amki_restored.db amki.db

# Restart server
go run cmd/server/main.go
```

## 📁 Backup Storage Strategy

### Local Backups (Current)
- Location: `./backups/`
- Retention: Last 10 backups per type
- Auto-cleanup: Yes

### Recommended Additional Storage

1. **External Drive Backup**
   ```bash
   # Copy to external drive
   rsync -av backups/ /media/external-drive/amki-backups/
   ```

2. **Cloud Storage Backup**
   ```bash
   # Using rclone (after setup)
   rclone sync backups/ remote:amki-backups/
   ```

3. **Git LFS for SQL Dumps**
   ```bash
   # Add to .gitattributes
   *.sql filter=lfs diff=lfs merge=lfs -text
   
   # Track SQL dumps with Git LFS
   git lfs track "backups/*.sql"
   ```

## 🚨 Emergency Recovery

### Quick Recovery Checklist
1. ✅ Stop all AMKI services
2. ✅ Identify the latest good backup
3. ✅ Verify backup integrity
4. ✅ Restore from backup
5. ✅ Test database connectivity
6. ✅ Restart services
7. ✅ Verify functionality

### Backup Verification
```bash
# Check backup integrity
sqlite3 backups/amki_backup_YYYYMMDD_HHMMSS.db "PRAGMA integrity_check;"

# Compare record counts
sqlite3 amki.db "SELECT COUNT(*) FROM words;"
sqlite3 backups/amki_backup_YYYYMMDD_HHMMSS.db "SELECT COUNT(*) FROM words;"
```

## 📈 Monitoring

### Backup Logs
```bash
# View recent backup logs
tail -f backup.log

# Check backup status
./backup.sh 2>&1 | tee -a backup.log
```

### Health Checks
```bash
# Check backup directory size
du -sh backups/

# List recent backups
ls -lath backups/ | head -10

# Verify latest backup
sqlite3 backups/$(ls -t backups/amki_backup_*.db | head -1) "SELECT COUNT(*) FROM sqlite_master;"
```

## ⚡ Best Practices

1. **Before Major Changes**: Always create a backup
2. **Regular Schedule**: Set up automated daily backups
3. **Multiple Locations**: Store backups in multiple locations
4. **Test Restoration**: Regularly test backup restoration process
5. **Monitor Size**: Keep an eye on backup directory growth
6. **Documentation**: Document any custom backup procedures

## 🔧 Troubleshooting

### Common Issues
- **Permission denied**: Check file permissions (`chmod +x backup.sh`)
- **sqlite3 not found**: Install sqlite3 (`sudo apt install sqlite3`)
- **Disk space**: Monitor `/tmp` and backup directory space
- **Lock errors**: Ensure backend server is not writing during backup

### Quick Fixes
```bash
# Fix permissions
chmod +x backup.sh
chmod 644 backups/*.db backups/*.sql

# Check disk space
df -h .
du -sh backups/

# Verify database is not locked
sqlite3 amki.db "BEGIN; ROLLBACK;"
```