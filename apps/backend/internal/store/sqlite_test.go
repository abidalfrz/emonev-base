package store

import (
	"path/filepath"
	"testing"
	"time"

	"github.com/emonev/emonev-base/apps/backend/internal/domain"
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

func TestSQLiteRestoresAndPersistsLegacyImportApprovals(t *testing.T) {
	path := filepath.Join(t.TempDir(), "emonev.db")
	first, err := OpenSQLite(path)
	if err != nil {
		t.Fatal(err)
	}
	first.WithLock(func() {
		first.Imports["legacy-import"] = domain.ImportJob{
			ID:             "legacy-import",
			FileName:       "legacy.xlsx",
			Status:         "AWAITING_APPROVAL",
			PreviewVersion: "preview-legacy",
			Sections: []domain.ImportSection{
				{Name: "Struktur", OwnerRole: domain.RoleAdmin, Status: "COMPLETED"},
				{Name: "Target", OwnerRole: domain.RolePimpinan, Status: "AWAITING_APPROVAL"},
				{Name: "Paket", OwnerRole: domain.RoleSatker, Status: "AWAITING_APPROVAL"},
			},
			Approvals: nil,
		}
	})
	if err := first.Close(); err != nil {
		t.Fatal(err)
	}

	second, err := OpenSQLite(path)
	if err != nil {
		t.Fatal(err)
	}
	job := second.Imports["legacy-import"]
	if job.Approvals["ADMIN"] != "COMPLETED" || job.Approvals["PIMPINAN"] != "PENDING" {
		t.Fatalf("approval lama tidak dipulihkan: %#v", job.Approvals)
	}
	if err := second.Close(); err != nil {
		t.Fatal(err)
	}

	third, err := OpenSQLite(path)
	if err != nil {
		t.Fatal(err)
	}
	defer third.Close()
	job = third.Imports["legacy-import"]
	if job.Approvals["ADMIN"] != "COMPLETED" || job.Approvals["PIMPINAN"] != "PENDING" {
		t.Fatalf("approval hasil pemulihan tidak persisten: %#v", job.Approvals)
	}
}

func TestSQLiteRepairsContradictoryPlanningOnlyImport(t *testing.T) {
	path := filepath.Join(t.TempDir(), "emonev.db")
	first, err := OpenSQLite(path)
	if err != nil {
		t.Fatal(err)
	}
	first.WithLock(func() {
		first.Imports["planning-only"] = domain.ImportJob{
			ID:     "planning-only",
			Status: "COMPLETED",
			Approvals: map[string]string{
				"ADMIN":             "COMPLETED",
				"PIMPINAN":          "COMPLETED",
				"SATKER:org-health": "COMPLETED",
			},
			Sections: []domain.ImportSection{
				{Name: "Struktur", OwnerRole: domain.RoleAdmin, Status: "COMPLETED", TotalRows: 1},
				{Name: "Target", OwnerRole: domain.RolePimpinan, Status: "COMPLETED", TotalRows: 1},
				{Name: "Paket", OwnerRole: domain.RoleSatker, Status: "AWAITING_APPROVAL", TotalRows: 0},
			},
			Rows: []domain.ImportRow{{Sheet: "Target", Valid: true, Values: map[string]string{"organization_code": "OPD-001"}}},
		}
	})
	if err := first.Close(); err != nil {
		t.Fatal(err)
	}

	second, err := OpenSQLite(path)
	if err != nil {
		t.Fatal(err)
	}
	defer second.Close()
	job := second.Imports["planning-only"]
	if _, exists := job.Approvals["SATKER:org-health"]; exists {
		t.Fatalf("approval Satker palsu tetap tersimpan: %#v", job.Approvals)
	}
	if job.Status != "COMPLETED" || job.Sections[2].Status != "COMPLETED" {
		t.Fatalf("status hasil repair tidak konsisten: %+v", job)
	}
}
