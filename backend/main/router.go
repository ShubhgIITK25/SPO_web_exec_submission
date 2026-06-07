package main

import (
	"net/http"

	"server/achievements"
	"server/auth"
	"server/connections"
)

func SetupRouter() *http.ServeMux {
	mux := http.NewServeMux()

	// Register routes from individual packages
	connections.RegisterRoutes(mux)
	auth.RegisterRoutes(mux)
	achievements.RegisterRoutes(mux)

	return mux
}
