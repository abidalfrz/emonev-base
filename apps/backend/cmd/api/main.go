package main

import (
	"log"
	"net/http"
	"os"

	"github.com/emonev/emonev-base/apps/backend/internal/httpapi"
	"github.com/emonev/emonev-base/apps/backend/internal/store"
)

func main() {
	addr := os.Getenv("HTTP_HOST") + ":" + os.Getenv("HTTP_PORT")
	if addr == ":" {
		addr = "127.0.0.1:8080"
	}
	server := httpapi.New(store.NewMemory())
	log.Printf("E-Monev API listening on http://%s", addr)
	log.Fatal(http.ListenAndServe(addr, server))
}
