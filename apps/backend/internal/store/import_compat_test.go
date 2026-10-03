package store

import (
	"testing"

	"github.com/emonev/emonev-base/apps/backend/internal/domain"
)

func TestNormalizeLegacyImportRemovesSpuriousSatkerApprovalFromPlanningRows(t *testing.T) {
	memory := NewMemory()
	job := domain.ImportJob{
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
			{Name: "Realisasi", OwnerRole: domain.RoleSatker, Status: "AWAITING_APPROVAL", TotalRows: 0},
		},
		Rows: []domain.ImportRow{{Sheet: "Target", Valid: true, Values: map[string]string{"organization_code": "OPD-001"}}},
	}

	if !NormalizeLegacyImportApprovals(&job, memory.Organizations, memory.Checklists) {
		t.Fatal("job lama seharusnya dinormalisasi")
	}
	if _, exists := job.Approvals["SATKER:org-health"]; exists {
		t.Fatalf("approval Satker palsu belum dihapus: %#v", job.Approvals)
	}
	if job.Status != "COMPLETED" {
		t.Fatalf("planning-only job status=%s", job.Status)
	}
	for _, section := range job.Sections {
		if section.OwnerRole == domain.RoleSatker && section.Status != "COMPLETED" {
			t.Fatalf("section kosong belum diselesaikan sebagai no-op: %+v", section)
		}
	}
}

func TestNormalizeLegacyImportReopensAssignedSatkerStage(t *testing.T) {
	memory := NewMemory()
	job := domain.ImportJob{
		ID:     "assigned-but-not-processed",
		Status: "COMPLETED",
		Approvals: map[string]string{
			"ADMIN":             "COMPLETED",
			"PIMPINAN":          "COMPLETED",
			"SATKER:org-health": "COMPLETED",
		},
		Sections: []domain.ImportSection{
			{Name: "Struktur", OwnerRole: domain.RoleAdmin, Status: "COMPLETED", TotalRows: 1},
			{Name: "Checklist", OwnerRole: domain.RolePimpinan, Status: "COMPLETED", TotalRows: 1},
			{Name: "Paket", OwnerRole: domain.RoleSatker, Status: "AWAITING_APPROVAL", TotalRows: 1},
		},
		Rows: []domain.ImportRow{{Sheet: "Checklist", Valid: true, Values: map[string]string{"checklist_code": "CHK-LEGACY", "organization_code": "OPD-001"}}},
	}

	if !NormalizeLegacyImportApprovals(&job, memory.Organizations, memory.Checklists) {
		t.Fatal("job lama seharusnya dinormalisasi")
	}
	if job.Approvals["SATKER:org-health"] != "PENDING" {
		t.Fatalf("approval Satker=%#v", job.Approvals)
	}
	if job.Status != "AWAITING_APPROVAL" {
		t.Fatalf("job dengan pekerjaan Satker status=%s", job.Status)
	}
}
