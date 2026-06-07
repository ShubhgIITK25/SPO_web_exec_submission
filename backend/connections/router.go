package connections

import (
	"encoding/json"
	"net/http"
)

func RegisterRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/connections/status", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		if DB != nil {
			json.NewEncoder(w).Encode(map[string]string{
				"status":    "connected",
				"database":  "postgresql",
				"timestamp": "now",
			})
		} else {
			w.WriteHeader(http.StatusServiceUnavailable)
			json.NewEncoder(w).Encode(map[string]string{
				"status": "disconnected",
			})
		}
	})
}
