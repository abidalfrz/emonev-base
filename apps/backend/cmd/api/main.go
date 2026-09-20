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
	databasePath := os.Getenv("DATABASE_PATH")
	if databasePath == "" {
		databasePath = "./data/emonev.db"
	}
	storage, err := store.OpenSQLite(databasePath)
	if err != nil {
		log.Fatalf("open SQLite: %v", err)
	}
	defer storage.Close()
	server := httpapi.New(storage)
	log.Printf("E-Monev API listening on http://%s using SQLite %s", addr, databasePath)
	log.Fatal(http.ListenAndServe(addr, server))
}
