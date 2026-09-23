package store

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"github.com/emonev/emonev-base/apps/backend/internal/domain"
	_ "modernc.org/sqlite"
)

const sqliteMigration = `
CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  applied_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS runtime_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  payload TEXT NOT NULL CHECK (json_valid(payload)),
  updated_at TEXT NOT NULL
);
INSERT OR IGNORE INTO schema_migrations(version, applied_at) VALUES (1, CURRENT_TIMESTAMP);
`

func OpenSQLite(path string) (*Memory, error) {
	if path == "" {
		return nil, errors.New("DATABASE_PATH wajib diisi")
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o750); err != nil {
		return nil, fmt.Errorf("buat direktori database: %w", err)
	}
	db, err := sql.Open("sqlite", path)
	if err != nil {
		return nil, fmt.Errorf("buka sqlite: %w", err)
	}
	db.SetMaxOpenConns(1)
	if err := configureSQLite(db); err != nil {
		_ = db.Close()
		return nil, err
	}
	if err := MigrateDB(db); err != nil {
		_ = db.Close()
		return nil, err
	}

	memory := NewMemory()
	needsPersist := false
	var payload string
	err = db.QueryRow(`SELECT payload FROM runtime_state WHERE id = 1`).Scan(&payload)
	if err == nil {
		var state snapshotState
		if decodeErr := json.Unmarshal([]byte(payload), &state); decodeErr != nil {
			_ = db.Close()
			return nil, fmt.Errorf("decode state sqlite: %w", decodeErr)
		}
		if state.Organizations != nil {
			memory.Organizations = state.Organizations
		}
		if state.MasterRecords != nil {
			memory.MasterRecords = state.MasterRecords
		}
		memory.Budgets, memory.Targets, memory.Monitoring, memory.Checklists, memory.Imports = state.Budgets, state.Targets, state.Monitoring, state.Checklists, state.Imports
		memory.Previews, memory.Audit, memory.Users, memory.Sessions = state.Previews, state.Audit, state.Users, state.Sessions
		if state.ChecklistConfirmations != nil {
			memory.ChecklistConfirmations = state.ChecklistConfirmations
		}
	} else if !errors.Is(err, sql.ErrNoRows) {
		_ = db.Close()
		return nil, fmt.Errorf("baca state sqlite: %w", err)
	}
	if errors.Is(err, sql.ErrNoRows) {
		needsPersist = true
	}
	if memory.ChecklistConfirmations == nil {
		memory.ChecklistConfirmations = map[string]domain.ChecklistConfirmation{}
	}
	if memory.Targets == nil {
		memory.Targets = map[string]domain.Target{}
	}
	for key, user := range memory.Users {
		if len(user.OrganizationScopeIDs) == 0 {
			if user.Role == domain.RoleSatker {
				user.OrganizationScopeIDs = []string{"org-health"}
			} else {
				user.OrganizationScopeIDs = []string{"org-root"}
			}
			memory.Users[key] = user
		}
	}
	for key, item := range memory.Monitoring {
		if item.OperationalVersion < 1 {
			item.OperationalVersion = 1
			memory.Monitoring[key] = item
		}
	}
	for key, job := range memory.Imports {
		if NormalizeLegacyImportApprovals(&job, memory.Organizations, memory.Checklists) {
			memory.Imports[key] = job
			needsPersist = true
		}
	}
	memory.persist = func(state snapshotState) error { return persistSQLite(db, state) }
	memory.close = db.Close
	if needsPersist {
		memory.WithLock(func() {})
	}
	return memory, nil
}

func Migrate(path string) error {
	if path == "" {
		return errors.New("DATABASE_PATH wajib diisi")
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o750); err != nil {
		return err
	}
	db, err := sql.Open("sqlite", path)
	if err != nil {
		return err
	}
	defer db.Close()
	if err := configureSQLite(db); err != nil {
		return err
	}
	return MigrateDB(db)
}

func MigrateDB(db *sql.DB) error {
	if _, err := db.Exec(sqliteMigration); err != nil {
		return fmt.Errorf("migrasi sqlite: %w", err)
	}
	return nil
}

func configureSQLite(db *sql.DB) error {
	for _, statement := range []string{`PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, `PRAGMA busy_timeout = 5000`, `PRAGMA synchronous = NORMAL`} {
		if _, err := db.Exec(statement); err != nil {
			return fmt.Errorf("konfigurasi sqlite: %w", err)
		}
	}
	return db.Ping()
}

func persistSQLite(db *sql.DB, state snapshotState) error {
	payload, err := json.Marshal(state)
	if err != nil {
		return err
	}
	tx, err := db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	_, err = tx.Exec(`INSERT INTO runtime_state(id, payload, updated_at) VALUES(1, ?, ?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload, updated_at=excluded.updated_at`, string(payload), time.Now().UTC().Format(time.RFC3339Nano))
	if err != nil {
		return err
	}
	return tx.Commit()
}
