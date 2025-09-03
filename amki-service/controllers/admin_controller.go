package controllers

import (
	"bufio"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
	"github.com/golang-jwt/jwt/v5"
	"amki-backend/auth"
	"amki-backend/models"
	"amki-backend/database"
	"amki-backend/services"
)

type AdminLoginRequest struct {
	Username string `json:"username" binding:"required"`
	Password string `json:"password" binding:"required"`
}

type AdminCreateRequest struct {
	Username string `json:"username" binding:"required"`
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required,min=6"`
	Role     string `json:"role"`
}

// AdminLogin handles admin login
func AdminLogin(c *gin.Context) {
	var req AdminLoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var admin models.Admin
	if err := database.DB.Where("username = ? AND is_active = ?", req.Username, true).First(&admin).Error; err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid credentials"})
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(admin.Password), []byte(req.Password)); err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid credentials"})
		return
	}

	// Create JWT token
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"admin_id": admin.ID,
		"username": admin.Username,
		"role":     admin.Role,
		"type":     "admin",
		"exp":      time.Now().Add(time.Hour * 24 * 7).Unix(), // 7 days
	})

	tokenString, err := token.SignedString([]byte("your-admin-secret-key"))
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate token"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"token": tokenString,
		"admin": gin.H{
			"id":       admin.ID,
			"username": admin.Username,
			"email":    admin.Email,
			"role":     admin.Role,
		},
	})
}

// AdminRegister creates a new admin account
func AdminRegister(c *gin.Context) {
	var req AdminCreateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Check if admin already exists
	var existingAdmin models.Admin
	if err := database.DB.Where("username = ? OR email = ?", req.Username, req.Email).First(&existingAdmin).Error; err == nil {
		c.JSON(http.StatusConflict, gin.H{"error": "Admin already exists"})
		return
	}

	// Hash password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to hash password"})
		return
	}

	// Set default role
	role := req.Role
	if role == "" {
		role = "admin"
	}

	admin := models.Admin{
		Username: req.Username,
		Email:    req.Email,
		Password: string(hashedPassword),
		Role:     role,
		IsActive: true,
	}

	if err := database.DB.Create(&admin).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create admin"})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "Admin created successfully",
		"admin": gin.H{
			"id":       admin.ID,
			"username": admin.Username,
			"email":    admin.Email,
			"role":     admin.Role,
		},
	})
}

// GetAdminProfile returns current admin info
func GetAdminProfile(c *gin.Context) {
	adminID, _ := c.Get("admin_id")
	
	var admin models.Admin
	if err := database.DB.First(&admin, adminID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Admin not found"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"id":       admin.ID,
		"username": admin.Username,
		"email":    admin.Email,
		"role":     admin.Role,
		"is_active": admin.IsActive,
		"created_at": admin.CreatedAt,
	})
}

// GetAllUsers returns all regular users for admin management with stats
func GetAllUsers(c *gin.Context) {
	var users []models.User
	if err := database.DB.Select("id, username, email, created_at, updated_at").Find(&users).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch users"})
		return
	}

	// Add statistics for each user
	var usersWithStats []gin.H
	for _, user := range users {
		var stats struct {
			TotalWords    int64 `json:"total_words"`
			WordsDue      int64 `json:"words_due"`
			WordsLearned  int64 `json:"words_learned"`
			StudyStreak   int64 `json:"study_streak"`
		}

		// Get user statistics
		database.DB.Model(&models.UserWord{}).Where("user_id = ?", user.ID).Count(&stats.TotalWords)
		database.DB.Model(&models.UserWord{}).Where("user_id = ? AND next_review < ?", user.ID, time.Now()).Count(&stats.WordsDue)
		database.DB.Model(&models.UserWord{}).Where("user_id = ? AND review_count > 0", user.ID).Count(&stats.WordsLearned)
		
		// Calculate study streak (simplified - count recent study sessions)
		var recentStudies int64
		thirtyDaysAgo := time.Now().AddDate(0, 0, -30)
		database.DB.Model(&models.UserWord{}).Where("user_id = ? AND last_reviewed > ?", user.ID, thirtyDaysAgo).Count(&recentStudies)
		stats.StudyStreak = recentStudies / 7 // Approximate weekly streak
		
		// Get average maturity for this user
		var avgMaturity float64
		database.DB.Model(&models.UserWord{}).Where("user_id = ?", user.ID).Select("AVG(familiarity)").Scan(&avgMaturity)
		
		// Get last study date
		var lastStudyDate *time.Time
		database.DB.Model(&models.UserWord{}).Where("user_id = ? AND last_reviewed IS NOT NULL", user.ID).Order("last_reviewed DESC").Limit(1).Pluck("last_reviewed", &lastStudyDate)
		
		userWithStats := gin.H{
			"id":         user.ID,
			"username":   user.Username,
			"email":      user.Email,
			"created_at": user.CreatedAt,
			"updated_at": user.UpdatedAt,
			"stats": gin.H{
				"total_words":      stats.TotalWords,
				"words_due":        stats.WordsDue,
				"words_learned":    stats.WordsLearned,
				"average_maturity": avgMaturity,
				"study_streak":     stats.StudyStreak,
				"last_study_date":  lastStudyDate,
			},
		}
		usersWithStats = append(usersWithStats, userWithStats)
	}

	c.JSON(http.StatusOK, usersWithStats)
}

