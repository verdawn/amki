package main

import (
	"database/sql"
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"time"

	_ "github.com/mattn/go-sqlite3"
)

func main() {
	dbPath := "amki.db"
	backupDir := "backups"
	
	// Create backup directory if it doesn't exist
	if err := os.MkdirAll(backupDir, 0755); err != nil {
		log.Fatal("Failed to create backup directory:", err)
	}
	
	timestamp := time.Now().Format("20060102_150405")
	
	// 1. Binary backup (copy file)
	binaryBackup := filepath.Join(backupDir, fmt.Sprintf("amki_backup_%s.db", timestamp))
	if err := copyFile(dbPath, binaryBackup); err != nil {
		log.Fatal("Failed to create binary backup:", err)
	}
	fmt.Printf("✅ Binary backup created: %s\n", binaryBackup)
	
	// 2. SQL dump backup
	sqlBackup := filepath.Join(backupDir, fmt.Sprintf("amki_dump_%s.sql", timestamp))
	cmd := exec.Command("sqlite3", dbPath, ".dump")
	output, err := cmd.Output()
	if err != nil {
		log.Fatal("Failed to create SQL dump:", err)
	}
	
	if err := os.WriteFile(sqlBackup, output, 0644); err != nil {
		log.Fatal("Failed to write SQL dump:", err)
	}
	fmt.Printf("✅ SQL dump created: %s\n", sqlBackup)
	
	// 3. Show database statistics
	showDatabaseStats(dbPath)
	
	// 4. Clean old backups (keep last 10)
	cleanOldBackups(backupDir)
	
	fmt.Printf("\n🎉 Database backup completed successfully!\n")
}

func copyFile(src, dst string) error {
	data, err := os.ReadFile(src)
	if err != nil {
		return err
	}
	return os.WriteFile(dst, data, 0644)
}

func showDatabaseStats(dbPath string) {
	db, err := sql.Open("sqlite3", dbPath)
	if err != nil {
		log.Printf("Failed to open database for stats: %v", err)
		return
	}
	defer db.Close()
	
	fmt.Println("\n📊 Database Statistics:")
	
	tables := []string{"users", "admins", "words", "user_words", "decks", "deck_words", "study_sessions"}
	
	for _, table := range tables {
		var count int
		query := fmt.Sprintf("SELECT COUNT(*) FROM %s", table)
		err := db.QueryRow(query).Scan(&count)
		if err != nil {
			fmt.Printf("   ❌ %s: Error (%v)\n", table, err)
		} else {
			fmt.Printf("   📋 %s: %d records\n", table, count)
		}
	}
	
	// Database file size
	if info, err := os.Stat(dbPath); err == nil {
		fmt.Printf("   💾 Database size: %.2f MB\n", float64(info.Size())/(1024*1024))
	}
}

func cleanOldBackups(backupDir string) {
	files, err := filepath.Glob(filepath.Join(backupDir, "amki_backup_*.db"))
	if err != nil {
		return
	}
	
	if len(files) > 10 {
		// Sort by modification time and remove oldest
		for i := 0; i < len(files)-10; i++ {
			if err := os.Remove(files[i]); err == nil {
				fmt.Printf("🗑️  Cleaned old backup: %s\n", filepath.Base(files[i]))
			}
		}
	}
	
	// Also clean SQL dumps
	sqlFiles, err := filepath.Glob(filepath.Join(backupDir, "amki_dump_*.sql"))
	if err != nil {
		return
	}
	
	if len(sqlFiles) > 10 {
		for i := 0; i < len(sqlFiles)-10; i++ {
			if err := os.Remove(sqlFiles[i]); err == nil {
				fmt.Printf("🗑️  Cleaned old SQL dump: %s\n", filepath.Base(sqlFiles[i]))
			}
		}
	}
}