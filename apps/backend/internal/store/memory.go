package store

import (
	"crypto/rand"
	"encoding/hex"
	"sync"
	"time"

	"github.com/emonev/emonev-base/apps/backend/internal/domain"
)

type Memory struct {
	mu         sync.RWMutex
	Budgets    map[string]domain.Budget
	Monitoring map[string]domain.MonitoringItem
	Checklists map[string]domain.Checklist
	Imports    map[string]domain.ImportJob
	Previews   map[string]domain.TransferImpact
	Audit      []domain.AuditEvent
}

func NewMemory() *Memory {
	now := time.Now().UTC()
	bv1 := domain.BudgetVersion{ID: "budget-version-health-1", BudgetID: "budget-health", VersionNumber: 1, Amount: 3_000_000_000, Currency: "IDR", EffectiveAt: "2026-01-01", Reason: "Pagu awal", Source: "EXCEL_IMPORT", CreatedBy: "pimpinan-demo", CreatedAt: now}
	bv2 := domain.BudgetVersion{ID: "budget-version-edu-1", BudgetID: "budget-edu", VersionNumber: 1, Amount: 2_000_000_000, Currency: "IDR", EffectiveAt: "2026-01-01", Reason: "Pagu awal", Source: "EXCEL_IMPORT", CreatedBy: "pimpinan-demo", CreatedAt: now}
	b1 := domain.Budget{ID: "budget-health", OrganizationID: "org-health", FiscalYearID: "fy-2026", ProgramCode: "1.02.01", ActivityCode: "1.02.01.2.01", SubactivityID: "subactivity-health", SubactivityCode: "1.02.01.2.01.01", ActiveVersion: bv1, Versions: []domain.BudgetVersion{bv1}}
	b2 := domain.Budget{ID: "budget-edu", OrganizationID: "org-edu", FiscalYearID: "fy-2026", ProgramCode: "1.01.02", ActivityCode: "1.01.02.2.02", SubactivityID: "subactivity-edu", SubactivityCode: "1.01.02.2.02.01", ActiveVersion: bv2, Versions: []domain.BudgetVersion{bv2}}
	r := domain.Realization{ID: "realization-health-1", MonitoringItemID: "monitor-health", RevisionNumber: 1, Status: "DRAFT", Performance: "65", Financial: 750_000_000, Notes: "Progres layanan triwulan berjalan.", BudgetVersionID: bv1.ID, Version: 1}
	m := domain.MonitoringItem{ID: "monitor-health", SubmissionID: "submission-health", OrganizationID: "org-health", ProgramCode: b1.ProgramCode, ActivityCode: b1.ActivityCode, SubactivityCode: b1.SubactivityCode, IndicatorCode: "IK-001", FiscalYearID: "fy-2026", PeriodID: "period-q2", Required: true, Status: "DRAFT", BudgetVersion: bv1, Realization: r, AllowedActions: []string{"SUBMIT"}}
	return &Memory{Budgets: map[string]domain.Budget{b1.ID: b1, b2.ID: b2}, Monitoring: map[string]domain.MonitoringItem{m.ID: m}, Checklists: map[string]domain.Checklist{}, Imports: map[string]domain.ImportJob{}, Previews: map[string]domain.TransferImpact{}, Audit: []domain.AuditEvent{}}
}

func ID(prefix string) string {
	b := make([]byte, 12)
	_, _ = rand.Read(b)
	return prefix + "-" + hex.EncodeToString(b)
}

func (m *Memory) WithLock(fn func()) { m.mu.Lock(); defer m.mu.Unlock(); fn() }
func (m *Memory) RLock() func()      { m.mu.RLock(); return m.mu.RUnlock }

func (m *Memory) AddAudit(actor, action, entityType, entityID, reason string) {
	m.Audit = append([]domain.AuditEvent{{ID: ID("audit"), OccurredAt: time.Now().UTC(), Actor: actor, Action: action, EntityType: entityType, EntityID: entityID, Reason: reason}}, m.Audit...)
}