// GetUserDetails returns detailed info about a specific user
func GetUserDetails(c *gin.Context) {
	userIDStr := c.Param("id")
	userID, err := strconv.Atoi(userIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	var user models.User
	if err := database.DB.Preload("UserWords").First(&user, userID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	// Get user statistics
	var stats struct {
		TotalWords    int64 `json:"total_words"`
		StudiedWords  int64 `json:"studied_words"`
		MasteredWords int64 `json:"mastered_words"`
	}

	database.DB.Model(&models.UserWord{}).Where("user_id = ?", userID).Count(&stats.TotalWords)
	database.DB.Model(&models.UserWord{}).Where("user_id = ? AND review_count > 0", userID).Count(&stats.StudiedWords)
	database.DB.Model(&models.UserWord{}).Where("user_id = ? AND familiarity >= 4", userID).Count(&stats.MasteredWords)

	c.JSON(http.StatusOK, gin.H{
		"user": gin.H{
			"id":         user.ID,
			"username":   user.Username,
			"email":      user.Email,
			"created_at": user.CreatedAt,
			"updated_at": user.UpdatedAt,
		},
		"stats": stats,
	})
}

// GetAllWords returns all words with status for admin management
func GetAllWords(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "50"))
	status := c.Query("status")
	search := c.Query("search")
	sortBy := c.DefaultQuery("sort_by", "created_at")
	sortOrder := c.DefaultQuery("sort_order", "desc")
	startDate := c.Query("start_date")
	endDate := c.Query("end_date")
	
	offset := (page - 1) * limit
	query := database.DB.Model(&models.Word{})
	
	// Apply filters
	if status != "" {
		query = query.Where("status = ?", status)
	}
	
	if search != "" {
		query = query.Where("word LIKE ?", "%"+search+"%")
	}
	
	// Apply date range filters
	if startDate != "" {
		query = query.Where("created_at >= ?", startDate+" 00:00:00")
	}
	if endDate != "" {
		query = query.Where("created_at <= ?", endDate+" 23:59:59")
	}
	
	// Count total records
	var total int64
	query.Count(&total)
	
	// Get status counts with same filters applied
	var statusCounts struct {
		Complete   int64 `json:"complete"`
		Incomplete int64 `json:"incomplete"`
		Error      int64 `json:"error"`
		Pending    int64 `json:"pending"`
	}
	
	// Create base query for status counts with common filters
	baseCountQuery := database.DB.Model(&models.Word{})
	if search != "" {
		baseCountQuery = baseCountQuery.Where("word LIKE ?", "%"+search+"%")
	}
	if startDate != "" {
		baseCountQuery = baseCountQuery.Where("created_at >= ?", startDate+" 00:00:00")
	}
	if endDate != "" {
		baseCountQuery = baseCountQuery.Where("created_at <= ?", endDate+" 23:59:59")
	}
	
	// Count each status separately
	baseCountQuery.Where("status = ?", "complete").Count(&statusCounts.Complete)
	baseCountQuery.Where("status = ?", "incomplete").Count(&statusCounts.Incomplete)
	baseCountQuery.Where("status = ?", "error").Count(&statusCounts.Error)
	baseCountQuery.Where("status = ? OR status IS NULL OR status = ''", "pending").Count(&statusCounts.Pending)
	
	// Apply sorting
	validSortColumns := map[string]string{
		"word":       "word",
		"created_at": "created_at",
		"updated_at": "updated_at",
		"status":     "status",
	}
	
	sortColumn, exists := validSortColumns[sortBy]
	if !exists {
		sortColumn = "created_at"
	}
	
	if sortOrder != "asc" && sortOrder != "desc" {
		sortOrder = "desc"
	}
	
	orderClause := sortColumn + " " + sortOrder
	
	// Special handling for word sorting to be case-insensitive
	if sortColumn == "word" {
		orderClause = "LOWER(" + sortColumn + ") " + sortOrder
	}
	
	// Fetch words with applied filters and sorting
	var words []models.Word
	if err := query.Preload("Synonyms").Preload("Antonyms").Preload("Derivatives").Preload("WordTypes").
		Order(orderClause).
		Offset(offset).Limit(limit).Find(&words).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch words"})
		return
	}
	
	c.JSON(http.StatusOK, gin.H{
		"words":        words,
		"total":        total,
		"page":         page,
		"limit":        limit,
		"status_counts": statusCounts,
	})
}

