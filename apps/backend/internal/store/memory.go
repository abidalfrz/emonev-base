package store

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"os"
	"strings"
	"sync"
	"time"

	"golang.org/x/crypto/bcrypt"

	"github.com/emonev/emonev-base/apps/backend/internal/domain"
)

type User struct {
	ID                   string      `json:"id"`
	Identifier           string      `json:"identifier"`
	Name                 string      `json:"name"`
	Role                 domain.Role `json:"role"`
	PasswordHash         string      `json:"passwordHash"`
	Active               bool        `json:"active"`
	OrganizationScopeIDs []string    `json:"organizationScopeIds"`
}

type Session struct {
	UserID    string      `json:"userId"`
	Role      domain.Role `json:"role"`
	ExpiresAt time.Time   `json:"expiresAt"`
}

type snapshotState struct {
	Organizations          map[string]domain.Organization          `json:"organizations"`
	MasterRecords          map[string]domain.MasterRecord          `json:"masterRecords"`
	Budgets                map[string]domain.Budget                `json:"budgets"`
	Targets                map[string]domain.Target                `json:"targets"`
	Monitoring             map[string]domain.MonitoringItem        `json:"monitoring"`
	Checklists             map[string]domain.Checklist             `json:"checklists"`
	ChecklistConfirmations map[string]domain.ChecklistConfirmation `json:"checklistConfirmations"`
	Imports                map[string]domain.ImportJob             `json:"imports"`
	Previews               map[string]domain.TransferImpact        `json:"previews"`
	Audit                  []domain.AuditEvent                     `json:"audit"`
	Users                  map[string]User                         `json:"users"`
	Sessions               map[string]Session                      `json:"sessions"`
}

type Memory struct {
	mu                     sync.RWMutex
	Organizations          map[string]domain.Organization
	MasterRecords          map[string]domain.MasterRecord
	Budgets                map[string]domain.Budget
	Targets                map[string]domain.Target
	Monitoring             map[string]domain.MonitoringItem
	Checklists             map[string]domain.Checklist
	ChecklistConfirmations map[string]domain.ChecklistConfirmation
	Imports                map[string]domain.ImportJob
	Previews               map[string]domain.TransferImpact
	Audit                  []domain.AuditEvent
	Users                  map[string]User
	Sessions               map[string]Session
	persist                func(snapshotState) error
	close                  func() error
	lastError              error
}

