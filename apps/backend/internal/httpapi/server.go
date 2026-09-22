package httpapi

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/emonev/emonev-base/apps/backend/internal/domain"
	"github.com/emonev/emonev-base/apps/backend/internal/store"
)

type Server struct {
	store *store.Memory
}

type envelope struct {
	Data  any       `json:"data,omitempty"`
	Meta  any       `json:"meta,omitempty"`
	Error *apiError `json:"error,omitempty"`
}

type apiError struct {
	Code    string `json:"code"`
	Message string `json:"message"`
	Details any    `json:"details,omitempty"`
}

func New(memory *store.Memory) http.Handler {
	s := &Server{store: memory}
	return s.middleware(http.HandlerFunc(s.route))
}

func (s *Server) middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.Header().Set("X-Request-ID", store.ID("request"))
		origin := os.Getenv("FRONTEND_ORIGIN")
		if origin == "" {
			origin = "http://localhost:3000"
		}
		if r.Header.Get("Origin") == origin {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Vary", "Origin")
		}
		w.Header().Set("Access-Control-Allow-Credentials", "true")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Token, Idempotency-Key")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Expose-Headers", "Content-Disposition, X-Request-ID, X-CSRF-Token")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Server) route(w http.ResponseWriter, r *http.Request) {
	path := strings.TrimSuffix(r.URL.Path, "/")
	if path == "" {
		path = "/"
	}
	if (path == "/health" || path == "/health/ready") && r.Method == http.MethodGet {
		if err := s.store.Health(); err != nil {
			s.fail(w, http.StatusServiceUnavailable, "STORE_NOT_READY", err.Error(), nil)
			return
		}
		s.ok(w, map[string]string{"status": "ok"})
		return
	}
	if path == "/health/live" && r.Method == http.MethodGet {
		s.ok(w, map[string]string{"status": "ok"})
		return
	}
	if path == "/api/v1/auth/login" && r.Method == http.MethodPost {
		s.login(w, r)
		return
	}
	if path == "/api/v1/institution/public-config" && r.Method == http.MethodGet {
		s.ok(w, map[string]any{"applicationName": "E-Monev", "agencyName": "Pemerintah Daerah", "timezone": "Asia/Jakarta"})
		return
	}
	role, actor, authenticated := s.identity(r)
	if !authenticated {
		s.fail(w, http.StatusUnauthorized, "AUTHENTICATION_REQUIRED", "Silakan login untuk melanjutkan.", nil)
		return
	}
	if path == "/api/v1/auth/logout" && r.Method == http.MethodPost {
		s.logout(w, r)
		return
	}
	if path == "/api/v1/auth/me" && r.Method == http.MethodGet {
		s.ok(w, map[string]any{"id": actor, "role": role, "organizationScopes": []string{"org-root"}})
		return
	}

	switch {
	case path == "/api/v1/admin/master-data":
		s.masterData(w, r, role, actor)
	case path == "/api/v1/admin/import-templates/full" && r.Method == http.MethodGet:
		s.template(w, role)
	case path == "/api/v1/admin/imports" && r.Method == http.MethodPost:
		s.uploadImport(w, r, role, actor)
	case strings.HasPrefix(path, "/api/v1/admin/imports/"):
		s.adminImport(w, r, role, actor, strings.TrimPrefix(path, "/api/v1/admin/imports/"))
	case strings.HasPrefix(path, "/api/v1/imports/"):
		s.importSections(w, r, role, actor, strings.TrimPrefix(path, "/api/v1/imports/"))
	case strings.HasPrefix(path, "/api/v1/pimpinan/imports/"):
		s.ownerImport(w, r, role, actor, strings.TrimPrefix(path, "/api/v1/pimpinan/imports/"), domain.RolePimpinan)
	case strings.HasPrefix(path, "/api/v1/satker/imports/"):
		s.ownerImport(w, r, role, actor, strings.TrimPrefix(path, "/api/v1/satker/imports/"), domain.RoleSatker)
	case path == "/api/v1/pimpinan/budgets":
		s.budgets(w, r, role, actor)
	case strings.HasPrefix(path, "/api/v1/pimpinan/budgets/"):
		s.budgetDetail(w, r, role, actor, strings.TrimPrefix(path, "/api/v1/pimpinan/budgets/"))
	case path == "/api/v1/pimpinan/checklists":
		s.checklists(w, r, role, actor)
	case strings.HasPrefix(path, "/api/v1/pimpinan/checklists/"):
		s.checklistDetail(w, r, role, actor, strings.TrimPrefix(path, "/api/v1/pimpinan/checklists/"))
	case path == "/api/v1/pimpinan/budget-transfers/preview" && r.Method == http.MethodPost:
		s.previewTransfer(w, r, role)
	case path == "/api/v1/pimpinan/budget-transfers/confirm" && r.Method == http.MethodPost:
		s.confirmTransfer(w, r, role, actor)
	case path == "/api/v1/monitoring-items" && r.Method == http.MethodGet:
		s.listMonitoring(w, r, role)
	case strings.HasPrefix(path, "/api/v1/monitoring-items/"):
		s.monitoringDetail(w, r, role, actor, strings.TrimPrefix(path, "/api/v1/monitoring-items/"))
	case strings.HasPrefix(path, "/api/v1/submissions/"):
		s.submissionAction(w, r, role, actor, strings.TrimPrefix(path, "/api/v1/submissions/"))
	case path == "/api/v1/admin/audit-events" && r.Method == http.MethodGet:
		if role != domain.RoleAdmin {
			s.forbidden(w)
			return
		}
		defer s.store.RLock()()
		s.ok(w, s.store.Audit)
	case path == "/api/v1/planning/tree" && r.Method == http.MethodGet:
		s.planningTree(w)
	default:
		s.fail(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Endpoint tidak ditemukan.", nil)
	}
}

func (s *Server) login(w http.ResponseWriter, r *http.Request) {
	var input struct {
		Identifier string `json:"identifier"`
		Password   string `json:"password"`
	}
	if json.NewDecoder(r.Body).Decode(&input) != nil {
		s.fail(w, http.StatusUnauthorized, "INVALID_CREDENTIALS", "Identifier atau password tidak valid.", nil)
		return
	}
	user, ok := s.store.Authenticate(input.Identifier, input.Password)
	if !ok {
		s.fail(w, http.StatusUnauthorized, "INVALID_CREDENTIALS", "Identifier atau password tidak valid.", nil)
		return
	}
	token := randomToken()
	ttl := 8 * time.Hour
	if raw := os.Getenv("SESSION_TTL"); raw != "" {
		if parsed, err := time.ParseDuration(raw); err == nil {
			ttl = parsed
		}
	}
	s.store.CreateSession(token, user, ttl)
	secure := strings.EqualFold(os.Getenv("SESSION_COOKIE_SECURE"), "true")
	cookieName := os.Getenv("SESSION_COOKIE_NAME")
	if cookieName == "" {
		cookieName = "emonev_session"
	}
	http.SetCookie(w, &http.Cookie{Name: cookieName, Value: token, Path: "/", HttpOnly: true, Secure: secure, SameSite: http.SameSiteLaxMode, MaxAge: int(ttl.Seconds())})
	w.Header().Set("X-CSRF-Token", token)
	s.ok(w, map[string]any{"id": user.ID, "role": user.Role, "name": user.Name})
}

func (s *Server) logout(w http.ResponseWriter, r *http.Request) {
	cookieName := os.Getenv("SESSION_COOKIE_NAME")
	if cookieName == "" {
		cookieName = "emonev_session"
	}
	if c, e := r.Cookie(cookieName); e == nil {
		s.store.DeleteSession(c.Value)
	}
	http.SetCookie(w, &http.Cookie{Name: cookieName, Value: "", Path: "/", MaxAge: -1})
	s.ok(w, map[string]bool{"loggedOut": true})
}
func (s *Server) identity(r *http.Request) (domain.Role, string, bool) {
	cookieName := os.Getenv("SESSION_COOKIE_NAME")
	if cookieName == "" {
		cookieName = "emonev_session"
	}
	c, e := r.Cookie(cookieName)
	if e != nil {
		return "", "", false
	}
	session, ok := s.store.ResolveSession(c.Value)
	return session.Role, session.UserID, ok
}

func (s *Server) template(w http.ResponseWriter, role domain.Role) {
	if role != domain.RoleAdmin {
		s.forbidden(w)
		return
	}
	path := os.Getenv("IMPORT_TEMPLATE_PATH")
	if path == "" {
		path = "../../outputs/e-monev-implementation/e-monev-import-template.xlsx"
	}
	file, err := os.Open(filepath.Clean(path))
	if err != nil {
		s.fail(w, http.StatusNotFound, "TEMPLATE_NOT_FOUND", "Template belum dibuat. Jalankan generator workbook proyek.", nil)
		return
	}
	defer file.Close()
	w.Header().Set("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
	w.Header().Set("Content-Disposition", `attachment; filename="e-monev-import-template.xlsx"`)
	_, _ = io.Copy(w, file)
}

func (s *Server) masterData(w http.ResponseWriter, r *http.Request, role domain.Role, actor string) {
	if role != domain.RoleAdmin && !(role == domain.RolePimpinan && r.Method == http.MethodGet) {
		s.forbidden(w)
		return
	}
	if r.Method == http.MethodPost {
		var input domain.MasterRecord
		if json.NewDecoder(r.Body).Decode(&input) != nil || strings.TrimSpace(input.Code) == "" || strings.TrimSpace(input.Name) == "" {
			s.fail(w, 422, "VALIDATION_FAILED", "Kode dan nama master data wajib diisi.", nil)
			return
		}
		allowed := map[string]string{"PROGRAM": "", "ACTIVITY": "PROGRAM", "SUBACTIVITY": "ACTIVITY", "MEASURE": "SUBACTIVITY", "INDICATOR": "MEASURE", "UNIT": "", "FUNDING_SOURCE": ""}
		expectedParent, ok := allowed[input.Kind]
		if !ok {
			s.fail(w, 422, "VALIDATION_FAILED", "Jenis master data tidak valid.", nil)
			return
		}
		unlock := s.store.RLock()
		if expectedParent != "" {
			parent, exists := s.store.MasterRecords[input.ParentID]
			if !exists || parent.Kind != expectedParent || parent.OrganizationID != input.OrganizationID {
				unlock()
				s.fail(w, 422, "VALIDATION_FAILED", "Data induk tidak sesuai dengan hierarki atau OPD.", nil)
				return
			}
		}
		if input.Kind != "UNIT" && input.Kind != "FUNDING_SOURCE" {
			organization, exists := s.store.Organizations[input.OrganizationID]
			if !exists || organization.Label != "OPD" || organization.Status != "ACTIVE" {
				unlock()
				s.fail(w, 422, "ORGANIZATION_SCOPE_DENIED", "Pilih OPD aktif.", nil)
				return
			}
		}
		duplicate := masterByKey(s.store.MasterRecords, input.Kind, input.OrganizationID, input.ParentID, input.Code) != nil
		unlock()
		if duplicate {
			s.fail(w, 409, "DUPLICATE_RESOURCE", "Kode sudah digunakan pada scope master data tersebut.", nil)
			return
		}
		input.ID, input.Code, input.Name, input.Status, input.RowVersion = store.ID(strings.ToLower(input.Kind)), strings.TrimSpace(input.Code), strings.TrimSpace(input.Name), "ACTIVE", 1
		created := false
		s.store.WithLock(func() {
			if masterByKey(s.store.MasterRecords, input.Kind, input.OrganizationID, input.ParentID, input.Code) == nil {
				s.store.MasterRecords[input.ID] = input
				s.store.AddAudit(actor, "MASTER_DATA_CREATED", input.Kind, input.ID, "")
				created = true
			}
		})
		if !created {
			s.fail(w, 409, "DUPLICATE_RESOURCE", "Kode sudah digunakan pada scope master data tersebut.", nil)
			return
		}
		s.write(w, http.StatusCreated, envelope{Data: input})
		return
	}
	if r.Method != http.MethodGet {
		s.fail(w, 404, "RESOURCE_NOT_FOUND", "Endpoint tidak ditemukan.", nil)
		return
	}
	defer s.store.RLock()()
	organizations := make([]domain.Organization, 0, len(s.store.Organizations))
	for _, item := range s.store.Organizations {
		organizations = append(organizations, item)
	}
	masters := make([]domain.MasterRecord, 0, len(s.store.MasterRecords))
	for _, item := range s.store.MasterRecords {
		masters = append(masters, item)
	}
	s.ok(w, map[string]any{"organizations": organizations, "masterRecords": masters})
}

func (s *Server) uploadImport(w http.ResponseWriter, r *http.Request, role domain.Role, actor string) {
	if role != domain.RoleAdmin {
		s.forbidden(w)
		return
	}
	if err := r.ParseMultipartForm(32 << 20); err != nil {
		s.fail(w, 422, "VALIDATION_FAILED", "Multipart import tidak valid.", nil)
		return
	}
	file, header, err := r.FormFile("file")
	if err != nil {
		s.fail(w, 422, "VALIDATION_FAILED", "File XLSX wajib diunggah.", nil)
		return
	}
	defer file.Close()
	resourceType := r.FormValue("resourceType")
	if resourceType != "FULL_WORKBOOK" {
		s.fail(w, 422, "VALIDATION_FAILED", "Import saat ini hanya mendukung FULL_WORKBOOK.", nil)
		return
	}
	if !strings.HasSuffix(strings.ToLower(header.Filename), ".xlsx") {
		s.fail(w, 422, "VALIDATION_FAILED", "File import harus berformat XLSX.", nil)
		return
	}
	data, err := io.ReadAll(io.LimitReader(file, 32<<20))
	if err != nil {
		s.fail(w, 422, "VALIDATION_FAILED", "File tidak dapat dibaca.", nil)
		return
	}
	unlock := s.store.RLock()
	organizations := make(map[string]domain.Organization, len(s.store.Organizations))
	masters := make(map[string]domain.MasterRecord, len(s.store.MasterRecords))
	for id, item := range s.store.Organizations {
		organizations[id] = item
	}
	for id, item := range s.store.MasterRecords {
		masters[id] = item
	}
	unlock()
	sections, rows, validationErr := parseAndValidateMasterWorkbook(data, organizations, masters)
	totalRows, validRows, errorRows := 0, 0, 0
	for _, section := range sections {
		totalRows += section.TotalRows
		validRows += section.ValidRows
		errorRows += section.ErrorRows
	}
	sum := sha256.Sum256(data)
	job := domain.ImportJob{ID: store.ID("import"), ResourceType: resourceType, FileName: header.Filename, Checksum: hex.EncodeToString(sum[:]), Status: "READY_FOR_PREVIEW", TotalRows: totalRows, ValidRows: validRows, ErrorRows: errorRows, PreviewVersion: store.ID("preview"), Sections: sections, Rows: rows, CreatedBy: actor, CreatedAt: time.Now().UTC()}
	if validationErr != nil {
		job.Status = "FAILED"
	}
	s.store.WithLock(func() {
		s.store.Imports[job.ID] = job
		s.store.AddAudit(actor, "IMPORT_UPLOADED", "ImportJob", job.ID, "")
	})
	status := http.StatusAccepted
	if validationErr != nil {
		status = http.StatusUnprocessableEntity
	}
	s.write(w, status, envelope{Data: job, Meta: map[string]any{"requestId": w.Header().Get("X-Request-ID")}})
}

func (s *Server) adminImport(w http.ResponseWriter, r *http.Request, role domain.Role, actor, tail string) {
	if role != domain.RoleAdmin {
		s.forbidden(w)
		return
	}
	parts := strings.Split(tail, "/")
	id := parts[0]
	s.store.WithLock(func() {})
	job, ok := s.store.Imports[id]
	if !ok {
		s.fail(w, 404, "RESOURCE_NOT_FOUND", "Import tidak ditemukan.", nil)
		return
	}
	if len(parts) == 1 && r.Method == http.MethodGet {
		s.ok(w, job)
		return
	}
	if len(parts) == 2 && parts[1] == "preview" && r.Method == http.MethodGet {
		s.ok(w, job.Rows)
		return
	}
	if len(parts) == 2 && parts[1] == "confirm" && r.Method == http.MethodPost {
		var input struct {
			PreviewVersion string `json:"previewVersion"`
		}
		_ = json.NewDecoder(r.Body).Decode(&input)
		if input.PreviewVersion != job.PreviewVersion {
			s.fail(w, 409, "CONCURRENCY_CONFLICT", "Preview import telah berubah.", nil)
			return
		}
		if job.Status != "READY_FOR_PREVIEW" {
			s.fail(w, 422, "VALIDATION_FAILED", "Import tidak siap dikonfirmasi.", nil)
			return
		}
		for _, section := range job.Sections {
			if section.OwnerRole == domain.RoleAdmin && section.ErrorRows > 0 {
				s.fail(w, 422, "VALIDATION_FAILED", "Perbaiki seluruh error master data sebelum konfirmasi.", section.Errors)
				return
			}
		}
		var commitErr error
		s.store.WithLock(func() {
			working := make(map[string]domain.MasterRecord, len(s.store.MasterRecords))
			for masterID, record := range s.store.MasterRecords {
				working[masterID] = record
			}
			_, _, _, err := commitMasterRows(job.Rows, s.store.Organizations, working)
			if err != nil {
				commitErr = err
				return
			}
			s.store.MasterRecords = working
			for i := range job.Sections {
				if job.Sections[i].OwnerRole == domain.RoleAdmin {
					job.Sections[i].Status = "COMPLETED"
				} else {
					job.Sections[i].Status = "AWAITING_APPROVAL"
				}
			}
			job.Status = "AWAITING_APPROVAL"
			s.store.Imports[id] = job
			s.store.AddAudit(actor, "IMPORT_CONFIRMED", "ImportJob", id, "Master data Admin dikomit")
		})
		if commitErr != nil {
			s.fail(w, 409, "CONCURRENCY_CONFLICT", commitErr.Error(), nil)
			return
		}
		s.write(w, 202, envelope{Data: job})
		return
	}
	s.fail(w, 404, "RESOURCE_NOT_FOUND", "Aksi import tidak ditemukan.", nil)
}

func (s *Server) importSections(w http.ResponseWriter, r *http.Request, role domain.Role, actor, tail string) {
	parts := strings.Split(tail, "/")
	id := parts[0]
	job, ok := s.store.Imports[id]
	if !ok {
		s.fail(w, 404, "RESOURCE_NOT_FOUND", "Import tidak ditemukan.", nil)
		return
	}
	if len(parts) == 2 && parts[1] == "sections" && r.Method == http.MethodGet {
		s.ok(w, job.Sections)
		return
	}
	s.fail(w, 404, "RESOURCE_NOT_FOUND", "Aksi section tidak ditemukan.", nil)
	_ = role
	_ = actor
}

func (s *Server) ownerImport(w http.ResponseWriter, r *http.Request, role domain.Role, actor, tail string, expected domain.Role) {
	if role != expected {
		s.forbidden(w)
		return
	}
	parts := strings.Split(tail, "/")
	if len(parts) != 2 || parts[1] != "approve" || r.Method != http.MethodPost {
		s.fail(w, 404, "RESOURCE_NOT_FOUND", "Aksi approval tidak ditemukan.", nil)
		return
	}
	id := parts[0]
	job, ok := s.store.Imports[id]
	if !ok {
		s.fail(w, 404, "RESOURCE_NOT_FOUND", "Import tidak ditemukan.", nil)
		return
	}
	allDone := true
	for i := range job.Sections {
		if job.Sections[i].OwnerRole == role {
			job.Sections[i].Status = "COMPLETED"
		}
		if job.Sections[i].Status != "COMPLETED" {
			allDone = false
		}
	}
	if allDone {
		job.Status = "COMPLETED"
	}
	s.store.WithLock(func() {
		s.store.Imports[id] = job
		s.store.AddAudit(actor, "IMPORT_SECTION_APPROVED", "ImportJob", id, string(role))
	})
	s.ok(w, job)
}

func (s *Server) budgets(w http.ResponseWriter, r *http.Request, role domain.Role, actor string) {
	if role != domain.RolePimpinan {
		s.forbidden(w)
		return
	}
	if r.Method == http.MethodGet {
		defer s.store.RLock()()
		rows := make([]domain.Budget, 0, len(s.store.Budgets))
		for _, b := range s.store.Budgets {
			rows = append(rows, b)
		}
		s.ok(w, rows)
		return
	}
	if r.Method == http.MethodPost {
		var b domain.Budget
		if json.NewDecoder(r.Body).Decode(&b) != nil || b.SubactivityID == "" {
			s.fail(w, 422, "VALIDATION_FAILED", "Pagu wajib menunjuk Subkegiatan.", nil)
			return
		}
		b.ID = store.ID("budget")
		b.ActiveVersion.ID = store.ID("budget-version")
		b.ActiveVersion.BudgetID = b.ID
		b.ActiveVersion.VersionNumber = 1
		b.ActiveVersion.Currency = "IDR"
		b.ActiveVersion.CreatedAt = time.Now().UTC()
		b.ActiveVersion.CreatedBy = actor
		b.Versions = []domain.BudgetVersion{b.ActiveVersion}
		s.store.WithLock(func() {
			s.store.Budgets[b.ID] = b
			s.store.AddAudit(actor, "BUDGET_CREATED", "Budget", b.ID, b.ActiveVersion.Reason)
		})
		s.write(w, 201, envelope{Data: b})
		return
	}
	s.fail(w, 405, "METHOD_NOT_ALLOWED", "Method tidak didukung.", nil)
}

func (s *Server) budgetDetail(w http.ResponseWriter, r *http.Request, role domain.Role, actor, tail string) {
	if role != domain.RolePimpinan {
		s.forbidden(w)
		return
	}
	parts := strings.Split(tail, "/")
	id := parts[0]
	b, ok := s.store.Budgets[id]
	if !ok {
		s.fail(w, 404, "RESOURCE_NOT_FOUND", "Pagu tidak ditemukan.", nil)
		return
	}
	if len(parts) == 2 && parts[1] == "versions" && r.Method == http.MethodGet {
		s.ok(w, b.Versions)
		return
	}
	if len(parts) == 2 && parts[1] == "revisions" && r.Method == http.MethodPost {
		var in struct {
			ExpectedVersionNumber int    `json:"expectedVersionNumber"`
			Amount                int64  `json:"amount"`
			EffectiveAt           string `json:"effectiveAt"`
			Reason                string `json:"reason"`
		}
		if json.NewDecoder(r.Body).Decode(&in) != nil || in.Amount < 0 {
			s.fail(w, 422, "VALIDATION_FAILED", "Revisi Pagu tidak valid.", nil)
			return
		}
		if in.ExpectedVersionNumber != b.ActiveVersion.VersionNumber {
			s.fail(w, 409, "CONCURRENCY_CONFLICT", "Versi Pagu telah berubah.", nil)
			return
		}
		prev := b.ActiveVersion.ID
		next := domain.BudgetVersion{ID: store.ID("budget-version"), BudgetID: b.ID, PreviousVersionID: &prev, VersionNumber: b.ActiveVersion.VersionNumber + 1, Amount: in.Amount, Currency: "IDR", EffectiveAt: in.EffectiveAt, Reason: in.Reason, Source: "WEB", CreatedBy: actor, CreatedAt: time.Now().UTC()}
		b.ActiveVersion = next
		b.Versions = append(b.Versions, next)
		s.store.WithLock(func() { s.store.Budgets[id] = b; s.store.AddAudit(actor, "BUDGET_REVISED", "Budget", id, in.Reason) })
		s.write(w, 201, envelope{Data: next})
		return
	}
	s.fail(w, 404, "RESOURCE_NOT_FOUND", "Aksi Pagu tidak ditemukan.", nil)
}

func (s *Server) checklists(w http.ResponseWriter, r *http.Request, role domain.Role, actor string) {
	if role != domain.RolePimpinan {
		s.forbidden(w)
		return
	}
	if r.Method == http.MethodGet {
		defer s.store.RLock()()
		rows := []domain.Checklist{}
		for _, v := range s.store.Checklists {
			rows = append(rows, v)
		}
		s.ok(w, rows)
		return
	}
	if r.Method == http.MethodPost {
		var c domain.Checklist
		if json.NewDecoder(r.Body).Decode(&c) != nil || c.Code == "" || c.PeriodID == "" {
			s.fail(w, 422, "VALIDATION_FAILED", "Checklist tidak valid.", nil)
			return
		}
		c.ID = store.ID("checklist")
		c.Status = "DRAFT"
		c.Version = 1
		for i := range c.Items {
			c.Items[i].ID = store.ID("checklist-item")
		}
		s.store.WithLock(func() {
			s.store.Checklists[c.ID] = c
			s.store.AddAudit(actor, "CHECKLIST_CREATED", "Checklist", c.ID, "")
		})
		s.write(w, 201, envelope{Data: c})
		return
	}
	s.fail(w, 405, "METHOD_NOT_ALLOWED", "Method tidak didukung.", nil)
}
func (s *Server) checklistDetail(w http.ResponseWriter, r *http.Request, role domain.Role, actor, tail string) {
	if role != domain.RolePimpinan {
		s.forbidden(w)
		return
	}
	parts := strings.Split(tail, "/")
	c, ok := s.store.Checklists[parts[0]]
	if !ok {
		s.fail(w, 404, "RESOURCE_NOT_FOUND", "Checklist tidak ditemukan.", nil)
		return
	}
	if len(parts) == 2 && parts[1] == "publish" && r.Method == http.MethodPost {
		if len(c.Items) == 0 {
			s.fail(w, 422, "VALIDATION_FAILED", "Checklist minimal memiliki satu item.", nil)
			return
		}
		c.Status = "PUBLISHED"
		c.Version++
		s.store.WithLock(func() {
			s.store.Checklists[c.ID] = c
			s.store.AddAudit(actor, "CHECKLIST_PUBLISHED", "Checklist", c.ID, "")
		})
		s.ok(w, c)
		return
	}
	s.fail(w, 404, "RESOURCE_NOT_FOUND", "Aksi Checklist tidak ditemukan.", nil)
}

func (s *Server) listMonitoring(w http.ResponseWriter, r *http.Request, role domain.Role) {
	defer s.store.RLock()()
	rows := []map[string]any{}
	for _, v := range s.store.Monitoring {
		if role == domain.RoleSatker && v.OrganizationID != "org-health" {
			continue
		}
		rows = append(rows, map[string]any{"item": v, "worklistState": domain.DeriveWorklistState(v), "remainingBudget": domain.RemainingBudget(v)})
	}
	s.ok(w, rows)
}

func (s *Server) monitoringDetail(w http.ResponseWriter, r *http.Request, role domain.Role, actor, tail string) {
	parts := strings.Split(tail, "/")
	id := parts[0]
	item, ok := s.store.Monitoring[id]
	if !ok {
		s.fail(w, 404, "RESOURCE_NOT_FOUND", "Monitoring Item tidak ditemukan.", nil)
		return
	}
	if role == domain.RoleSatker && item.OrganizationID != "org-health" {
		s.forbidden(w)
		return
	}
	if len(parts) == 1 && r.Method == http.MethodGet {
		s.ok(w, map[string]any{"item": item, "remainingBudget": domain.RemainingBudget(item)})
		return
	}
	if len(parts) == 2 && parts[1] == "realization-draft" && r.Method == http.MethodPut {
		s.saveDraft(w, r, role, actor, item)
		return
	}
	if len(parts) == 2 && parts[1] == "packages" {
		s.packages(w, r, role, actor, item)
		return
	}
	if len(parts) >= 4 && parts[1] == "packages" && parts[3] == "offers" {
		s.offers(w, r, role, actor, item, parts[2])
		return
	}
	s.fail(w, 404, "RESOURCE_NOT_FOUND", "Aksi Monitoring Item tidak ditemukan.", nil)
}

func (s *Server) saveDraft(w http.ResponseWriter, r *http.Request, role domain.Role, actor string, item domain.MonitoringItem) {
	if role != domain.RoleSatker {
		s.forbidden(w)
		return
	}
	if item.Status != "DRAFT" && item.Status != "REVISION_REQUESTED" {
		s.fail(w, 409, "WORKFLOW_TRANSITION_NOT_ALLOWED", "Realisasi tidak dapat diubah pada status ini.", nil)
		return
	}
	var in struct {
		Version           int    `json:"version"`
		FinancialActual   int64  `json:"financialActual"`
		PerformanceActual string `json:"performanceActual"`
		Notes             string `json:"notes"`
		Cause             string `json:"cause"`
		FollowUpPlan      string `json:"followUpPlan"`
	}
	if json.NewDecoder(r.Body).Decode(&in) != nil {
		s.fail(w, 422, "VALIDATION_FAILED", "Payload Realisasi tidak valid.", nil)
		return
	}
	if in.Version != item.Realization.Version {
		s.fail(w, 409, "CONCURRENCY_CONFLICT", "Realisasi telah berubah.", nil)
		return
	}
	if err := domain.ValidateRealization(item, in.FinancialActual); err != nil {
		s.fail(w, 422, "VALIDATION_FAILED", err.Error(), nil)
		return
	}
	item.Realization.Financial = in.FinancialActual
	item.Realization.Performance = in.PerformanceActual
	item.Realization.Notes = in.Notes
	item.Realization.Cause = in.Cause
	item.Realization.FollowUpPlan = in.FollowUpPlan
	item.Realization.Version++
	s.store.WithLock(func() {
		s.store.Monitoring[item.ID] = item
		s.store.AddAudit(actor, "REALIZATION_DRAFT_SAVED", "Realization", item.Realization.ID, "")
	})
	s.ok(w, item)
}

func (s *Server) packages(w http.ResponseWriter, r *http.Request, role domain.Role, actor string, item domain.MonitoringItem) {
	if r.Method == http.MethodGet {
		s.ok(w, item.Packages)
		return
	}
	if role != domain.RoleSatker {
		s.forbidden(w)
		return
	}
	var p domain.ProcurementPackage
	if json.NewDecoder(r.Body).Decode(&p) != nil || p.Code == "" {
		s.fail(w, 422, "VALIDATION_FAILED", "Paket tidak valid.", nil)
		return
	}
	if err := domain.ValidatePackage(item, p.HPS); err != nil {
		s.fail(w, 422, "VALIDATION_FAILED", err.Error(), nil)
		return
	}
	p.ID = store.ID("package")
	p.MonitoringItemID = item.ID
	p.Version = 1
	item.Packages = append(item.Packages, p)
	s.store.WithLock(func() {
		s.store.Monitoring[item.ID] = item
		s.store.AddAudit(actor, "PACKAGE_CREATED", "ProcurementPackage", p.ID, "")
	})
	s.write(w, 201, envelope{Data: p})
}

func (s *Server) offers(w http.ResponseWriter, r *http.Request, role domain.Role, actor string, item domain.MonitoringItem, packageID string) {
	if role != domain.RoleSatker {
		s.forbidden(w)
		return
	}
	idx := -1
	for i := range item.Packages {
		if item.Packages[i].ID == packageID {
			idx = i
		}
	}
	if idx < 0 {
		s.fail(w, 404, "RESOURCE_NOT_FOUND", "Paket tidak ditemukan.", nil)
		return
	}
	var o domain.Offer
	if json.NewDecoder(r.Body).Decode(&o) != nil || o.Amount < 0 {
		s.fail(w, 422, "VALIDATION_FAILED", "Penawaran tidak valid.", nil)
		return
	}
	o.ID = store.ID("offer")
	if o.Amount > item.Packages[idx].HPS {
		o.Warning = "Penawaran melebihi HPS"
	}
	if o.Selected {
		for i := range item.Packages[idx].Offers {
			item.Packages[idx].Offers[i].Selected = false
		}
	}
	item.Packages[idx].Offers = append(item.Packages[idx].Offers, o)
	item.Packages[idx].Version++
	s.store.WithLock(func() {
		s.store.Monitoring[item.ID] = item
		s.store.AddAudit(actor, "OFFER_CREATED", "Offer", o.ID, "")
	})
	s.write(w, 201, envelope{Data: o})
}

func (s *Server) submissionAction(w http.ResponseWriter, r *http.Request, role domain.Role, actor, tail string) {
	parts := strings.Split(tail, "/")
	if len(parts) != 2 || r.Method != http.MethodPost {
		s.fail(w, 404, "RESOURCE_NOT_FOUND", "Aksi submission tidak ditemukan.", nil)
		return
	}
	var item domain.MonitoringItem
	found := false
	for _, v := range s.store.Monitoring {
		if v.SubmissionID == parts[0] {
			item = v
			found = true
		}
	}
	if !found {
		s.fail(w, 404, "RESOURCE_NOT_FOUND", "Submission tidak ditemukan.", nil)
		return
	}
	action := parts[1]
	allowed := false
	next := ""
	switch {
	case action == "submit" && role == domain.RoleSatker && item.Status == "DRAFT":
		allowed = true
		next = "SUBMITTED"
	case action == "resubmit" && role == domain.RoleSatker && item.Status == "REVISION_REQUESTED":
		allowed = true
		next = "RESUBMITTED"
	case action == "start-review" && role == domain.RolePimpinan && (item.Status == "SUBMITTED" || item.Status == "RESUBMITTED"):
		allowed = true
		next = "IN_REVIEW"
	case action == "request-revision" && role == domain.RolePimpinan && item.Status == "IN_REVIEW":
		allowed = true
		next = "REVISION_REQUESTED"
	case action == "verify" && role == domain.RolePimpinan && item.Status == "IN_REVIEW":
		allowed = true
		next = "VERIFIED"
	case action == "reopen" && (role == domain.RolePimpinan || role == domain.RoleAdmin) && item.Status == "VERIFIED":
		allowed = true
		next = "REVISION_REQUESTED"
	}
	if !allowed {
		s.fail(w, 409, "WORKFLOW_TRANSITION_NOT_ALLOWED", "Transisi workflow tidak diizinkan.", nil)
		return
	}
	item.Status = next
	item.Realization.Status = next
	s.store.WithLock(func() {
		s.store.Monitoring[item.ID] = item
		s.store.AddAudit(actor, "SUBMISSION_"+next, "Submission", item.SubmissionID, "")
	})
	s.ok(w, item)
}

func (s *Server) previewTransfer(w http.ResponseWriter, r *http.Request, role domain.Role) {
	if role != domain.RolePimpinan {
		s.forbidden(w)
		return
	}
	var in struct {
		SourceBudgetID      string `json:"sourceBudgetId"`
		DestinationBudgetID string `json:"destinationBudgetId"`
		Amount              int64  `json:"amount"`
	}
	if json.NewDecoder(r.Body).Decode(&in) != nil || in.Amount <= 0 {
		s.fail(w, 422, "VALIDATION_FAILED", "Nominal pergeseran harus lebih dari nol.", nil)
		return
	}
	source, sok := s.store.Budgets[in.SourceBudgetID]
	dest, dok := s.store.Budgets[in.DestinationBudgetID]
	if !sok || !dok || source.ID == dest.ID {
		s.fail(w, 422, "VALIDATION_FAILED", "Sumber dan tujuan harus berbeda dan valid.", nil)
		return
	}
	impact := domain.TransferImpact{SourceBudgetID: source.ID, DestinationBudgetID: dest.ID, Amount: in.Amount, SourceBefore: source.ActiveVersion.Amount, SourceAfter: source.ActiveVersion.Amount - in.Amount, DestinationBefore: dest.ActiveVersion.Amount, DestinationAfter: dest.ActiveVersion.Amount + in.Amount, PreviewVersion: store.ID("transfer-preview")}
	for _, m := range s.store.Monitoring {
		if m.BudgetVersion.BudgetID == source.ID {
			impact.CurrentRealization += m.Realization.Financial
			for _, p := range m.Packages {
				impact.ActiveHPS += p.HPS
				for _, o := range p.Offers {
					impact.ActiveOffers += o.Amount
				}
			}
			if m.Status != "VERIFIED" {
				impact.Warnings = append(impact.Warnings, "Terdapat submission yang sedang berjalan")
			}
		}
	}
	if impact.SourceAfter < 0 {
		impact.BlockingErrors = append(impact.BlockingErrors, "Nilai pengurangan melebihi Pagu sumber")
	}
	if impact.SourceAfter < impact.CurrentRealization {
		impact.BlockingErrors = append(impact.BlockingErrors, "Pagu setelah pergeseran lebih kecil dari Realisasi")
	}
	if impact.ActiveHPS > impact.SourceAfter {
		impact.Warnings = append(impact.Warnings, "HPS aktif terdampak")
	}
	if impact.ActiveOffers > impact.SourceAfter {
		impact.Warnings = append(impact.Warnings, "Penawaran aktif terdampak")
	}
	s.store.WithLock(func() { s.store.Previews[impact.PreviewVersion] = impact })
	s.ok(w, impact)
}

func (s *Server) confirmTransfer(w http.ResponseWriter, r *http.Request, role domain.Role, actor string) {
	if role != domain.RolePimpinan {
		s.forbidden(w)
		return
	}
	var in struct {
		PreviewVersion string `json:"previewVersion"`
		Reason         string `json:"reason"`
	}
	if json.NewDecoder(r.Body).Decode(&in) != nil {
		s.fail(w, 422, "VALIDATION_FAILED", "Konfirmasi tidak valid.", nil)
		return
	}
	impact, ok := s.store.Previews[in.PreviewVersion]
	if !ok {
		s.fail(w, 409, "CONCURRENCY_CONFLICT", "Impact preview tidak ditemukan atau kedaluwarsa.", nil)
		return
	}
	if len(impact.BlockingErrors) > 0 {
		s.fail(w, 422, "BUDGET_TRANSFER_BLOCKED", "Pergeseran memiliki blocking error.", impact.BlockingErrors)
		return
	}
	var result map[string]domain.Budget
	s.store.WithLock(func() {
		source := s.store.Budgets[impact.SourceBudgetID]
		dest := s.store.Budgets[impact.DestinationBudgetID]
		if source.ActiveVersion.Amount != impact.SourceBefore || dest.ActiveVersion.Amount != impact.DestinationBefore {
			result = nil
			return
		}
		source = reviseForTransfer(source, impact.SourceAfter, actor, in.Reason)
		dest = reviseForTransfer(dest, impact.DestinationAfter, actor, in.Reason)
		s.store.Budgets[source.ID] = source
		s.store.Budgets[dest.ID] = dest
		delete(s.store.Previews, in.PreviewVersion)
		s.store.AddAudit(actor, "BUDGET_TRANSFER_CONFIRMED", "BudgetTransfer", store.ID("transfer"), in.Reason)
		result = map[string]domain.Budget{"source": source, "destination": dest}
	})
	if result == nil {
		s.fail(w, 409, "CONCURRENCY_CONFLICT", "Pagu berubah setelah preview.", nil)
		return
	}
	s.write(w, 201, envelope{Data: result})
}

func reviseForTransfer(b domain.Budget, amount int64, actor, reason string) domain.Budget {
	prev := b.ActiveVersion.ID
	v := domain.BudgetVersion{ID: store.ID("budget-version"), BudgetID: b.ID, PreviousVersionID: &prev, VersionNumber: b.ActiveVersion.VersionNumber + 1, Amount: amount, Currency: "IDR", EffectiveAt: time.Now().Format("2006-01-02"), Reason: reason, Source: "BUDGET_TRANSFER", CreatedBy: actor, CreatedAt: time.Now().UTC()}
	b.ActiveVersion = v
	b.Versions = append(b.Versions, v)
	return b
}

func (s *Server) planningTree(w http.ResponseWriter) {
	defer s.store.RLock()()
	programs := map[string]map[string]any{}
	for _, b := range s.store.Budgets {
		p, ok := programs[b.ProgramCode]
		if !ok {
			p = map[string]any{"programCode": b.ProgramCode, "budget": int64(0), "activities": map[string]map[string]any{}}
			programs[b.ProgramCode] = p
		}
		p["budget"] = p["budget"].(int64) + b.ActiveVersion.Amount
		acts := p["activities"].(map[string]map[string]any)
		a, ok := acts[b.ActivityCode]
		if !ok {
			a = map[string]any{"activityCode": b.ActivityCode, "budget": int64(0), "subactivities": []map[string]any{}}
			acts[b.ActivityCode] = a
		}
		a["budget"] = a["budget"].(int64) + b.ActiveVersion.Amount
		a["subactivities"] = append(a["subactivities"].([]map[string]any), map[string]any{"subactivityCode": b.SubactivityCode, "budget": b.ActiveVersion.Amount})
	}
	s.ok(w, programs)
}

func failedSections(names []string, problem string) []domain.ImportSection {
	rows := []domain.ImportSection{}
	for _, n := range names {
		rows = append(rows, domain.ImportSection{Name: n, Status: "FAILED", ErrorRows: 1, Errors: []domain.ImportRowError{{RowNumber: 1, Sheet: n, Field: "file", Problem: problem, ExpectedCorrection: "Unggah file .xlsx dari template resmi", Severity: "ERROR"}}})
	}
	return rows
}

func randomToken() string { b := make([]byte, 24); _, _ = rand.Read(b); return hex.EncodeToString(b) }
func (s *Server) ok(w http.ResponseWriter, data any) {
	s.write(w, 200, envelope{Data: data, Meta: map[string]any{"requestId": w.Header().Get("X-Request-ID")}})
}
func (s *Server) write(w http.ResponseWriter, status int, payload envelope) {
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}
func (s *Server) fail(w http.ResponseWriter, status int, code, message string, details any) {
	s.write(w, status, envelope{Error: &apiError{Code: code, Message: message, Details: details}, Meta: map[string]any{"requestId": w.Header().Get("X-Request-ID")}})
}
func (s *Server) forbidden(w http.ResponseWriter) {
	s.fail(w, 403, "FORBIDDEN", "Anda tidak memiliki izin untuk aksi ini.", nil)
}

var _ = errors.Is
var _ = fmt.Sprintf
var _ = strconv.Itoa