// UpdateWordStatus allows admin to update word status
func UpdateWordStatus(c *gin.Context) {
	wordIDStr := c.Param("id")
	wordID, err := strconv.Atoi(wordIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid word ID"})
		return
	}

	var req struct {
		Status       string `json:"status" binding:"required,oneof=pending complete error"`
		ErrorMessage string `json:"error_message"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var word models.Word
	if err := database.DB.First(&word, wordID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Word not found"})
		return
	}

	word.Status = req.Status
	word.ErrorMessage = req.ErrorMessage

	if err := database.DB.Save(&word).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update word"})
		return
	}

	c.JSON(http.StatusOK, word)
}

// CreateUser allows admin to create a new user account
func CreateUser(c *gin.Context) {
	var req struct {
		Username  string `json:"username" binding:"required,min=3"`
		Email     string `json:"email" binding:"required,email"`
		Password  string `json:"password" binding:"required,min=6"`
		IsActive  bool   `json:"is_active"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Check if username or email already exists
	var existingUser models.User
	if result := database.DB.Where("username = ? OR email = ?", req.Username, req.Email).First(&existingUser); result.Error == nil {
		if existingUser.Username == req.Username {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Username already exists"})
			return
		}
		if existingUser.Email == req.Email {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Email already exists"})
			return
		}
	}

	// Hash password
	hashedPassword, err := auth.HashPassword(req.Password)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Error hashing password"})
		return
	}

	// Create new user
	user := models.User{
		Username:  req.Username,
		Email:     req.Email,
		Password:  hashedPassword,
		IsActive:  req.IsActive,
		CreatedAt: time.Now(),
	}

	if result := database.DB.Create(&user); result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Error creating user"})
		return
	}

	// Don't return password in response
	user.Password = ""

	c.JSON(http.StatusCreated, gin.H{
		"message": "User created successfully",
		"user":    user,
	})
}

// UpdateUser allows admin to update user information
func UpdateUser(c *gin.Context) {
	userIDStr := c.Param("id")
	userID, err := strconv.Atoi(userIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	var req struct {
		Username string `json:"username,omitempty"`
		Email    string `json:"email,omitempty"`
		Password string `json:"password,omitempty"`
		IsActive *bool  `json:"is_active,omitempty"`
	}

	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Find the user
	var user models.User
	if result := database.DB.First(&user, userID); result.Error != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	// Check for conflicts (only if fields are being updated)
	if req.Username != "" && req.Username != user.Username {
		var existingUser models.User
		if result := database.DB.Where("username = ? AND id != ?", req.Username, userID).First(&existingUser); result.Error == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Username already exists"})
			return
		}
		user.Username = req.Username
	}

	if req.Email != "" && req.Email != user.Email {
		var existingUser models.User
		if result := database.DB.Where("email = ? AND id != ?", req.Email, userID).First(&existingUser); result.Error == nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "Email already exists"})
			return
		}
		user.Email = req.Email
	}

	if req.Password != "" {
		hashedPassword, err := auth.HashPassword(req.Password)
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Error hashing password"})
			return
		}
		user.Password = hashedPassword
	}

	if req.IsActive != nil {
		user.IsActive = *req.IsActive
	}

	// Save changes
	if result := database.DB.Save(&user); result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Error updating user"})
		return
	}

	// Don't return password in response
	user.Password = ""

	c.JSON(http.StatusOK, gin.H{
		"message": "User updated successfully",
		"user":    user,
	})
}

// DeleteUser allows admin to delete a user account
func DeleteUser(c *gin.Context) {
	userIDStr := c.Param("id")
	userID, err := strconv.Atoi(userIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid user ID"})
		return
	}

	// Delete user's progress, decks, and account
	database.DB.Where("user_id = ?", userID).Delete(&models.UserWord{})
	database.DB.Where("user_id = ?", userID).Delete(&models.DeckWord{})
	database.DB.Where("user_id = ?", userID).Delete(&models.Deck{})
	database.DB.Where("user_id = ?", userID).Delete(&models.StudySession{})
	
	result := database.DB.Delete(&models.User{}, userID)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete user"})
		return
	}

	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "User deleted successfully"})
}

// AdminDeleteWord allows admin to delete a word completely
func AdminDeleteWord(c *gin.Context) {
	wordIDStr := c.Param("id")
	wordID, err := strconv.Atoi(wordIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid word ID"})
		return
	}

	// Delete all related data first
	database.DB.Where("word_id = ?", wordID).Delete(&models.UserWord{})
	database.DB.Where("word_id = ?", wordID).Delete(&models.DeckWord{})
	database.DB.Where("word_id = ?", wordID).Delete(&models.Synonym{})
	database.DB.Where("word_id = ?", wordID).Delete(&models.Antonym{})
	database.DB.Where("word_id = ?", wordID).Delete(&models.Derivative{})
	
	// Delete the word itself
	result := database.DB.Delete(&models.Word{}, wordID)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete word"})
		return
	}

	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Word not found"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Word deleted successfully"})
}