func NewMemory() *Memory {
	now := time.Now().UTC()
	bv1 := domain.BudgetVersion{ID: "budget-version-health-1", BudgetID: "budget-health", VersionNumber: 1, Amount: 3_000_000_000, Currency: "IDR", EffectiveAt: "2026-01-01", Reason: "Pagu awal", Source: "EXCEL_IMPORT", CreatedBy: "pimpinan-demo", CreatedAt: now}
	bv2 := domain.BudgetVersion{ID: "budget-version-edu-1", BudgetID: "budget-edu", VersionNumber: 1, Amount: 2_000_000_000, Currency: "IDR", EffectiveAt: "2026-01-01", Reason: "Pagu awal", Source: "EXCEL_IMPORT", CreatedBy: "pimpinan-demo", CreatedAt: now}
	b1 := domain.Budget{ID: "budget-health", OrganizationID: "org-health", FiscalYearID: "fy-2026", ProgramCode: "1.02.01", ActivityCode: "1.02.01.2.01", SubactivityID: "subactivity-health", SubactivityCode: "1.02.01.2.01.01", ActiveVersion: bv1, Versions: []domain.BudgetVersion{bv1}}
	b2 := domain.Budget{ID: "budget-edu", OrganizationID: "org-edu", FiscalYearID: "fy-2026", ProgramCode: "1.01.02", ActivityCode: "1.01.02.2.02", SubactivityID: "subactivity-edu", SubactivityCode: "1.01.02.2.02.01", ActiveVersion: bv2, Versions: []domain.BudgetVersion{bv2}}
	r := domain.Realization{ID: "realization-health-1", MonitoringItemID: "monitor-health", RevisionNumber: 1, Status: "DRAFT", Performance: "65", Financial: 750_000_000, Notes: "Progres layanan triwulan berjalan.", BudgetVersionID: bv1.ID, Version: 1}
	m := domain.MonitoringItem{ID: "monitor-health", SubmissionID: "submission-health", OrganizationID: "org-health", ProgramCode: b1.ProgramCode, ActivityCode: b1.ActivityCode, SubactivityCode: b1.SubactivityCode, IndicatorCode: "IK-001", FiscalYearID: "fy-2026", PeriodID: "period-q2", Required: true, Status: "DRAFT", BudgetVersion: bv1, Realization: r, OperationalVersion: 1, AllowedActions: []string{"SUBMIT"}}
	password := os.Getenv("DEMO_PASSWORD")
	if password == "" {
		password = "Demo123!"
	}
	hash, _ := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	users := map[string]User{}
	for _, user := range []User{
		{ID: "user-admin", Identifier: "admin@emonev.local", Name: "Administrator E-Monev", Role: domain.RoleAdmin, Active: true, OrganizationScopeIDs: []string{"org-root"}},
		{ID: "user-pimpinan", Identifier: "pimpinan@emonev.local", Name: "Pimpinan E-Monev", Role: domain.RolePimpinan, Active: true, OrganizationScopeIDs: []string{"org-root"}},
		{ID: "user-satker", Identifier: "satker@emonev.local", Name: "Operator Satker", Role: domain.RoleSatker, Active: true, OrganizationScopeIDs: []string{"org-health"}},
	} {
		user.PasswordHash = string(hash)
		users[user.Identifier] = user
	}
	organizations := map[string]domain.Organization{
		"org-root":   {ID: "org-root", Code: "INST-001", Name: "Pemerintah Kota Nusantara", Label: "Institution", Status: "ACTIVE", UserCount: 4},
		"org-health": {ID: "org-health", Code: "OPD-001", Name: "Dinas Kesehatan", Label: "OPD", ParentID: "org-root", Status: "ACTIVE", UserCount: 12},
		"org-edu":    {ID: "org-edu", Code: "OPD-002", Name: "Dinas Pendidikan", Label: "OPD", ParentID: "org-root", Status: "ACTIVE", UserCount: 10},
		"org-pupr":   {ID: "org-pupr", Code: "OPD-003", Name: "Dinas PUPR", Label: "OPD", ParentID: "org-root", Status: "ACTIVE", UserCount: 9},
		"org-social": {ID: "org-social", Code: "OPD-004", Name: "Dinas Sosial", Label: "OPD", ParentID: "org-root", Status: "ACTIVE", UserCount: 7},
	}
	masters := map[string]domain.MasterRecord{}
	seedMaster := func(record domain.MasterRecord) { masters[record.ID] = record }
	seedMaster(domain.MasterRecord{ID: "program-health", Kind: "PROGRAM", OrganizationID: "org-health", Code: "1.02.01", Name: "Program Pelayanan Kesehatan", Status: "ACTIVE", RowVersion: 1})
	seedMaster(domain.MasterRecord{ID: "activity-health", Kind: "ACTIVITY", OrganizationID: "org-health", ParentID: "program-health", Code: "1.02.01.2.01", Name: "Peningkatan Layanan Kesehatan Dasar", Status: "ACTIVE", RowVersion: 1})
	seedMaster(domain.MasterRecord{ID: "sub-health-01", Kind: "SUBACTIVITY", OrganizationID: "org-health", ParentID: "activity-health", Code: "1.02.01.2.01.01", Name: "Pelayanan Puskesmas", Status: "ACTIVE", RowVersion: 1})
	seedMaster(domain.MasterRecord{ID: "sub-health-02", Kind: "SUBACTIVITY", OrganizationID: "org-health", ParentID: "activity-health", Code: "1.02.01.2.01.02", Name: "Pengadaan Alat Kesehatan", Status: "ACTIVE", RowVersion: 1})
	seedMaster(domain.MasterRecord{ID: "program-edu", Kind: "PROGRAM", OrganizationID: "org-edu", Code: "1.01.02", Name: "Program Pengelolaan Pendidikan", Status: "ACTIVE", RowVersion: 1})
	seedMaster(domain.MasterRecord{ID: "activity-edu", Kind: "ACTIVITY", OrganizationID: "org-edu", ParentID: "program-edu", Code: "1.01.02.2.02", Name: "Pengelolaan Pendidikan Sekolah Dasar", Status: "ACTIVE", RowVersion: 1})
	seedMaster(domain.MasterRecord{ID: "sub-edu-01", Kind: "SUBACTIVITY", OrganizationID: "org-edu", ParentID: "activity-edu", Code: "1.01.02.2.02.01", Name: "Rehabilitasi Ruang Kelas", Status: "ACTIVE", RowVersion: 1})
	seedMaster(domain.MasterRecord{ID: "measure-01", Kind: "MEASURE", OrganizationID: "org-health", ParentID: "sub-health-01", Code: "TM-001", Name: "Mutu layanan Puskesmas", Description: "Kualitas fasilitas dan layanan dasar", Status: "ACTIVE", RowVersion: 1})
	seedMaster(domain.MasterRecord{ID: "measure-02", Kind: "MEASURE", OrganizationID: "org-health", ParentID: "sub-health-02", Code: "TM-002", Name: "Ketersediaan alat kesehatan", Description: "Kesiapan alat kesehatan prioritas", Status: "ACTIVE", RowVersion: 1})
	seedMaster(domain.MasterRecord{ID: "measure-03", Kind: "MEASURE", OrganizationID: "org-edu", ParentID: "sub-edu-01", Code: "TM-003", Name: "Kondisi ruang kelas", Description: "Kelayakan ruang belajar", Status: "ACTIVE", RowVersion: 1})
	seedMaster(domain.MasterRecord{ID: "ind-01", Kind: "INDICATOR", OrganizationID: "org-health", ParentID: "measure-01", Code: "IK-001", Name: "Persentase fasilitas memenuhi standar", Dimension: "PERFORMANCE", Unit: "PCT", Aggregation: "WEIGHTED_AVERAGE", Direction: "HIGHER_IS_BETTER", Status: "ACTIVE", RowVersion: 1})
	seedMaster(domain.MasterRecord{ID: "ind-02", Kind: "INDICATOR", OrganizationID: "org-health", ParentID: "measure-01", Code: "IK-FIN-001", Name: "Persentase penyerapan anggaran", Dimension: "FINANCIAL", Unit: "PCT", Aggregation: "LAST_VALUE", Direction: "HIGHER_IS_BETTER", Status: "ACTIVE", RowVersion: 1})
	seedMaster(domain.MasterRecord{ID: "ind-03", Kind: "INDICATOR", OrganizationID: "org-edu", ParentID: "measure-03", Code: "IK-002", Name: "Persentase ruang kelas berkondisi baik", Dimension: "PERFORMANCE", Unit: "PCT", Aggregation: "WEIGHTED_AVERAGE", Direction: "HIGHER_IS_BETTER", Status: "ACTIVE", RowVersion: 1})
	seedMaster(domain.MasterRecord{ID: "unit-1", Kind: "UNIT", Code: "PCT", Name: "Persen", Status: "ACTIVE", RowVersion: 1})
	seedMaster(domain.MasterRecord{ID: "funding-1", Kind: "FUNDING_SOURCE", Code: "APBD", Name: "Anggaran Pendapatan dan Belanja Daerah", Status: "ACTIVE", RowVersion: 1})
	return &Memory{Organizations: organizations, MasterRecords: masters, Budgets: map[string]domain.Budget{b1.ID: b1, b2.ID: b2}, Targets: map[string]domain.Target{}, Monitoring: map[string]domain.MonitoringItem{m.ID: m}, Checklists: map[string]domain.Checklist{}, ChecklistConfirmations: map[string]domain.ChecklistConfirmation{}, Imports: map[string]domain.ImportJob{}, Previews: map[string]domain.TransferImpact{}, Audit: []domain.AuditEvent{}, Users: users, Sessions: map[string]Session{}}
}

