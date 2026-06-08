package achievements

import "net/http"

func RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/achievements", SubmitAchievementHandler)
	mux.HandleFunc("GET /api/achievements/student", GetStudentAchievementsHandler)
	mux.HandleFunc("GET /api/achievements/domain", GetDomainRequestsHandler)
	mux.HandleFunc("PUT /api/achievements/verify", VerifyAchievementHandler)
	mux.HandleFunc("GET /api/achievements/all-students", GetAllStudentsDataHandler)
	mux.HandleFunc("GET /api/achievements/report/pdf", GenerateAchievementsPDFHandler)
	mux.HandleFunc("POST /api/achievements/domain-admin", CreateDomainAdminHandler)
	mux.HandleFunc("GET /api/achievements/verified-card", GetStudentVerifiedCardHandler)
	mux.HandleFunc("GET /api/achievements/users", GetUsersHandler)
	mux.HandleFunc("POST /api/achievements/domain-admin/remove", RemoveDomainAdminHandler)
}