// AdminCreateWord allows admin to create a word using LLM (both Korean and English)
func AdminCreateWord(c *gin.Context) {
	var req struct {
		Word string `json:"word" binding:"required"`
	}
	
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Check if word already exists
	var existingWord models.Word
	if err := database.DB.Where("word = ?", req.Word).First(&existingWord).Error; err == nil {
		c.JSON(http.StatusConflict, gin.H{"error": "Word already exists"})
		return
	}

	// Generate definition using progressive LLM strategy
	llmService := services.NewLLMService()
	
	definition, err := llmService.GenerateCompleteDefinition(req.Word)
	
	var word models.Word
	if err != nil {
		// All progressive attempts failed - create word with error status
		word = models.Word{
			Word:         req.Word,
			Status:       "error",
			ErrorMessage: fmt.Sprintf("Progressive query failed: %v", err),
		}
	} else {
		// Determine status based on what we got
		var status, errorMsg string
		if definition.KoreanDef != "" && definition.EnglishDef != "" {
			status = "complete"
		} else if definition.KoreanDef != "" || definition.EnglishDef != "" {
			status = "incomplete"
			if definition.KoreanDef == "" {
				errorMsg = "Missing Korean definition"
			} else {
				errorMsg = "Missing English definition"
			}
		} else {
			status = "error"
			errorMsg = "No valid definitions generated"
		}
		
		word = models.Word{
			Word:          req.Word,
			KoreanDef:     definition.KoreanDef,
			EnglishDef:    definition.EnglishDef,
			Etymology:     definition.Etymology,
			Pronunciation: definition.Pronunciation,
			Status:        status,
			ErrorMessage:  errorMsg,
		}
	}

	if err := database.DB.Create(&word).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create word"})
		return
	}

	// Create related data if available
	if err == nil && definition != nil {
		// Add synonyms (avoid duplicates)
		for _, synonym := range definition.Synonyms {
			if synonym != "" {
				var existing models.Synonym
				if database.DB.Where("word_id = ? AND synonym = ?", word.ID, synonym).First(&existing).Error != nil {
					database.DB.Create(&models.Synonym{
						WordID:  word.ID,
						Synonym: synonym,
					})
				}
			}
		}

		// Add antonyms (avoid duplicates)
		for _, antonym := range definition.Antonyms {
			if antonym != "" {
				var existing models.Antonym
				if database.DB.Where("word_id = ? AND antonym = ?", word.ID, antonym).First(&existing).Error != nil {
					database.DB.Create(&models.Antonym{
						WordID:  word.ID,
						Antonym: antonym,
					})
				}
			}
		}

		// Add derivatives (avoid duplicates)
		for _, derivative := range definition.Derivatives {
			if derivative.Word != "" {
				var existing models.Derivative
				if database.DB.Where("word_id = ? AND derivative = ?", word.ID, derivative.Word).First(&existing).Error != nil {
					database.DB.Create(&models.Derivative{
						WordID:     word.ID,
						Derivative: derivative.Word,
						Type:       derivative.Type,
					})
				}
			}
		}
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "Word created successfully",
		"word":    word,
	})
}

// AdminUpdateWord allows admin to update word information
func AdminUpdateWord(c *gin.Context) {
	wordIDStr := c.Param("id")
	wordID, err := strconv.Atoi(wordIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid word ID"})
		return
	}

	var req struct {
		Word          string `json:"word"`
		KoreanDef     string `json:"korean_def"`
		EnglishDef    string `json:"english_def"`
		Etymology     string `json:"etymology"`
		Pronunciation string `json:"pronunciation"`
		Status        string `json:"status"`
		ErrorMessage  string `json:"error_message"`
		Synonyms      string `json:"synonyms"`
		Antonyms      string `json:"antonyms"`
		Derivatives   string `json:"derivatives"`
	}
	
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var word models.Word
	if err := database.DB.First(&word, wordID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Word not found"})
		return
	}

	// Update basic fields
	if req.Word != "" {
		word.Word = req.Word
	}
	word.KoreanDef = req.KoreanDef
	word.EnglishDef = req.EnglishDef
	word.Etymology = req.Etymology
	word.Pronunciation = req.Pronunciation
	
	// Update status and error message if provided
	if req.Status != "" {
		word.Status = req.Status
	}
	word.ErrorMessage = req.ErrorMessage

	if err := database.DB.Save(&word).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update word"})
		return
	}

	// Update synonyms, antonyms, derivatives (reuse logic from word_controller)
	// Delete existing relations
	database.DB.Where("word_id = ?", wordID).Delete(&models.Synonym{})
	database.DB.Where("word_id = ?", wordID).Delete(&models.Antonym{})
	database.DB.Where("word_id = ?", wordID).Delete(&models.Derivative{})

	// Parse and create new relations
	if req.Synonyms != "" {
		synonyms := parseCommaSeparated(req.Synonyms)
		for _, syn := range synonyms {
			database.DB.Create(&models.Synonym{WordID: uint(wordID), Synonym: syn})
		}
	}

	if req.Antonyms != "" {
		antonyms := parseCommaSeparated(req.Antonyms)
		for _, ant := range antonyms {
			database.DB.Create(&models.Antonym{WordID: uint(wordID), Antonym: ant})
		}
	}

	if req.Derivatives != "" {
		derivatives := parseDerivatives(req.Derivatives)
		for _, der := range derivatives {
			database.DB.Create(&models.Derivative{WordID: uint(wordID), Derivative: der.Word, Type: der.Type})
		}
	}

	c.JSON(http.StatusOK, gin.H{"message": "Word updated successfully"})
}

