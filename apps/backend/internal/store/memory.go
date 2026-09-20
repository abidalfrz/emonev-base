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
	ID           string      `json:"id"`
	Identifier   string      `json:"identifier"`
	Name         string      `json:"name"`
	Role         domain.Role `json:"role"`
	PasswordHash string      `json:"passwordHash"`
	Active       bool        `json:"active"`
}

type Session struct {
	UserID    string      `json:"userId"`
	Role      domain.Role `json:"role"`
	ExpiresAt time.Time   `json:"expiresAt"`
}

type snapshotState struct {
	Budgets    map[string]domain.Budget         `json:"budgets"`
	Monitoring map[string]domain.MonitoringItem `json:"monitoring"`
	Checklists map[string]domain.Checklist      `json:"checklists"`
	Imports    map[string]domain.ImportJob      `json:"imports"`
	Previews   map[string]domain.TransferImpact `json:"previews"`
	Audit      []domain.AuditEvent              `json:"audit"`
	Users      map[string]User                  `json:"users"`
	Sessions   map[string]Session               `json:"sessions"`
}

type Memory struct {
	mu         sync.RWMutex
	Budgets    map[string]domain.Budget
	Monitoring map[string]domain.MonitoringItem
	Checklists map[string]domain.Checklist
	Imports    map[string]domain.ImportJob
	Previews   map[string]domain.TransferImpact
	Audit      []domain.AuditEvent
	Users      map[string]User
	Sessions   map[string]Session
	persist    func(snapshotState) error
	close      func() error
	lastError  error
}

func NewMemory() *Memory {
	now := time.Now().UTC()
	bv1 := domain.BudgetVersion{ID: "budget-version-health-1", BudgetID: "budget-health", VersionNumber: 1, Amount: 3_000_000_000, Currency: "IDR", EffectiveAt: "2026-01-01", Reason: "Pagu awal", Source: "EXCEL_IMPORT", CreatedBy: "pimpinan-demo", CreatedAt: now}
	bv2 := domain.BudgetVersion{ID: "budget-version-edu-1", BudgetID: "budget-edu", VersionNumber: 1, Amount: 2_000_000_000, Currency: "IDR", EffectiveAt: "2026-01-01", Reason: "Pagu awal", Source: "EXCEL_IMPORT", CreatedBy: "pimpinan-demo", CreatedAt: now}
	b1 := domain.Budget{ID: "budget-health", OrganizationID: "org-health", FiscalYearID: "fy-2026", ProgramCode: "1.02.01", ActivityCode: "1.02.01.2.01", SubactivityID: "subactivity-health", SubactivityCode: "1.02.01.2.01.01", ActiveVersion: bv1, Versions: []domain.BudgetVersion{bv1}}
	b2 := domain.Budget{ID: "budget-edu", OrganizationID: "org-edu", FiscalYearID: "fy-2026", ProgramCode: "1.01.02", ActivityCode: "1.01.02.2.02", SubactivityID: "subactivity-edu", SubactivityCode: "1.01.02.2.02.01", ActiveVersion: bv2, Versions: []domain.BudgetVersion{bv2}}
	r := domain.Realization{ID: "realization-health-1", MonitoringItemID: "monitor-health", RevisionNumber: 1, Status: "DRAFT", Performance: "65", Financial: 750_000_000, Notes: "Progres layanan triwulan berjalan.", BudgetVersionID: bv1.ID, Version: 1}
	m := domain.MonitoringItem{ID: "monitor-health", SubmissionID: "submission-health", OrganizationID: "org-health", ProgramCode: b1.ProgramCode, ActivityCode: b1.ActivityCode, SubactivityCode: b1.SubactivityCode, IndicatorCode: "IK-001", FiscalYearID: "fy-2026", PeriodID: "period-q2", Required: true, Status: "DRAFT", BudgetVersion: bv1, Realization: r, AllowedActions: []string{"SUBMIT"}}
	password := os.Getenv("DEMO_PASSWORD")
	if password == "" {
		password = "Demo123!"
	}
	hash, _ := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	users := map[string]User{}
	for _, user := range []User{
		{ID: "user-admin", Identifier: "admin@emonev.local", Name: "Administrator E-Monev", Role: domain.RoleAdmin, Active: true},
		{ID: "user-pimpinan", Identifier: "pimpinan@emonev.local", Name: "Pimpinan E-Monev", Role: domain.RolePimpinan, Active: true},
		{ID: "user-satker", Identifier: "satker@emonev.local", Name: "Operator Satker", Role: domain.RoleSatker, Active: true},
	} {
		user.PasswordHash = string(hash)
		users[user.Identifier] = user
	}
	return &Memory{Budgets: map[string]domain.Budget{b1.ID: b1, b2.ID: b2}, Monitoring: map[string]domain.MonitoringItem{m.ID: m}, Checklists: map[string]domain.Checklist{}, Imports: map[string]domain.ImportJob{}, Previews: map[string]domain.TransferImpact{}, Audit: []domain.AuditEvent{}, Users: users, Sessions: map[string]Session{}}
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
	return snapshotState{Budgets: m.Budgets, Monitoring: m.Monitoring, Checklists: m.Checklists, Imports: m.Imports, Previews: m.Previews, Audit: m.Audit, Users: m.Users, Sessions: m.Sessions}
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
