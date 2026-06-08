package achievements

import (
	"bytes"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"time"

	"server/auth"
	"server/connections"

	"github.com/jung-kurt/gofpdf"
)

// Helper to write JSON error
func writeJSONError(w http.ResponseWriter, message string, status int) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": message})
}

// SubmitAchievementHandler allows students to submit verification requests
func SubmitAchievementHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSONError(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	sess, ok := auth.Authenticate(r)
	if !ok {
		writeJSONError(w, "Unauthenticated", http.StatusUnauthorized)
		return
	}

	if sess.Role != "student" && sess.Role != "domain_admin" {
		writeJSONError(w, "Unauthorized: only students and domain admins can submit achievements", http.StatusForbidden)
		return
	}

	var req struct {
		Title       string `json:"title"`
		Domain      string `json:"domain"`
		Description string `json:"description"`
		Date        string `json:"date"`
		ProofLink   string `json:"proof_link"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSONError(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	req.Title = strings.TrimSpace(req.Title)
	req.Domain = strings.TrimSpace(req.Domain)
	req.Description = strings.TrimSpace(req.Description)
	req.Date = strings.TrimSpace(req.Date)
	req.ProofLink = strings.TrimSpace(req.ProofLink)

	if req.Title == "" || req.Domain == "" || req.Description == "" || req.Date == "" || req.ProofLink == "" {
		writeJSONError(w, "All fields (title, domain, description, date, proof_link) are required", http.StatusBadRequest)
		return
	}

	// Validate domain is one of GnS, AnC, SnT, MnC
	validDomains := map[string]bool{"GnS": true, "AnC": true, "SnT": true, "MnC": true}
	if !validDomains[req.Domain] {
		writeJSONError(w, "Invalid domain. Must be GnS, AnC, SnT, or MnC", http.StatusBadRequest)
		return
	}

	achievement := connections.Achievement{
		StudentID:   sess.UserID,
		Title:       req.Title,
		Domain:      req.Domain,
		Description: req.Description,
		Date:        req.Date,
		ProofLink:   req.ProofLink,
		Status:      "pending",
		CreatedAt:   time.Now(),
	}

	if err := connections.DB.Create(&achievement).Error; err != nil {
		writeJSONError(w, "Database error: failed to save achievement", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	_ = json.NewEncoder(w).Encode(achievement)
}

// GetStudentAchievementsHandler returns the achievements of the logged-in student
func GetStudentAchievementsHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeJSONError(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	sess, ok := auth.Authenticate(r)
	if !ok {
		writeJSONError(w, "Unauthenticated", http.StatusUnauthorized)
		return
	}

	if sess.Role != "student" && sess.Role != "domain_admin" {
		writeJSONError(w, "Unauthorized: only students and domain admins can access their achievements", http.StatusForbidden)
		return
	}

	var list []connections.Achievement
	if err := connections.DB.Where("student_id = ?", sess.UserID).Order("created_at desc").Find(&list).Error; err != nil {
		writeJSONError(w, "Database error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(list)
}

// GetDomainRequestsHandler returns requests for a domain admin's domain
func GetDomainRequestsHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeJSONError(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	sess, ok := auth.Authenticate(r)
	if !ok {
		writeJSONError(w, "Unauthenticated", http.StatusUnauthorized)
		return
	}

	if sess.Role != "domain_admin" {
		writeJSONError(w, "Unauthorized: only domain admins can view domain requests", http.StatusForbidden)
		return
	}

	var list []connections.Achievement
	// Join with users table to get the student's name/username
	if err := connections.DB.Preload("Student").Where("domain = ?", sess.Domain).Order("created_at desc").Find(&list).Error; err != nil {
		writeJSONError(w, "Database error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(list)
}

// VerifyAchievementHandler allows a domain admin (matching domain) or master admin to approve/reject
func VerifyAchievementHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPut {
		writeJSONError(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	sess, ok := auth.Authenticate(r)
	if !ok {
		writeJSONError(w, "Unauthenticated", http.StatusUnauthorized)
		return
	}

	if sess.Role != "domain_admin" && sess.Role != "master_admin" {
		writeJSONError(w, "Unauthorized: only admins can verify achievements", http.StatusForbidden)
		return
	}

	// Extract Achievement ID from URL (e.g. /api/achievements/verify?id=5)
	idStr := r.URL.Query().Get("id")
	if idStr == "" {
		// Or try to parse from route if parsed elsewhere, but query parameter is simple and robust
		writeJSONError(w, "Missing achievement id", http.StatusBadRequest)
		return
	}

	achID, err := strconv.ParseUint(idStr, 10, 32)
	if err != nil {
		writeJSONError(w, "Invalid achievement id", http.StatusBadRequest)
		return
	}

	var req struct {
		Status  string `json:"status"` // "approved" or "rejected"
		Remarks string `json:"remarks"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSONError(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	req.Status = strings.ToLower(strings.TrimSpace(req.Status))
	if req.Status != "approved" && req.Status != "rejected" {
		writeJSONError(w, "Status must be 'approved' or 'rejected'", http.StatusBadRequest)
		return
	}

	var achievement connections.Achievement
	if err := connections.DB.First(&achievement, achID).Error; err != nil {
		writeJSONError(w, "Achievement not found", http.StatusNotFound)
		return
	}

	// Fetch owner user details to check their role
	var owner connections.User
	if err := connections.DB.First(&owner, achievement.StudentID).Error; err != nil {
		writeJSONError(w, "Achievement owner user not found", http.StatusNotFound)
		return
	}

	// If owner is a domain admin, only master admin can alter/verify it!
	if owner.Role == "domain_admin" && sess.Role != "master_admin" {
		writeJSONError(w, "Unauthorized: achievements belonging to a domain admin can only be verified by the master admin", http.StatusForbidden)
		return
	}

	// Access control check for domain admins
	if sess.Role == "domain_admin" && achievement.Domain != sess.Domain {
		writeJSONError(w, "Unauthorized: you can only review achievements in your assigned domain ("+sess.Domain+")", http.StatusForbidden)
		return
	}

	// Update verification details
	achievement.Status = req.Status
	achievement.Remarks = req.Remarks
	achievement.ReviewedBy = &sess.UserID
	now := time.Now()
	achievement.ReviewedAt = &now

	if err := connections.DB.Save(&achievement).Error; err != nil {
		writeJSONError(w, "Database error: failed to update achievement", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(achievement)
}

// GetAllStudentsDataHandler returns a list of all students and their achievements (Master Admin only)
func GetAllStudentsDataHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeJSONError(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	sess, ok := auth.Authenticate(r)
	if !ok {
		writeJSONError(w, "Unauthenticated", http.StatusUnauthorized)
		return
	}

	if sess.Role != "master_admin" {
		writeJSONError(w, "Unauthorized: master admin access only", http.StatusForbidden)
		return
	}

	// Fetch all users except master_admin
	var students []connections.User
	if err := connections.DB.Where("role != ?", "master_admin").Order("username asc").Find(&students).Error; err != nil {
		writeJSONError(w, "Database error fetching users", http.StatusInternalServerError)
		return
	}

	type StudentData struct {
		User         connections.User          `json:"user"`
		Achievements []connections.Achievement `json:"achievements"`
	}

	var responseData []StudentData

	for _, student := range students {
		var achs []connections.Achievement
		_ = connections.DB.Where("student_id = ?", student.ID).Order("created_at desc").Find(&achs)
		responseData = append(responseData, StudentData{
			User:         student,
			Achievements: achs,
		})
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(responseData)
}

// GenerateAchievementsPDFHandler exports one student's achievements into a PDF report (Master Admin only)
func GenerateAchievementsPDFHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeJSONError(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	sess, ok := auth.Authenticate(r)
	if !ok {
		writeJSONError(w, "Unauthenticated", http.StatusUnauthorized)
		return
	}

	if sess.Role != "master_admin" {
		writeJSONError(w, "Unauthorized: master admin access only", http.StatusForbidden)
		return
	}

	studentIDStr := strings.TrimSpace(r.URL.Query().Get("student_id"))
	if studentIDStr == "" {
		writeJSONError(w, "Missing student_id query parameter", http.StatusBadRequest)
		return
	}

	studentID64, err := strconv.ParseUint(studentIDStr, 10, 32)
	if err != nil {
		writeJSONError(w, "Invalid student_id", http.StatusBadRequest)
		return
	}
	studentID := uint(studentID64)

	var student connections.User
	if err := connections.DB.First(&student, studentID).Error; err != nil {
		writeJSONError(w, "Student user not found", http.StatusNotFound)
		return
	}

	var rows []connections.Achievement
	if err := connections.DB.Where("student_id = ?", studentID).Order("created_at desc").Find(&rows).Error; err != nil {
		writeJSONError(w, "Database error fetching achievements", http.StatusInternalServerError)
		return
	}

	pdf := gofpdf.New("L", "mm", "A4", "")
	pdf.SetMargins(10, 12, 10)
	pdf.SetAutoPageBreak(true, 12)
	pdf.AddPage()

	pdf.SetFont("Arial", "B", 14)
	pdf.CellFormat(0, 8, "Achievements Report - "+student.Username, "", 1, "L", false, 0, "")
	pdf.SetFont("Arial", "", 10)
	pdf.CellFormat(0, 6, "Student ID: "+strconv.FormatUint(uint64(student.ID), 10)+" | Role: "+student.Role, "", 1, "L", false, 0, "")
	pdf.CellFormat(0, 6, "Generated at: "+time.Now().Format("2006-01-02 15:04:05"), "", 1, "L", false, 0, "")
	pdf.Ln(2)

	columns := []struct {
		Header string
		Width  float64
	}{
		{Header: "ID", Width: 12},
		{Header: "Title", Width: 90},
		{Header: "Domain", Width: 18},
		{Header: "Date", Width: 24},
		{Header: "Status", Width: 24},
		{Header: "Remarks", Width: 110},
	}

	pdf.SetFont("Arial", "B", 9)
	pdf.SetFillColor(240, 240, 240)
	for _, col := range columns {
		pdf.CellFormat(col.Width, 8, col.Header, "1", 0, "C", true, 0, "")
	}
	pdf.Ln(-1)

	pdf.SetFont("Arial", "", 8)
	for _, row := range rows {
		remarks := strings.TrimSpace(row.Remarks)
		if remarks == "" {
			remarks = "-"
		}

		pdf.CellFormat(columns[0].Width, 7, strconv.FormatUint(uint64(row.ID), 10), "1", 0, "C", false, 0, "")
		pdf.CellFormat(columns[1].Width, 7, truncateForPDF(row.Title, 75), "1", 0, "L", false, 0, "")
		pdf.CellFormat(columns[2].Width, 7, row.Domain, "1", 0, "C", false, 0, "")
		pdf.CellFormat(columns[3].Width, 7, row.Date, "1", 0, "C", false, 0, "")
		pdf.CellFormat(columns[4].Width, 7, row.Status, "1", 0, "C", false, 0, "")
		pdf.CellFormat(columns[5].Width, 7, truncateForPDF(remarks, 95), "1", 1, "L", false, 0, "")
	}

	if len(rows) == 0 {
		pdf.CellFormat(0, 8, "No achievements found.", "1", 1, "C", false, 0, "")
	}

	var buf bytes.Buffer
	if err := pdf.Output(&buf); err != nil {
		writeJSONError(w, "Failed to generate PDF", http.StatusInternalServerError)
		return
	}

	fileName := "achievements_" + student.Username + "_" + time.Now().Format("20060102_150405") + ".pdf"
	w.Header().Set("Content-Type", "application/pdf")
	w.Header().Set("Content-Disposition", "attachment; filename=\""+fileName+"\"")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(buf.Bytes())
}

func truncateForPDF(input string, limit int) string {
	trimmed := strings.TrimSpace(input)
	if len(trimmed) <= limit {
		return trimmed
	}
	if limit <= 3 {
		return trimmed[:limit]
	}
	return trimmed[:limit-3] + "..."
}

// CreateDomainAdminHandler allows Master Admin to promote an existing user to domain admin
func CreateDomainAdminHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSONError(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	sess, ok := auth.Authenticate(r)
	if !ok {
		writeJSONError(w, "Unauthenticated", http.StatusUnauthorized)
		return
	}

	if sess.Role != "master_admin" {
		writeJSONError(w, "Unauthorized: master admin access only", http.StatusForbidden)
		return
	}

	var req struct {
		UserID uint   `json:"user_id"`
		Domain string `json:"domain"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSONError(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	req.Domain = strings.TrimSpace(req.Domain)
	if req.UserID == 0 || req.Domain == "" {
		writeJSONError(w, "User ID and Domain are required", http.StatusBadRequest)
		return
	}

	// Validate domain
	validDomains := map[string]bool{"GnS": true, "AnC": true, "SnT": true, "MnC": true}
	if !validDomains[req.Domain] {
		writeJSONError(w, "Invalid domain. Must be GnS, AnC, SnT, or MnC", http.StatusBadRequest)
		return
	}

	// Find user
	var user connections.User
	if err := connections.DB.First(&user, req.UserID).Error; err != nil {
		writeJSONError(w, "User not found", http.StatusNotFound)
		return
	}

	// Check if user is master_admin (cannot demote/make master admin a domain admin)
	if user.Role == "master_admin" {
		writeJSONError(w, "Cannot promote a master admin to domain admin", http.StatusBadRequest)
		return
	}

	// Promote user to domain admin and assign domain
	user.Role = "domain_admin"
	user.Domain = req.Domain

	if err := connections.DB.Save(&user).Error; err != nil {
		writeJSONError(w, "Database error: failed to update user role", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]interface{}{
		"message":  "User promoted to domain admin successfully",
		"username": user.Username,
		"role":     user.Role,
		"domain":   user.Domain,
	})
}

// GetStudentVerifiedCardHandler returns only APPROVED records of a student
func GetStudentVerifiedCardHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeJSONError(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	// Auth check (allow student to see their own, or admins to view)
	sess, ok := auth.Authenticate(r)
	if !ok {
		writeJSONError(w, "Unauthenticated", http.StatusUnauthorized)
		return
	}

	studentIDStr := r.URL.Query().Get("student_id")
	var studentID uint
	if studentIDStr == "" {
		if sess.Role == "student" {
			studentID = sess.UserID
		} else {
			writeJSONError(w, "Missing student_id query parameter", http.StatusBadRequest)
			return
		}
	} else {
		idVal, err := strconv.ParseUint(studentIDStr, 10, 32)
		if err != nil {
			writeJSONError(w, "Invalid student_id", http.StatusBadRequest)
			return
		}
		studentID = uint(idVal)
	}

	// Students can only view their own card. Admins/Master can view anyone's
	if sess.Role == "student" && sess.UserID != studentID {
		writeJSONError(w, "Unauthorized: you can only view your own verified card", http.StatusForbidden)
		return
	}

	// Fetch student info
	var student connections.User
	if err := connections.DB.First(&student, studentID).Error; err != nil {
		writeJSONError(w, "Student user not found", http.StatusNotFound)
		return
	}

	// Fetch approved achievements
	var achievements []connections.Achievement
	if err := connections.DB.Where("student_id = ? AND status = 'approved'", studentID).Order("date desc").Find(&achievements).Error; err != nil {
		writeJSONError(w, "Database error fetching verified achievements", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]interface{}{
		"student":      map[string]interface{}{"id": student.ID, "username": student.Username},
		"achievements": achievements,
	})
}

// GetUsersHandler returns a list of all users excluding master_admin (Master Admin only)
func GetUsersHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeJSONError(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	sess, ok := auth.Authenticate(r)
	if !ok {
		writeJSONError(w, "Unauthenticated", http.StatusUnauthorized)
		return
	}

	if sess.Role != "master_admin" {
		writeJSONError(w, "Unauthorized: master admin access only", http.StatusForbidden)
		return
	}

	var users []connections.User
	if err := connections.DB.Where("role != ?", "master_admin").Order("username asc").Find(&users).Error; err != nil {
		writeJSONError(w, "Database error fetching users", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(users)
}

// RemoveDomainAdminHandler allows Master Admin to demote a domain admin back to student
func RemoveDomainAdminHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		writeJSONError(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	sess, ok := auth.Authenticate(r)
	if !ok {
		writeJSONError(w, "Unauthenticated", http.StatusUnauthorized)
		return
	}

	if sess.Role != "master_admin" {
		writeJSONError(w, "Unauthorized: master admin access only", http.StatusForbidden)
		return
	}

	var req struct {
		UserID uint `json:"user_id"`
	}

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSONError(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	if req.UserID == 0 {
		writeJSONError(w, "User ID is required", http.StatusBadRequest)
		return
	}

	var user connections.User
	if err := connections.DB.First(&user, req.UserID).Error; err != nil {
		writeJSONError(w, "User not found", http.StatusNotFound)
		return
	}

	if user.Role != "domain_admin" {
		writeJSONError(w, "User is not a domain admin", http.StatusBadRequest)
		return
	}

	// Demote to student and clear domain
	user.Role = "student"
	user.Domain = ""

	if err := connections.DB.Save(&user).Error; err != nil {
		writeJSONError(w, "Database error: failed to remove domain admin role", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(map[string]interface{}{
		"message":  "Domain admin role removed successfully. User demoted to student.",
		"username": user.Username,
		"role":     user.Role,
	})
}