// GetAllDecks returns all decks for admin management
func GetAllDecks(c *gin.Context) {
	page, _ := strconv.Atoi(c.DefaultQuery("page", "1"))
	limit, _ := strconv.Atoi(c.DefaultQuery("limit", "50"))
	search := c.Query("search")
	publicOnly := c.Query("public") == "true"

	offset := (page - 1) * limit

	query := database.DB.Model(&models.Deck{})
	
	if publicOnly {
		query = query.Where("is_public = ?", true)
	}
	
	if search != "" {
		query = query.Where("name LIKE ? OR description LIKE ?", "%"+search+"%", "%"+search+"%")
	}

	var total int64
	query.Count(&total)

	var decks []models.Deck
	if err := query.Preload("User").Preload("DeckWords.Word").
		Offset(offset).Limit(limit).Find(&decks).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch decks"})
		return
	}

	// Add statistics for each deck
	var decksWithStats []gin.H
	for _, deck := range decks {
		// Get deck statistics
		var studiedWords int64
		var avgFamiliarity float64
		
		// Count how many users have studied words from this deck
		database.DB.Model(&models.UserWord{}).
			Joins("JOIN deck_words ON deck_words.word_id = user_words.word_id").
			Where("deck_words.deck_id = ? AND user_words.review_count > 0", deck.ID).
			Count(&studiedWords)
			
		// Get average familiarity for this deck
		database.DB.Model(&models.UserWord{}).
			Joins("JOIN deck_words ON deck_words.word_id = user_words.word_id").
			Where("deck_words.deck_id = ?", deck.ID).
			Select("AVG(familiarity)").Scan(&avgFamiliarity)
			
		// Get last study date for this deck
		var lastStudied *time.Time
		database.DB.Model(&models.UserWord{}).
			Joins("JOIN deck_words ON deck_words.word_id = user_words.word_id").
			Where("deck_words.deck_id = ? AND user_words.last_reviewed IS NOT NULL", deck.ID).
			Order("user_words.last_reviewed DESC").
			Limit(1).Pluck("user_words.last_reviewed", &lastStudied)
		
		totalWords := len(deck.DeckWords)
		completionRate := float64(0)
		if totalWords > 0 {
			completionRate = (float64(studiedWords) / float64(totalWords)) * 100
		}

		deckWithStats := gin.H{
			"id":          deck.ID,
			"name":        deck.Name,
			"description": deck.Description,
			"is_public":   deck.IsPublic,
			"created_at":  deck.CreatedAt,
			"updated_at":  deck.UpdatedAt,
			"creator":     "", // TODO: Get creator from Keycloak
			"deck_words":  deck.DeckWords,
			"stats": gin.H{
				"total_words":         totalWords,
				"studied_words":       studiedWords,
				"completion_rate":     int(completionRate),
				"average_familiarity": avgFamiliarity,
				"last_studied":        lastStudied,
			},
		}
		decksWithStats = append(decksWithStats, deckWithStats)
	}

	c.JSON(http.StatusOK, gin.H{
		"decks": decksWithStats,
		"total": total,
		"page":  page,
		"limit": limit,
	})
}

// CreatePublicDeck allows admin to create a public deck
func CreatePublicDeck(c *gin.Context) {
	
	var req struct {
		Name        string `json:"name" binding:"required"`
		Description string `json:"description"`
		WordIDs     []uint `json:"word_ids"`
	}
	
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Get admin user ID from context
	keycloakUserID, _ := c.Get("user_id")
	orgID, _ := c.Get("org_id")

	// Create deck with admin as creator
	deck := models.Deck{
		KeycloakUserID: keycloakUserID.(string),
		OrgID:          orgID.(string),
		Name:           req.Name,
		Description:    req.Description,
		IsPublic:       true,
	}

	if err := database.DB.Create(&deck).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create deck"})
		return
	}

	// Add words to deck if provided
	for i, wordID := range req.WordIDs {
		deckWord := models.DeckWord{
			DeckID: deck.ID,
			WordID: wordID,
			Order:  i + 1,
		}
		database.DB.Create(&deckWord)
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "Public deck created successfully",
		"deck":    deck,
	})
}

