package auth

import "net/http"

func RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/auth/signup", SignupHandler)
	mux.HandleFunc("POST /api/auth/login", LoginHandler)
	mux.HandleFunc("GET /api/auth/me", MeHandler)
	mux.HandleFunc("POST /api/auth/logout", LogoutHandler)
}
