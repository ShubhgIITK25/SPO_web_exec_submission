package auth

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"time"

	"server/connections"

	"golang.org/x/crypto/bcrypt"
)

type SessionData struct {
	UserID   uint      `json:"user_id"`
	Username string    `json:"username"`
	Role     string    `json:"role"`
	Domain   string    `json:"domain"`
	Expiry   time.Time `json:"expiry"`
}

var (
	Sessions = make(map[string]SessionData)
	Mutex    sync.RWMutex
)

// Generate secure random session tokens
func CreateSession(userID uint, username string, role string, domain string) string {
	b := make([]byte, 32)
	_, _ = rand.Read(b)
	token := hex.EncodeToString(b)

	Mutex.Lock()
	defer Mutex.Unlock()

	Sessions[token] = SessionData{
		UserID:   userID,
		Username: username,
		Role:     role,
		Domain:   domain,
		Expiry:   time.Now().Add(24 * time.Hour),
	}
	return token
}

func GetSession(token string) (SessionData, bool) {
	Mutex.RLock()
	defer Mutex.RUnlock()

	sess, ok := Sessions[token]
	if !ok {
		return SessionData{}, false
	}
	if time.Now().After(sess.Expiry) {
		// Clean up expired session
		go func() {
			Mutex.Lock()
			defer Mutex.Unlock()
			delete(Sessions, token)
		}()
		return SessionData{}, false
	}
	return sess, true
}

func RemoveSession(token string) {
	Mutex.Lock()
	defer Mutex.Unlock()
	delete(Sessions, token)
}

// Helper to authenticate request and return SessionData
func Authenticate(r *http.Request) (SessionData, bool) {
	// 1. Try reading from Authorization Header
	authHeader := r.Header.Get("Authorization")
	if authHeader != "" {
		parts := strings.Split(authHeader, " ")
		if len(parts) == 2 && parts[0] == "Bearer" {
			return GetSession(parts[1])
		}
	}

	// 2. Try reading from Cookie
	cookie, err := r.Cookie("session_token")
	if err == nil {
		return GetSession(cookie.Value)
	}

	return SessionData{}, false
}

// Response helper
func writeJSONError(w http.ResponseWriter, message string, status int) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": message})
}

// SignupHandler registers only students (no OTP)
func SignupHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSONError(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSONError(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	req.Username = strings.TrimSpace(req.Username)
	if req.Username == "" || len(req.Password) < 6 {
		writeJSONError(w, "Username required and password must be at least 6 characters", http.StatusBadRequest)
		return
	}

	// Check if user already exists
	var count int64
	connections.DB.Model(&connections.User{}).Where("username = ?", req.Username).Count(&count)
	if count > 0 {
		writeJSONError(w, "Username already exists", http.StatusConflict)
		return
	}

	// Hash password
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		writeJSONError(w, "Internal server error", http.StatusInternalServerError)
		return
	}

	// Create user (role: student)
	user := connections.User{
		Username:     req.Username,
		PasswordHash: string(hashedPassword),
		Role:         "student",
		CreatedAt:    time.Now(),
	}

	if err := connections.DB.Create(&user).Error; err != nil {
		writeJSONError(w, "Database error: failed to create user", http.StatusInternalServerError)
		return
	}

	// Respond with success
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	_ = json.NewEncoder(w).Encode(map[string]interface{}{
		"message":  "Registration successful",
		"username": user.Username,
		"role":     user.Role,
	})
}

// LoginHandler authenticates users (students, admins, master admins)
func LoginHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSONError(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSONError(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	var user connections.User
	if err := connections.DB.Where("username = ?", req.Username).First(&user).Error; err != nil {
		writeJSONError(w, "Invalid username or password", http.StatusUnauthorized)
		return
	}

	// Validate password
	if err := bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(req.Password)); err != nil {
		writeJSONError(w, "Invalid username or password", http.StatusUnauthorized)
		return
	}

	// Create session
	token := CreateSession(user.ID, user.Username, user.Role, user.Domain)

	// Set session cookie
	http.SetCookie(w, &http.Cookie{
		Name:     "session_token",
		Value:    token,
		Expires:  time.Now().Add(24 * time.Hour),
		HttpOnly: true,
		Path:     "/",
		SameSite: http.SameSiteLaxMode,
		// Secure: true, // Set true if running on HTTPS
	})

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]interface{}{
		"message":  "Login successful",
		"token":    token,
		"username": user.Username,
		"role":     user.Role,
		"domain":   user.Domain,
	})
}

// MeHandler returns currently authenticated user details
func MeHandler(w http.ResponseWriter, r *http.Request) {
	sess, authenticated := Authenticate(r)
	if !authenticated {
		writeJSONError(w, "Unauthenticated", http.StatusUnauthorized)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]interface{}{
		"user_id":  sess.UserID,
		"username": sess.Username,
		"role":     sess.Role,
		"domain":   sess.Domain,
	})
}

// LogoutHandler removes active session
func LogoutHandler(w http.ResponseWriter, r *http.Request) {
	// Read session token
	var token string
	authHeader := r.Header.Get("Authorization")
	if authHeader != "" {
		parts := strings.Split(authHeader, " ")
		if len(parts) == 2 && parts[0] == "Bearer" {
			token = parts[1]
		}
	}
	if token == "" {
		cookie, err := r.Cookie("session_token")
		if err == nil {
			token = cookie.Value
		}
	}

	if token != "" {
		RemoveSession(token)
	}

	// Clear session cookie
	http.SetCookie(w, &http.Cookie{
		Name:     "session_token",
		Value:    "",
		Expires:  time.Now().Add(-1 * time.Hour),
		HttpOnly: true,
		Path:     "/",
	})

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]string{"message": "Logged out successfully"})
}