// UpdateDeck allows admin to update deck information
func UpdateDeck(c *gin.Context) {
	deckIDStr := c.Param("id")
	deckID, err := strconv.Atoi(deckIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid deck ID"})
		return
	}

	var req struct {
		Name        string `json:"name"`
		Description string `json:"description"`
		IsPublic    *bool  `json:"is_public"`
	}
	
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var deck models.Deck
	if err := database.DB.First(&deck, deckID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Deck not found"})
		return
	}

	// Update deck fields
	if req.Name != "" {
		deck.Name = req.Name
	}
	if req.Description != "" {
		deck.Description = req.Description
	}
	if req.IsPublic != nil {
		deck.IsPublic = *req.IsPublic
	}

	if err := database.DB.Save(&deck).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update deck"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Deck updated successfully"})
}

// DeleteDeck allows admin to delete a deck
func AdminDeleteDeck(c *gin.Context) {
	deckIDStr := c.Param("id")
	deckID, err := strconv.Atoi(deckIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid deck ID"})
		return
	}

	// Delete all deck words first
	database.DB.Where("deck_id = ?", deckID).Delete(&models.DeckWord{})
	
	// Delete the deck itself
	result := database.DB.Delete(&models.Deck{}, deckID)
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete deck"})
		return
	}

	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Deck not found"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Deck deleted successfully"})
}

// AddWordsToDeck allows admin to add words to a deck
func AddWordsToDeck(c *gin.Context) {
	deckIDStr := c.Param("id")
	deckID, err := strconv.Atoi(deckIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid deck ID"})
		return
	}

	var req struct {
		WordIDs []uint `json:"word_ids" binding:"required"`
	}
	
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Check if deck exists
	var deck models.Deck
	if err := database.DB.First(&deck, deckID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Deck not found"})
		return
	}

	// Get current max order
	var maxOrder int
	database.DB.Model(&models.DeckWord{}).Where("deck_id = ?", deckID).Select("COALESCE(MAX(`order`), 0)").Scan(&maxOrder)

	// Add words to deck
	for i, wordID := range req.WordIDs {
		// Check if word already exists in deck
		var existing models.DeckWord
		if database.DB.Where("deck_id = ? AND word_id = ?", deckID, wordID).First(&existing).Error == nil {
			continue // Skip if already exists
		}

		deckWord := models.DeckWord{
			DeckID: uint(deckID),
			WordID: wordID,
			Order:  maxOrder + i + 1,
		}
		database.DB.Create(&deckWord)
	}

	c.JSON(http.StatusOK, gin.H{"message": "Words added to deck successfully"})
}

// CloneDeck allows admin to clone an existing deck
func CloneDeck(c *gin.Context) {
	deckIDStr := c.Param("id")
	deckID, err := strconv.Atoi(deckIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid deck ID"})
		return
	}

	var req struct {
		Name        string `json:"name" binding:"required"`
		Description string `json:"description"`
	}
	
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Get the original deck with its words
	var originalDeck models.Deck
	if err := database.DB.Preload("DeckWords").First(&originalDeck, deckID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Original deck not found"})
		return
	}

	// Get admin user ID from context
	keycloakUserID, _ := c.Get("user_id")
	orgID, _ := c.Get("org_id")

	// Create new deck
	newDeck := models.Deck{
		KeycloakUserID: keycloakUserID.(string),
		OrgID:          orgID.(string),
		Name:           req.Name,
		Description:    req.Description,
		IsPublic:       false, // Start as private
	}

	if err := database.DB.Create(&newDeck).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create cloned deck"})
		return
	}

	// Copy all words from original deck to new deck
	for i, deckWord := range originalDeck.DeckWords {
		newDeckWord := models.DeckWord{
			DeckID: newDeck.ID,
			WordID: deckWord.WordID,
			Order:  i,
		}
		database.DB.Create(&newDeckWord)
	}

	// Load the new deck with preloaded data
	database.DB.Preload("User").Preload("DeckWords.Word").First(&newDeck, newDeck.ID)

	c.JSON(http.StatusCreated, gin.H{
		"message": "Deck cloned successfully",
		"deck":    newDeck,
	})
}