func ID(prefix string) string {
	b := make([]byte, 12)
	_, _ = rand.Read(b)
	return prefix + "-" + hex.EncodeToString(b)
}

func sessionKey(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

func (m *Memory) snapshot() snapshotState {
	return snapshotState{Organizations: m.Organizations, MasterRecords: m.MasterRecords, Budgets: m.Budgets, Targets: m.Targets, Monitoring: m.Monitoring, Checklists: m.Checklists, ChecklistConfirmations: m.ChecklistConfirmations, Imports: m.Imports, Previews: m.Previews, Audit: m.Audit, Users: m.Users, Sessions: m.Sessions}
}

func (m *Memory) UserByID(id string) (User, bool) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	for _, user := range m.Users {
		if user.ID == id {
			return user, true
		}
	}
	return User{}, false
}

func (m *Memory) persistLocked() {
	if m.persist != nil {
		m.lastError = m.persist(m.snapshot())
	}
}

func (m *Memory) WithLock(fn func()) { m.mu.Lock(); defer m.mu.Unlock(); fn(); m.persistLocked() }
func (m *Memory) RLock() func()      { m.mu.RLock(); return m.mu.RUnlock }

func (m *Memory) AddAudit(actor, action, entityType, entityID, reason string) {
	m.Audit = append([]domain.AuditEvent{{ID: ID("audit"), OccurredAt: time.Now().UTC(), Actor: actor, Action: action, EntityType: entityType, EntityID: entityID, Reason: reason}}, m.Audit...)
}

func (m *Memory) Authenticate(identifier, password string) (User, bool) {
	m.mu.RLock()
	user, ok := m.Users[strings.ToLower(strings.TrimSpace(identifier))]
	m.mu.RUnlock()
	if !ok || !user.Active || bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(password)) != nil {
		return User{}, false
	}
	return user, true
}

func (m *Memory) CreateSession(token string, user User, ttl time.Duration) {
	m.WithLock(func() {
		m.Sessions[sessionKey(token)] = Session{UserID: user.ID, Role: user.Role, ExpiresAt: time.Now().UTC().Add(ttl)}
	})
}

func (m *Memory) DeleteSession(token string) {
	m.WithLock(func() { delete(m.Sessions, sessionKey(token)) })
}

func (m *Memory) ResolveSession(token string) (Session, bool) {
	key := sessionKey(token)
	m.mu.RLock()
	session, ok := m.Sessions[key]
	m.mu.RUnlock()
	if !ok || time.Now().UTC().After(session.ExpiresAt) {
		if ok {
			m.DeleteSession(token)
		}
		return Session{}, false
	}
	return session, true
}

func (m *Memory) Health() error {
	m.mu.RLock()
	defer m.mu.RUnlock()
	if m.lastError != nil {
		return m.lastError
	}
	if m.Budgets == nil || m.Users == nil {
		return errors.New("store belum siap")
	}
	return nil
}

func (m *Memory) Close() error {
	if m.close != nil {
		return m.close()
	}
	return nil
}
