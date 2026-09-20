package main

import (
	"fmt"
	"log"
	"os"

	"github.com/emonev/emonev-base/apps/backend/internal/store"
)

func main() {
	command := "up"
	if len(os.Args) > 1 {
		command = os.Args[1]
	}
	path := os.Getenv("DATABASE_PATH")
	if path == "" {
		path = "./data/emonev.db"
	}
	switch command {
	case "up":
		if err := store.Migrate(path); err != nil {
			log.Fatal(err)
		}
		fmt.Printf("SQLite migration complete: %s\n", path)
	case "status", "version":
		if err := store.Migrate(path); err != nil {
			log.Fatal(err)
		}
		fmt.Printf("SQLite schema version: 1 (%s)\n", path)
	default:
		log.Fatalf("unknown command %q; use up, status, or version", command)
	}
}