// AdminRemoveWordFromDeck allows admin to remove a word from a deck
func AdminRemoveWordFromDeck(c *gin.Context) {
	deckIDStr := c.Param("id")
	deckID, err := strconv.Atoi(deckIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid deck ID"})
		return
	}

	wordIDStr := c.Param("word_id")
	wordID, err := strconv.Atoi(wordIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid word ID"})
		return
	}

	result := database.DB.Where("deck_id = ? AND word_id = ?", deckID, wordID).Delete(&models.DeckWord{})
	if result.Error != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to remove word from deck"})
		return
	}

	if result.RowsAffected == 0 {
		c.JSON(http.StatusNotFound, gin.H{"error": "Word not found in deck"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Word removed from deck successfully"})
}

// CreatePublicDeckFromFile allows admin to create a public deck from a txt file with hash-based extraction
func CreatePublicDeckFromFile(c *gin.Context) {
	var req struct {
		Name        string `form:"name" binding:"required"`
		Description string `form:"description"`
		WordCount   int    `form:"word_count" binding:"required,min=1"`
	}
	
	if err := c.ShouldBind(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Handle file upload
	fileHeader, err := c.FormFile("file")
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "File upload required"})
		return
	}

	// Validate file type
	if !strings.HasSuffix(strings.ToLower(fileHeader.Filename), ".txt") {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Only .txt files are supported"})
		return
	}

	// Open and read file
	file, err := fileHeader.Open()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to open file"})
		return
	}
	defer file.Close()

	// Read all words from file
	var words []string
	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		word := strings.TrimSpace(scanner.Text())
		if word != "" {
			words = append(words, word)
		}
	}

	if err := scanner.Err(); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to read file"})
		return
	}

	if len(words) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "No valid words found in file"})
		return
	}

	// Generate hash from file content + word count for deterministic sampling
	hasher := sha256.New()
	hasher.Write([]byte(strings.Join(words, "\n")))
	hasher.Write([]byte(fmt.Sprintf("_count_%d", req.WordCount)))
	hashValue := hex.EncodeToString(hasher.Sum(nil))

	// Extract words using hash-based selection
	selectedWords := extractWordsWithHash(words, req.WordCount, hashValue)

	if len(selectedWords) == 0 {
		c.JSON(http.StatusBadRequest, gin.H{"error": "No words could be extracted"})
		return
	}

	// Get admin user ID from context
	keycloakUserID, _ := c.Get("user_id")
	orgID, _ := c.Get("org_id")

	// Create deck
	deck := models.Deck{
		KeycloakUserID: keycloakUserID.(string),
		OrgID:          orgID.(string),
		Name:           req.Name,
		Description:    req.Description,
		IsPublic:       true,
		Hash:           hashValue,
	}

	if err := database.DB.Create(&deck).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create deck"})
		return
	}

	// Create words using LLM service and add to deck
	llmService := services.NewLLMService()
	createdWords := 0
	
	for i, wordStr := range selectedWords {
		// Check if word already exists
		var existingWord models.Word
		if err := database.DB.Where("word = ?", wordStr).First(&existingWord).Error; err == nil {
			// Word exists - add to deck
			deckWord := models.DeckWord{
				DeckID: deck.ID,
				WordID: existingWord.ID,
				Order:  i + 1,
			}
			database.DB.Create(&deckWord)
			createdWords++
			continue
		}

		// Word doesn't exist - create using progressive LLM strategy
		definition, err := llmService.GenerateCompleteDefinition(wordStr)
		
		var word models.Word
		if err != nil {
			// Progressive query failed - create word with error status
			word = models.Word{
				Word:         wordStr,
				Status:       "error",
				ErrorMessage: fmt.Sprintf("Progressive query failed: %v", err),
			}
		} else {
			// Determine status based on what we got
			var status, errorMsg string
			if definition.KoreanDef != "" && definition.EnglishDef != "" {
				status = "complete"
			} else if definition.KoreanDef != "" || definition.EnglishDef != "" {
				status = "incomplete"
				if definition.KoreanDef == "" {
					errorMsg = "Missing Korean definition"
				} else {
					errorMsg = "Missing English definition"
				}
			} else {
				status = "error"
				errorMsg = "No valid definitions generated"
			}
			
			word = models.Word{
				Word:          wordStr,
				KoreanDef:     definition.KoreanDef,
				EnglishDef:    definition.EnglishDef,
				Etymology:     definition.Etymology,
				Pronunciation: definition.Pronunciation,
				Status:        status,
				ErrorMessage:  errorMsg,
			}
		}

		if err := database.DB.Create(&word).Error; err != nil {
			continue // Skip this word if creation fails
		}

		// Add word to deck
		deckWord := models.DeckWord{
			DeckID: deck.ID,
			WordID: word.ID,
			Order:  i + 1,
		}
		database.DB.Create(&deckWord)
		createdWords++

		// Create related data if available
		if err == nil && definition != nil {
			// Add synonyms (avoid duplicates)
			for _, synonym := range definition.Synonyms {
				if synonym != "" {
					var existing models.Synonym
					if database.DB.Where("word_id = ? AND synonym = ?", word.ID, synonym).First(&existing).Error != nil {
						database.DB.Create(&models.Synonym{
							WordID:  word.ID,
							Synonym: synonym,
						})
					}
				}
			}

			// Add antonyms (avoid duplicates)
			for _, antonym := range definition.Antonyms {
				if antonym != "" {
					var existing models.Antonym
					if database.DB.Where("word_id = ? AND antonym = ?", word.ID, antonym).First(&existing).Error != nil {
						database.DB.Create(&models.Antonym{
							WordID:  word.ID,
							Antonym: antonym,
						})
					}
				}
			}

			// Add derivatives (avoid duplicates)
			for _, derivative := range definition.Derivatives {
				if derivative.Word != "" {
					var existing models.Derivative
					if database.DB.Where("word_id = ? AND derivative = ?", word.ID, derivative.Word).First(&existing).Error != nil {
						database.DB.Create(&models.Derivative{
							WordID:     word.ID,
							Derivative: derivative.Word,
							Type:       derivative.Type,
						})
					}
				}
			}
		}
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "Public deck created successfully from file",
		"deck":    deck,
		"words_created": createdWords,
		"total_words_in_file": len(words),
		"words_selected": len(selectedWords),
		"hash": hashValue,
	})
}

