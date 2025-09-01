package main

import (
	"encoding/json"
	"fmt"
	"log"
	"os"

	"amki-backend/utils"
)

func main() {
	// Initialize the POS tagging service
	dbPath := "./amki.db"
	if len(os.Args) > 1 {
		dbPath = os.Args[1]
	}
	
	service, err := utils.NewPOSTaggingService(dbPath)
	if err != nil {
		log.Fatalf("Failed to create POS tagging service: %v", err)
	}
	
	fmt.Println("=== POS Tagging Service Info ===")
	info := service.GetInfo()
	infoJSON, _ := json.MarshalIndent(info, "", "  ")
	fmt.Println(string(infoJSON))
	
	fmt.Println("\n=== Availability Check ===")
	if service.IsAvailable() {
		fmt.Println("✓ POS Tagging Service is available")
	} else {
		fmt.Println("✗ POS Tagging Service is not available")
		return
	}
	
	fmt.Println("\n=== Status Check ===")
	status, err := service.CheckStatus()
	if err != nil {
		log.Printf("Status check failed: %v", err)
	} else {
		statusJSON, _ := json.MarshalIndent(status, "", "  ")
		fmt.Println(string(statusJSON))
	}
	
	fmt.Println("\n=== Single Word Test ===")
	testWords := []string{"example", "running", "beautiful", "quickly"}
	
	for _, word := range testWords {
		fmt.Printf("\nTagging '%s':\n", word)
		results, err := service.TagWord(word)
		if err != nil {
			log.Printf("Error tagging '%s': %v", word, err)
			continue
		}
		
		if len(results) == 0 {
			fmt.Printf("  No POS tags found\n")
			continue
		}
		
		for _, result := range results {
			fmt.Printf("  - %s (confidence: %.2f, primary: %t)\n", 
				result.Type, result.Confidence, result.IsPrimary)
		}
	}
	
	fmt.Println("\n=== Test completed ===")
}