package store

import (
	"path/filepath"
	"testing"
	"time"
)

func TestSQLitePersistsStateAndSession(t *testing.T) {
	t.Setenv("DEMO_PASSWORD", "test-password")
	path := filepath.Join(t.TempDir(), "emonev.db")
	first, err := OpenSQLite(path)
	if err != nil {
		t.Fatal(err)
	}
	first.WithLock(func() {
		budget := first.Budgets["budget-health"]
		budget.ActiveVersion.Amount = 42
		first.Budgets[budget.ID] = budget
	})
	user, ok := first.Authenticate("admin@emonev.local", "test-password")
	if !ok {
		t.Fatal("demo user cannot authenticate")
	}
	first.CreateSession("secret-token", user, time.Hour)
	if err := first.Close(); err != nil {
		t.Fatal(err)
	}

	second, err := OpenSQLite(path)
	if err != nil {
		t.Fatal(err)
	}
	defer second.Close()
	if got := second.Budgets["budget-health"].ActiveVersion.Amount; got != 42 {
		t.Fatalf("amount=%d", got)
	}
	if session, ok := second.ResolveSession("secret-token"); !ok || session.UserID != user.ID {
		t.Fatal("session did not survive restart")
	}
}