// extractWordsWithHash performs deterministic hash-based word selection
func extractWordsWithHash(words []string, targetCount int, hashValue string) []string {
	if len(words) <= targetCount {
		return words
	}

	selected := make([]string, 0, targetCount)
	used := make(map[int]bool)
	
	// Convert hash to seed for deterministic randomness
	hasher := sha256.New()
	hasher.Write([]byte(hashValue))
	hashBytes := hasher.Sum(nil)
	
	// Extract words until we reach target count or exhaust possibilities
	for attempt := 0; attempt < len(words) && len(selected) < targetCount; attempt++ {
		// Generate deterministic index based on hash + attempt
		indexHasher := sha256.New()
		indexHasher.Write(hashBytes)
		indexHasher.Write([]byte(fmt.Sprintf("_%d", attempt)))
		indexHash := indexHasher.Sum(nil)
		
		// Convert first 4 bytes to uint32 and mod by word count
		index := int(uint32(indexHash[0])<<24 | uint32(indexHash[1])<<16 | uint32(indexHash[2])<<8 | uint32(indexHash[3])) % len(words)
		
		// Skip if already used (collision handling)
		if used[index] {
			continue
		}
		
		used[index] = true
		selected = append(selected, words[index])
	}
	
	return selected
}

// Helper functions
func parseCommaSeparated(input string) []string {
	if input == "" {
		return []string{}
	}
	
	var result []string
	for _, item := range strings.Split(input, ",") {
		trimmed := strings.TrimSpace(item)
		if trimmed != "" {
			result = append(result, trimmed)
		}
	}
	return result
}

func parseDerivatives(input string) []struct{ Word, Type string } {
	if input == "" {
		return []struct{ Word, Type string }{}
	}
	
	var result []struct{ Word, Type string }
	for _, item := range strings.Split(input, ",") {
		trimmed := strings.TrimSpace(item)
		if trimmed != "" {
			// Parse format: "word (type)"
			if idx := strings.LastIndex(trimmed, "("); idx > 0 {
				word := strings.TrimSpace(trimmed[:idx])
				typeStr := strings.TrimSpace(strings.Trim(trimmed[idx:], "()"))
				if word != "" && typeStr != "" {
					result = append(result, struct{ Word, Type string }{word, typeStr})
				}
			}
		}
	}
	return result
}

// GetAllWordIDs returns all word IDs for selection purposes
func GetAllWordIDs(c *gin.Context) {
	status := c.Query("status")
	search := c.Query("search")

	query := database.DB.Model(&models.Word{}).Select("id")
	
	if status != "" {
		query = query.Where("status = ?", status)
	}
	
	if search != "" {
		query = query.Where("word LIKE ?", "%"+search+"%")
	}

	var wordIDs []uint
	if err := query.Pluck("id", &wordIDs).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch word IDs"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"word_ids": wordIDs,
		"total": len(wordIDs),
	})
}

// AdminMiddleware verifies admin authentication
func AdminMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		tokenString := c.GetHeader("Authorization")
		if tokenString == "" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Missing authorization header"})
			c.Abort()
			return
		}

		// Remove Bearer prefix if present
		if len(tokenString) > 7 && tokenString[:7] == "Bearer " {
			tokenString = tokenString[7:]
		}

		token, err := jwt.Parse(tokenString, func(token *jwt.Token) (interface{}, error) {
			return []byte("your-admin-secret-key"), nil
		})

		if err != nil || !token.Valid {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid token"})
			c.Abort()
			return
		}

		claims, ok := token.Claims.(jwt.MapClaims)
		if !ok {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid token claims"})
			c.Abort()
			return
		}

		// Check if this is an admin token
		if tokenType, exists := claims["type"]; !exists || tokenType != "admin" {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Not an admin token"})
			c.Abort()
			return
		}

		c.Set("admin_id", uint(claims["admin_id"].(float64)))
		c.Set("admin_role", claims["role"].(string))
		c.Next()
	}
}