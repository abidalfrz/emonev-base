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
	"sort"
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
		user, _ := s.store.UserByID(actor)
		s.ok(w, map[string]any{"id": actor, "role": role, "organizationScopes": user.OrganizationScopeIDs})
		return
	}

	switch {
	case path == "/api/v1/admin/master-data":
		s.masterData(w, r, role, actor)
	case path == "/api/v1/admin/import-templates/full" && r.Method == http.MethodGet:
		s.template(w, role)
	case path == "/api/v1/admin/imports":
		if r.Method == http.MethodPost {
			s.uploadImport(w, r, role, actor)
		} else if r.Method == http.MethodGet {
			s.listImports(w, r, role)
		} else {
			s.fail(w, http.StatusNotFound, "RESOURCE_NOT_FOUND", "Endpoint tidak ditemukan.", nil)
		}
	case strings.HasPrefix(path, "/api/v1/admin/imports/"):
		s.adminImport(w, r, role, actor, strings.TrimPrefix(path, "/api/v1/admin/imports/"))
	case strings.HasPrefix(path, "/api/v1/imports/"):
		s.importSections(w, r, role, actor, strings.TrimPrefix(path, "/api/v1/imports/"))
	case path == "/api/v1/pimpinan/imports" && r.Method == http.MethodGet:
		s.listOwnerImports(w, role, actor, domain.RolePimpinan)
	case strings.HasPrefix(path, "/api/v1/pimpinan/imports/"):
		s.ownerImport(w, r, role, actor, strings.TrimPrefix(path, "/api/v1/pimpinan/imports/"), domain.RolePimpinan)
	case path == "/api/v1/satker/imports" && r.Method == http.MethodGet:
		s.listOwnerImports(w, role, actor, domain.RoleSatker)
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
	case path == "/api/v1/satker/checklists":
		s.satkerChecklists(w, r, role, actor)
	case strings.HasPrefix(path, "/api/v1/satker/checklists/"):
		s.satkerChecklistDetail(w, r, role, actor, strings.TrimPrefix(path, "/api/v1/satker/checklists/"))
	case path == "/api/v1/pimpinan/budget-transfers/preview" && r.Method == http.MethodPost:
		s.previewTransfer(w, r, role)
	case path == "/api/v1/pimpinan/budget-transfers/confirm" && r.Method == http.MethodPost:
		s.confirmTransfer(w, r, role, actor)
	case path == "/api/v1/monitoring-items" && r.Method == http.MethodGet:
		s.listMonitoring(w, r, role, actor)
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
	path = resolveImportTemplatePath(path)
	unlock := s.store.RLock()
	organizations := make(map[string]domain.Organization, len(s.store.Organizations))
	masters := make(map[string]domain.MasterRecord, len(s.store.MasterRecords))
	targets := cloneTargets(s.store.Targets)
	budgets := cloneBudgets(s.store.Budgets)
	checklists := cloneChecklists(s.store.Checklists)
	monitoring := cloneMonitoring(s.store.Monitoring)
	for id, item := range s.store.Organizations {
		organizations[id] = item
	}
	for id, item := range s.store.MasterRecords {
		masters[id] = item
	}
	unlock()

	data, err := buildCurrentImportWorkbook(path, organizations, masters, time.Now(), importWorkbookData{targets: targets, budgets: budgets, checklists: checklists, monitoring: monitoring})
	if err != nil {
		if errors.Is(err, os.ErrNotExist) {
			s.fail(w, http.StatusNotFound, "TEMPLATE_NOT_FOUND", "Template belum dibuat. Jalankan generator workbook proyek.", nil)
			return
		}
		s.fail(w, http.StatusInternalServerError, "TEMPLATE_GENERATION_FAILED", "Template tidak dapat dibuat dari data aktif.", nil)
		return
	}
	w.Header().Set("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
	w.Header().Set("Content-Disposition", `attachment; filename="e-monev-import-template.xlsx"`)
	w.Header().Set("Content-Length", strconv.Itoa(len(data)))
	_, _ = w.Write(data)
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
	targets := make([]domain.Target, 0, len(s.store.Targets))
	for _, item := range s.store.Targets {
		targets = append(targets, item)
	}
	budgets := make([]domain.Budget, 0, len(s.store.Budgets))
	for _, item := range s.store.Budgets {
		budgets = append(budgets, item)
	}
	s.ok(w, map[string]any{"organizations": organizations, "masterRecords": masters, "targets": targets, "budgets": budgets})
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
	job := domain.ImportJob{ID: store.ID("import"), ResourceType: resourceType, FileName: header.Filename, Checksum: hex.EncodeToString(sum[:]), Status: "READY_FOR_PREVIEW", TotalRows: totalRows, ValidRows: validRows, ErrorRows: errorRows, PreviewVersion: store.ID("preview"), Sections: sections, Rows: rows, Approvals: map[string]string{"ADMIN": "PENDING", "PIMPINAN": "PENDING"}, CreatedBy: actor, CreatedAt: time.Now().UTC()}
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

func (s *Server) listImports(w http.ResponseWriter, r *http.Request, role domain.Role) {
	if role != domain.RoleAdmin {
		s.forbidden(w)
		return
	}
	page := 1
	pageSize := 20
	if value, err := strconv.Atoi(r.URL.Query().Get("page")); err == nil && value > 0 {
		page = value
	}
	if value, err := strconv.Atoi(r.URL.Query().Get("pageSize")); err == nil && value > 0 && value <= 100 {
		pageSize = value
	}
	search := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("search")))
	statusFilter := strings.TrimSpace(r.URL.Query().Get("status"))

	unlock := s.store.RLock()
	jobs := make([]domain.ImportJob, 0, len(s.store.Imports))
	for _, job := range s.store.Imports {
		if search != "" && !strings.Contains(strings.ToLower(job.FileName), search) {
			continue
		}
		if statusFilter != "" && job.Status != statusFilter {
			continue
		}
		job.Rows = nil
		job.Sections = nil
		jobs = append(jobs, job)
	}
	unlock()

	sort.SliceStable(jobs, func(i, j int) bool {
		if jobs[i].CreatedAt.Equal(jobs[j].CreatedAt) {
			return jobs[i].ID > jobs[j].ID
		}
		return jobs[i].CreatedAt.After(jobs[j].CreatedAt)
	})
	totalItems := len(jobs)
	totalPages := 0
	if totalItems > 0 {
		totalPages = (totalItems + pageSize - 1) / pageSize
	}
	start := (page - 1) * pageSize
	if start > totalItems {
		start = totalItems
	}
	end := start + pageSize
	if end > totalItems {
		end = totalItems
	}
	s.write(w, http.StatusOK, envelope{
		Data: jobs[start:end],
		Meta: map[string]any{
			"requestId":  w.Header().Get("X-Request-ID"),
			"page":       page,
			"pageSize":   pageSize,
			"totalItems": totalItems,
			"totalPages": totalPages,
		},
	})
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
			if job.Approvals == nil {
				job.Approvals = map[string]string{}
			}
			job.Approvals["ADMIN"] = "COMPLETED"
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
	store.NormalizeLegacyImportApprovals(&job, s.store.Organizations, s.store.Checklists)
	var input struct {
		PreviewVersion string `json:"previewVersion"`
	}
	_ = json.NewDecoder(r.Body).Decode(&input)
	if input.PreviewVersion != job.PreviewVersion {
		s.fail(w, 409, "CONCURRENCY_CONFLICT", "Preview import telah berubah.", nil)
		return
	}
	owner, ownerFound := s.store.UserByID(actor)
	if job.Status == "COMPLETED" {
		alreadyDone := expected == domain.RolePimpinan && job.Approvals["PIMPINAN"] == "COMPLETED"
		if expected == domain.RoleSatker && ownerFound {
			for _, organizationID := range owner.OrganizationScopeIDs {
				if job.Approvals["SATKER:"+organizationID] == "COMPLETED" {
					alreadyDone = true
				}
			}
		}
		if alreadyDone {
			s.ok(w, job)
			return
		}
	}
	if job.Status != "AWAITING_APPROVAL" {
		s.fail(w, 422, "VALIDATION_FAILED", "Import tidak sedang menunggu approval.", nil)
		return
	}

	var commitErr error
	s.store.WithLock(func() {
		job = s.store.Imports[id]
		store.NormalizeLegacyImportApprovals(&job, s.store.Organizations, s.store.Checklists)
		if job.Approvals == nil {
			job.Approvals = map[string]string{}
		}
		if expected == domain.RolePimpinan {
			if job.Approvals["ADMIN"] != "COMPLETED" {
				commitErr = fmt.Errorf("master data Admin belum dikonfirmasi")
				return
			}
			if job.Approvals["PIMPINAN"] != "COMPLETED" {
				if err := validatePlanningStaging(job); err != nil {
					commitErr = err
					return
				}
				targets := cloneTargets(s.store.Targets)
				budgets := cloneBudgets(s.store.Budgets)
				monitoring := cloneMonitoring(s.store.Monitoring)
				checklists := cloneChecklists(s.store.Checklists)
				if err := commitPlanningRows(job.Rows, s.store.Organizations, s.store.MasterRecords, targets, budgets, monitoring, checklists, actor); err != nil {
					commitErr = err
					return
				}
				s.store.Targets, s.store.Budgets, s.store.Monitoring, s.store.Checklists = targets, budgets, monitoring, checklists
				job.Approvals["PIMPINAN"] = "COMPLETED"
				for _, organizationID := range checklistOrganizationIDs(job.Rows, checklists) {
					job.Approvals["SATKER:"+organizationID] = "PENDING"
				}
			}
		} else {
			if !ownerFound {
				commitErr = fmt.Errorf("pengguna Satker tidak ditemukan")
				return
			}
			monitoring := cloneMonitoring(s.store.Monitoring)
			checklists := cloneChecklists(s.store.Checklists)
			changedMonitoringIDs := map[string]struct{}{}
			hasAssignment := false
			for _, organizationID := range owner.OrganizationScopeIDs {
				key := "SATKER:" + organizationID
				if _, assigned := job.Approvals[key]; !assigned {
					continue
				}
				hasAssignment = true
				if job.Approvals[key] == "COMPLETED" {
					continue
				}
				changed, err := commitOperationalRows(job.Rows, organizationID, checklists, monitoring)
				if err != nil {
					commitErr = err
					return
				}
				for monitoringID := range changed {
					current := s.store.Monitoring[monitoringID]
					if current.Status != "DRAFT" && current.Status != "REVISION_REQUESTED" {
						commitErr = fmt.Errorf("Monitoring Item %s berstatus %s dan tidak dapat ditimpa melalui import", monitoringID, current.Status)
						return
					}
					changedMonitoringIDs[monitoringID] = struct{}{}
				}
				job.Approvals[key] = "COMPLETED"
			}
			if !hasAssignment {
				commitErr = fmt.Errorf("import tidak ditugaskan ke scope Satker ini")
				return
			}
			s.store.Monitoring, s.store.Checklists = monitoring, checklists
			for monitoringID := range changedMonitoringIDs {
				s.invalidateChecklistConfirmationsLocked(monitoringID, actor)
			}
		}
		refreshImportProgress(&job)
		s.store.Imports[id] = job
		s.store.AddAudit(actor, "IMPORT_SECTION_APPROVED", "ImportJob", id, string(role)+" memproses data")
	})
	if commitErr != nil {
		s.fail(w, 409, "IMPORT_COMMIT_FAILED", commitErr.Error(), nil)
		return
	}
	s.ok(w, job)
}

func validatePlanningStaging(job domain.ImportJob) error {
	expectedRows := 0
	actualRows := 0
	for _, section := range job.Sections {
		if section.OwnerRole == domain.RolePimpinan {
			expectedRows += section.TotalRows
		}
	}
	for _, row := range job.Rows {
		if row.Sheet == "Target" || row.Sheet == "Pagu" || row.Sheet == "Checklist" || row.Sheet == "Checklist_Item" {
			actualRows++
		}
	}
	if expectedRows > actualRows {
		return fmt.Errorf("staging workbook lama tidak lengkap (%d dari %d baris perencanaan tersedia); unggah ulang file XLSX agar Target, Pagu, Checklist, dan Monitoring Item dapat dibuat", actualRows, expectedRows)
	}
	return nil
}

func (s *Server) listOwnerImports(w http.ResponseWriter, role domain.Role, actor string, expected domain.Role) {
	if role != expected {
		s.forbidden(w)
		return
	}
	user, _ := s.store.UserByID(actor)
	unlocks := s.store.RLock()
	jobs := make([]domain.ImportJob, 0, len(s.store.Imports))
	for _, job := range s.store.Imports {
		if job.Status != "AWAITING_APPROVAL" && job.Status != "COMPLETED" {
			continue
		}
		store.NormalizeLegacyImportApprovals(&job, s.store.Organizations, s.store.Checklists)
		if expected == domain.RolePimpinan {
			if job.Approvals["ADMIN"] != "COMPLETED" {
				continue
			}
		} else {
			matched := false
			for _, organizationID := range user.OrganizationScopeIDs {
				if _, ok := job.Approvals["SATKER:"+organizationID]; ok {
					matched = true
					break
				}
			}
			if !matched {
				continue
			}
		}
		job.Rows = nil
		jobs = append(jobs, job)
	}
	unlocks()
	sort.SliceStable(jobs, func(i, j int) bool { return jobs[i].CreatedAt.After(jobs[j].CreatedAt) })
	s.write(w, http.StatusOK, envelope{Data: jobs, Meta: map[string]any{"requestId": w.Header().Get("X-Request-ID"), "page": 1, "pageSize": len(jobs), "totalItems": len(jobs), "totalPages": 1}})
}

func refreshImportProgress(job *domain.ImportJob) {
	allDone := job.Approvals["ADMIN"] == "COMPLETED" && job.Approvals["PIMPINAN"] == "COMPLETED"
	for _, status := range job.Approvals {
		if status != "COMPLETED" {
			allDone = false
			break
		}
	}
	satkerApprovalsFound := false
	satkerApprovalsComplete := true
	for key, status := range job.Approvals {
		if strings.HasPrefix(key, "SATKER:") {
			satkerApprovalsFound = true
			satkerApprovalsComplete = satkerApprovalsComplete && status == "COMPLETED"
		}
	}
	for index := range job.Sections {
		switch job.Sections[index].OwnerRole {
		case domain.RoleAdmin:
			if job.Approvals["ADMIN"] == "COMPLETED" {
				job.Sections[index].Status = "COMPLETED"
			}
		case domain.RolePimpinan:
			if job.Approvals["PIMPINAN"] == "COMPLETED" {
				job.Sections[index].Status = "COMPLETED"
			}
		case domain.RoleSatker:
			if (satkerApprovalsFound && satkerApprovalsComplete) || (!satkerApprovalsFound && job.Sections[index].TotalRows == 0) {
				job.Sections[index].Status = "COMPLETED"
			} else {
				job.Sections[index].Status = "AWAITING_APPROVAL"
				allDone = false
			}
		}
	}
	if allDone {
		job.Status = "COMPLETED"
	} else {
		job.Status = "AWAITING_APPROVAL"
	}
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
		rows := []map[string]any{}
		for _, v := range s.store.Checklists {
			rows = append(rows, s.checklistView(v))
		}
		s.ok(w, rows)
		return
	}
	if r.Method == http.MethodPost {
		var c domain.Checklist
		if json.NewDecoder(r.Body).Decode(&c) != nil || c.Code == "" || c.Title == "" || c.OrganizationID == "" || c.FiscalYearID == "" || c.PeriodID == "" {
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
		s.write(w, 201, envelope{Data: s.checklistView(c)})
		return
	}
	s.fail(w, 405, "METHOD_NOT_ALLOWED", "Method tidak didukung.", nil)
}
func (s *Server) checklistDetail(w http.ResponseWriter, r *http.Request, role domain.Role, actor, tail string) {
	if role != domain.RolePimpinan {
		s.forbidden(w)
		return
	}
	parts := strings.Split(strings.Trim(tail, "/"), "/")
	c, ok := s.store.Checklists[parts[0]]
	if !ok {
		s.fail(w, 404, "RESOURCE_NOT_FOUND", "Checklist tidak ditemukan.", nil)
		return
	}
	if len(parts) == 1 && r.Method == http.MethodGet {
		defer s.store.RLock()()
		s.ok(w, s.checklistView(c))
		return
	}
	if len(parts) == 1 && r.Method == http.MethodPut {
		if c.Status != "DRAFT" {
			s.fail(w, 409, "WORKFLOW_TRANSITION_NOT_ALLOWED", "Checklist yang sudah diterbitkan tidak dapat diubah.", nil)
			return
		}
		var input domain.Checklist
		if json.NewDecoder(r.Body).Decode(&input) != nil || input.Version != c.Version || input.Title == "" || input.OrganizationID == "" || input.PeriodID == "" {
			s.fail(w, 422, "VALIDATION_FAILED", "Checklist tidak valid atau versinya telah berubah.", nil)
			return
		}
		input.ID, input.Code, input.Status, input.Version = c.ID, c.Code, "DRAFT", c.Version+1
		for i := range input.Items {
			if input.Items[i].ID == "" {
				input.Items[i].ID = store.ID("checklist-item")
			}
		}
		s.store.WithLock(func() {
			s.store.Checklists[c.ID] = input
			s.store.AddAudit(actor, "CHECKLIST_DRAFT_UPDATED", "Checklist", c.ID, "")
		})
		s.ok(w, input)
		return
	}
	if len(parts) == 2 && parts[1] == "publish" && r.Method == http.MethodPost {
		if c.Status != "DRAFT" {
			s.fail(w, 409, "WORKFLOW_TRANSITION_NOT_ALLOWED", "Checklist sudah diterbitkan.", nil)
			return
		}
		if len(c.Items) == 0 {
			s.fail(w, 422, "VALIDATION_FAILED", "Checklist minimal memiliki satu item.", nil)
			return
		}
		seen := map[string]bool{}
		for i := range c.Items {
			item := &c.Items[i]
			if item.MonitoringItemID == "" {
				for id, monitoring := range s.store.Monitoring {
					if monitoring.OrganizationID == c.OrganizationID && monitoring.FiscalYearID == c.FiscalYearID && monitoring.PeriodID == c.PeriodID && monitoring.ActivityCode == item.ActivityCode && monitoring.SubactivityCode == item.SubactivityCode && monitoring.IndicatorCode == item.IndicatorCode {
						if item.MonitoringItemID != "" {
							s.fail(w, 422, "VALIDATION_FAILED", "Butir checklist memiliki lebih dari satu kandidat Monitoring Item.", nil)
							return
						}
						item.MonitoringItemID = id
					}
				}
			}
			monitoring, exists := s.store.Monitoring[item.MonitoringItemID]
			if !exists || monitoring.OrganizationID != c.OrganizationID || monitoring.FiscalYearID != c.FiscalYearID || monitoring.PeriodID != c.PeriodID {
				s.fail(w, 422, "VALIDATION_FAILED", "Butir checklist harus menunjuk Monitoring Item pada OPD, tahun, dan periode yang sama.", nil)
				return
			}
			if seen[item.MonitoringItemID] {
				s.fail(w, 409, "RESOURCE_ALREADY_EXISTS", "Monitoring Item tidak boleh ditugaskan dua kali dalam checklist yang sama.", nil)
				return
			}
			seen[item.MonitoringItemID] = true
			if !item.RequirePerformance && !item.RequireFinancial && !item.RequireHPS && !item.RequireOffers && !item.RequireEvidence {
				s.fail(w, 422, "VALIDATION_FAILED", "Setiap butir harus mempunyai minimal satu persyaratan.", nil)
				return
			}
			for _, other := range s.store.Checklists {
				if other.ID == c.ID || other.Status != "PUBLISHED" || other.OrganizationID != c.OrganizationID || other.FiscalYearID != c.FiscalYearID || other.PeriodID != c.PeriodID {
					continue
				}
				for _, otherItem := range other.Items {
					if otherItem.MonitoringItemID == item.MonitoringItemID {
						s.fail(w, 409, "RESOURCE_ALREADY_EXISTS", "Monitoring Item sudah ada pada checklist aktif lain.", nil)
						return
					}
				}
			}
		}
		c.Status = "PUBLISHED"
		c.Version++
		s.store.WithLock(func() {
			s.store.Checklists[c.ID] = c
			s.store.AddAudit(actor, "CHECKLIST_PUBLISHED", "Checklist", c.ID, "")
		})
		s.ok(w, s.checklistView(c))
		return
	}
	s.fail(w, 404, "RESOURCE_NOT_FOUND", "Aksi Checklist tidak ditemukan.", nil)
}

func (s *Server) scopeContains(actor, organizationID string) bool {
	user, ok := s.store.UserByID(actor)
	if !ok {
		return false
	}
	return containsScope(user.OrganizationScopeIDs, organizationID)
}

func containsScope(scopes []string, organizationID string) bool {
	for _, id := range scopes {
		if id == organizationID || id == "org-root" {
			return true
		}
	}
	return false
}

func confirmationKey(checklistID, itemID string) string { return checklistID + ":" + itemID }

func checklistReadiness(item domain.ChecklistItem, monitoring domain.MonitoringItem, confirmation domain.ChecklistConfirmation, hasConfirmation bool) (string, []string) {
	unmet := []string{}
	if item.RequirePerformance && strings.TrimSpace(monitoring.Realization.Performance) == "" {
		unmet = append(unmet, "Realisasi kinerja belum diisi")
	}
	if item.RequireFinancial && monitoring.Realization.Financial < 0 {
		unmet = append(unmet, "Realisasi keuangan belum valid")
	}
	if item.RequireHPS && len(monitoring.Packages) == 0 {
		unmet = append(unmet, "HPS belum tersedia")
	}
	if item.RequireOffers {
		selected := false
		for _, p := range monitoring.Packages {
			for _, o := range p.Offers {
				if o.Selected {
					selected = true
				}
			}
		}
		if !selected {
			unmet = append(unmet, "Penawaran terpilih belum tersedia")
		}
	}
	if item.RequireEvidence {
		uploaded := false
		for _, evidence := range monitoring.Evidences {
			if evidence.Status == "UPLOADED" {
				uploaded = true
			}
		}
		if !uploaded {
			unmet = append(unmet, "Bukti dukung belum tersedia")
		}
	}
	if len(unmet) > 0 {
		return "BLOCKED", unmet
	}
	if hasConfirmation && confirmation.Confirmed && confirmation.OperationalVersion == monitoring.OperationalVersion {
		return "CONFIRMED", []string{}
	}
	if hasConfirmation && confirmation.Confirmed {
		return "READY_TO_CONFIRM", []string{"Data operasional berubah setelah konfirmasi. Konfirmasi ulang checklist."}
	}
	return "READY_TO_CONFIRM", []string{}
}

func (s *Server) checklistView(c domain.Checklist) map[string]any {
	items := make([]map[string]any, 0, len(c.Items))
	confirmed, required := 0, 0
	for _, item := range c.Items {
		monitoring, exists := s.store.Monitoring[item.MonitoringItemID]
		confirmation, hasConfirmation := s.store.ChecklistConfirmations[confirmationKey(c.ID, item.ID)]
		readiness, unmet := "BLOCKED", []string{"Monitoring Item tidak ditemukan"}
		if exists {
			readiness, unmet = checklistReadiness(item, monitoring, confirmation, hasConfirmation)
		}
		if item.Required {
			required++
			if readiness == "CONFIRMED" {
				confirmed++
			}
		}
		var submissionStatus any
		if exists {
			submissionStatus = monitoring.Status
		}
		items = append(items, map[string]any{"id": item.ID, "monitoringItemId": item.MonitoringItemID, "activityCode": item.ActivityCode, "subactivityCode": item.SubactivityCode, "indicatorCode": item.IndicatorCode, "required": item.Required, "requirePerformance": item.RequirePerformance, "requireFinancial": item.RequireFinancial, "requireHps": item.RequireHPS, "requireOffers": item.RequireOffers, "requireEvidence": item.RequireEvidence, "readiness": readiness, "unmetRequirements": unmet, "submissionStatus": submissionStatus, "confirmation": func() any {
			if !hasConfirmation {
				return nil
			}
			return confirmation
		}()})
	}
	progressStatus := "NOT_STARTED"
	if confirmed > 0 {
		progressStatus = "IN_PROGRESS"
	}
	if required > 0 && confirmed == required {
		progressStatus = "COMPLETE"
	}
	return map[string]any{"id": c.ID, "code": c.Code, "title": c.Title, "organizationId": c.OrganizationID, "fiscalYearId": c.FiscalYearID, "periodId": c.PeriodID, "dueAt": c.DueAt, "status": c.Status, "items": items, "version": c.Version, "completedItems": confirmed, "totalItems": required, "progressStatus": progressStatus, "isOverdue": c.Status == "PUBLISHED" && time.Now().UTC().After(c.DueAt) && progressStatus != "COMPLETE"}
}

func (s *Server) satkerChecklists(w http.ResponseWriter, r *http.Request, role domain.Role, actor string) {
	if role != domain.RoleSatker {
		s.forbidden(w)
		return
	}
	if r.Method != http.MethodGet {
		s.fail(w, 405, "METHOD_NOT_ALLOWED", "Method tidak didukung.", nil)
		return
	}
	user, _ := s.store.UserByID(actor)
	defer s.store.RLock()()
	rows := []map[string]any{}
	for _, c := range s.store.Checklists {
		if c.Status == "PUBLISHED" && containsScope(user.OrganizationScopeIDs, c.OrganizationID) {
			rows = append(rows, s.checklistView(c))
		}
	}
	s.ok(w, rows)
}

func (s *Server) satkerChecklistDetail(w http.ResponseWriter, r *http.Request, role domain.Role, actor, tail string) {
	if role != domain.RoleSatker {
		s.forbidden(w)
		return
	}
	parts := strings.Split(strings.Trim(tail, "/"), "/")
	c, ok := s.store.Checklists[parts[0]]
	if !ok || c.Status != "PUBLISHED" {
		s.fail(w, 404, "RESOURCE_NOT_FOUND", "Checklist tidak ditemukan.", nil)
		return
	}
	if !s.scopeContains(actor, c.OrganizationID) {
		s.forbidden(w)
		return
	}
	if len(parts) == 1 && r.Method == http.MethodGet {
		defer s.store.RLock()()
		s.ok(w, s.checklistView(c))
		return
	}
	if len(parts) == 4 && parts[1] == "items" && parts[3] == "confirmation" && r.Method == http.MethodPut {
		var target *domain.ChecklistItem
		for i := range c.Items {
			if c.Items[i].ID == parts[2] {
				target = &c.Items[i]
			}
		}
		if target == nil {
			s.fail(w, 404, "RESOURCE_NOT_FOUND", "Butir checklist tidak ditemukan.", nil)
			return
		}
		monitoring, exists := s.store.Monitoring[target.MonitoringItemID]
		if !exists || !s.scopeContains(actor, monitoring.OrganizationID) {
			s.forbidden(w)
			return
		}
		var input struct {
			Confirmed bool `json:"confirmed"`
			Version   int  `json:"version"`
		}
		if json.NewDecoder(r.Body).Decode(&input) != nil {
			s.fail(w, 422, "VALIDATION_FAILED", "Konfirmasi tidak valid.", nil)
			return
		}
		isEditable := monitoring.Status == "DRAFT" || monitoring.Status == "REVISION_REQUESTED"
		isLateConfirmation := input.Confirmed && (monitoring.Status == "SUBMITTED" || monitoring.Status == "RESUBMITTED")
		if !isEditable && !isLateConfirmation {
			s.fail(w, 409, "WORKFLOW_TRANSITION_NOT_ALLOWED", "Konfirmasi hanya dapat diubah saat laporan masih diedit; laporan yang sudah dikirim hanya dapat menyelesaikan konfirmasi yang tertinggal.", nil)
			return
		}
		key := confirmationKey(c.ID, target.ID)
		current, hasCurrent := s.store.ChecklistConfirmations[key]
		if hasCurrent && input.Version != current.Version {
			s.fail(w, 409, "CONCURRENCY_CONFLICT", "Konfirmasi telah berubah.", nil)
			return
		}
		if !hasCurrent && input.Version != 0 {
			s.fail(w, 409, "CONCURRENCY_CONFLICT", "Konfirmasi telah berubah.", nil)
			return
		}
		if input.Confirmed {
			readiness, unmet := checklistReadiness(*target, monitoring, current, hasCurrent)
			if readiness == "BLOCKED" {
				s.fail(w, 422, "VALIDATION_FAILED", "Lengkapi data operasional sebelum mengonfirmasi.", unmet)
				return
			}
			next := domain.ChecklistConfirmation{ChecklistID: c.ID, ChecklistItemID: target.ID, MonitoringItemID: monitoring.ID, OrganizationID: c.OrganizationID, Confirmed: true, ConfirmedBy: actor, ConfirmedAt: time.Now().UTC(), OperationalVersion: monitoring.OperationalVersion, Version: current.Version + 1}
			s.store.WithLock(func() {
				s.store.ChecklistConfirmations[key] = next
				s.store.AddAudit(actor, "CHECKLIST_ITEM_CONFIRMED", "ChecklistItem", target.ID, "")
			})
		} else {
			s.store.WithLock(func() {
				delete(s.store.ChecklistConfirmations, key)
				s.store.AddAudit(actor, "CHECKLIST_ITEM_UNCONFIRMED", "ChecklistItem", target.ID, "")
			})
		}
		s.ok(w, s.checklistView(c))
		return
	}
	s.fail(w, 404, "RESOURCE_NOT_FOUND", "Aksi Checklist tidak ditemukan.", nil)
}

func (s *Server) listMonitoring(w http.ResponseWriter, r *http.Request, role domain.Role, actor string) {
	user, _ := s.store.UserByID(actor)
	defer s.store.RLock()()
	rows := []map[string]any{}
	for _, v := range s.store.Monitoring {
		if (role == domain.RoleSatker || role == domain.RolePimpinan) && !containsScope(user.OrganizationScopeIDs, v.OrganizationID) {
			continue
		}
		rows = append(rows, s.monitoringRuntimeView(v))
	}
	s.ok(w, rows)
}

func (s *Server) monitoringRuntimeView(item domain.MonitoringItem) map[string]any {
	if item.Packages == nil {
		item.Packages = []domain.ProcurementPackage{}
	}
	for i := range item.Packages {
		if item.Packages[i].Offers == nil {
			item.Packages[i].Offers = []domain.Offer{}
		}
	}
	if item.Evidences == nil {
		item.Evidences = []domain.Evidence{}
	}
	organizationName, organizationCode := item.OrganizationID, ""
	if organization, ok := s.store.Organizations[item.OrganizationID]; ok {
		organizationName, organizationCode = organization.Name, organization.Code
	}
	submittedBy, submittedAt := "", ""
	for _, event := range s.store.Audit {
		if event.EntityType != "Submission" || event.EntityID != item.SubmissionID || (event.Action != "SUBMISSION_SUBMITTED" && event.Action != "SUBMISSION_RESUBMITTED") {
			continue
		}
		submittedBy, submittedAt = event.Actor, event.OccurredAt.Format(time.RFC3339)
		for _, user := range s.store.Users {
			if user.ID == event.Actor {
				submittedBy = user.Name
				break
			}
		}
		break
	}
	return map[string]any{
		"item":             item,
		"target":           monitoringTarget(s.store.Targets, item),
		"worklistState":    domain.DeriveWorklistState(item),
		"remainingBudget":  domain.RemainingBudget(item),
		"organizationName": organizationName,
		"organizationCode": organizationCode,
		"submittedBy":      submittedBy,
		"submittedAt":      submittedAt,
	}
}

func (s *Server) monitoringDetail(w http.ResponseWriter, r *http.Request, role domain.Role, actor, tail string) {
	parts := strings.Split(tail, "/")
	id := parts[0]
	item, ok := s.store.Monitoring[id]
	if !ok {
		s.fail(w, 404, "RESOURCE_NOT_FOUND", "Monitoring Item tidak ditemukan.", nil)
		return
	}
	if (role == domain.RoleSatker || role == domain.RolePimpinan) && !s.scopeContains(actor, item.OrganizationID) {
		s.forbidden(w)
		return
	}
	if len(parts) == 1 && r.Method == http.MethodGet {
		defer s.store.RLock()()
		s.ok(w, s.monitoringRuntimeView(item))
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
	if len(parts) == 2 && parts[1] == "evidences" && r.Method == http.MethodPost {
		s.addEvidence(w, r, role, actor, item)
		return
	}
	if len(parts) == 3 && parts[1] == "evidences" && r.Method == http.MethodDelete {
		s.removeEvidence(w, r, role, actor, item, parts[2])
		return
	}
	if len(parts) >= 4 && parts[1] == "packages" && parts[3] == "offers" {
		s.offers(w, r, role, actor, item, parts[2])
		return
	}
	s.fail(w, 404, "RESOURCE_NOT_FOUND", "Aksi Monitoring Item tidak ditemukan.", nil)
}

func monitoringTarget(targets map[string]domain.Target, item domain.MonitoringItem) *domain.Target {
	for _, target := range targets {
		if target.OrganizationID == item.OrganizationID &&
			strings.EqualFold(target.IndicatorCode, item.IndicatorCode) &&
			target.FiscalYearID == item.FiscalYearID &&
			target.PeriodID == item.PeriodID &&
			target.Dimension == "PERFORMANCE" {
			copy := target
			return &copy
		}
	}
	return nil
}

func (s *Server) invalidateChecklistConfirmationsLocked(monitoringItemID, actor string) {
	for key, confirmation := range s.store.ChecklistConfirmations {
		if confirmation.MonitoringItemID == monitoringItemID {
			delete(s.store.ChecklistConfirmations, key)
			s.store.AddAudit(actor, "CHECKLIST_ITEM_CONFIRMATION_INVALIDATED", "ChecklistItem", confirmation.ChecklistItemID, "Data operasional berubah")
		}
	}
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
	if item.Realization.Financial == in.FinancialActual &&
		item.Realization.Performance == in.PerformanceActual &&
		item.Realization.Notes == in.Notes &&
		item.Realization.Cause == in.Cause &&
		item.Realization.FollowUpPlan == in.FollowUpPlan {
		// An unchanged save must not invalidate a checklist confirmation. This
		// also makes retries safe when a client cannot tell whether the first
		// request completed.
		s.ok(w, item)
		return
	}
	item.Realization.Financial = in.FinancialActual
	item.Realization.Performance = in.PerformanceActual
	item.Realization.Notes = in.Notes
	item.Realization.Cause = in.Cause
	item.Realization.FollowUpPlan = in.FollowUpPlan
	item.Realization.Version++
	item.OperationalVersion++
	s.store.WithLock(func() {
		s.store.Monitoring[item.ID] = item
		s.invalidateChecklistConfirmationsLocked(item.ID, actor)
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
	if item.Status != "DRAFT" && item.Status != "REVISION_REQUESTED" {
		s.fail(w, 409, "WORKFLOW_TRANSITION_NOT_ALLOWED", "Paket dan HPS hanya dapat diubah saat laporan berstatus Draft atau Revision Requested.", nil)
		return
	}
	var p domain.ProcurementPackage
	if json.NewDecoder(r.Body).Decode(&p) != nil || strings.TrimSpace(p.Code) == "" || strings.TrimSpace(p.Name) == "" {
		s.fail(w, 422, "VALIDATION_FAILED", "Kode paket, nama pekerjaan, dan HPS wajib diisi.", nil)
		return
	}
	p.Code, p.Name = strings.TrimSpace(p.Code), strings.TrimSpace(p.Name)
	if err := domain.ValidatePackage(item, p.HPS); err != nil {
		s.fail(w, 422, "VALIDATION_FAILED", err.Error(), nil)
		return
	}
	p.ID = store.ID("package")
	p.MonitoringItemID = item.ID
	p.Offers = []domain.Offer{}
	p.Version = 1
	item.Packages = append(item.Packages, p)
	item.OperationalVersion++
	s.store.WithLock(func() {
		s.store.Monitoring[item.ID] = item
		s.invalidateChecklistConfirmationsLocked(item.ID, actor)
		s.store.AddAudit(actor, "PACKAGE_CREATED", "ProcurementPackage", p.ID, "")
	})
	s.write(w, 201, envelope{Data: p})
}

func (s *Server) offers(w http.ResponseWriter, r *http.Request, role domain.Role, actor string, item domain.MonitoringItem, packageID string) {
	if role != domain.RoleSatker {
		s.forbidden(w)
		return
	}
	if item.Status != "DRAFT" && item.Status != "REVISION_REQUESTED" {
		s.fail(w, 409, "WORKFLOW_TRANSITION_NOT_ALLOWED", "Penawaran hanya dapat diubah saat laporan berstatus Draft atau Revision Requested.", nil)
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
	if json.NewDecoder(r.Body).Decode(&o) != nil || strings.TrimSpace(o.Code) == "" || strings.TrimSpace(o.Vendor) == "" || o.Amount < 0 {
		s.fail(w, 422, "VALIDATION_FAILED", "Kode penawaran, nama penyedia, dan nilai penawaran wajib diisi.", nil)
		return
	}
	o.Code, o.Vendor = strings.TrimSpace(o.Code), strings.TrimSpace(o.Vendor)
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
	item.OperationalVersion++
	s.store.WithLock(func() {
		s.store.Monitoring[item.ID] = item
		s.invalidateChecklistConfirmationsLocked(item.ID, actor)
		s.store.AddAudit(actor, "OFFER_CREATED", "Offer", o.ID, "")
	})
	s.write(w, 201, envelope{Data: o})
}

func (s *Server) addEvidence(w http.ResponseWriter, r *http.Request, role domain.Role, actor string, item domain.MonitoringItem) {
	if role != domain.RoleSatker {
		s.forbidden(w)
		return
	}
	if item.Status != "DRAFT" && item.Status != "REVISION_REQUESTED" {
		s.fail(w, 409, "WORKFLOW_TRANSITION_NOT_ALLOWED", "Bukti tidak dapat diubah pada status ini.", nil)
		return
	}
	if err := r.ParseMultipartForm(10 << 20); err != nil {
		s.fail(w, 422, "VALIDATION_FAILED", "Upload bukti tidak valid atau melebihi 10 MB.", nil)
		return
	}
	file, header, err := r.FormFile("file")
	if err != nil {
		s.fail(w, 422, "VALIDATION_FAILED", "File bukti wajib diunggah.", nil)
		return
	}
	defer file.Close()
	if header.Size > 10<<20 {
		s.fail(w, 422, "VALIDATION_FAILED", "Ukuran bukti maksimal 10 MB.", nil)
		return
	}
	buffer := make([]byte, 512)
	n, _ := file.Read(buffer)
	contentType := http.DetectContentType(buffer[:n])
	allowed := contentType == "application/pdf" || contentType == "image/jpeg" || contentType == "image/png"
	if !allowed {
		s.fail(w, 422, "VALIDATION_FAILED", "Bukti harus berformat PDF, JPG, atau PNG.", nil)
		return
	}
	evidenceID := store.ID("evidence")
	extension := strings.ToLower(filepath.Ext(header.Filename))
	storageKey := evidenceID + extension
	storageRoot := os.Getenv("EVIDENCE_STORAGE_PATH")
	if storageRoot == "" {
		storageRoot = filepath.Join(os.TempDir(), "emonev-evidence")
	}
	if err := os.MkdirAll(storageRoot, 0o750); err != nil {
		s.fail(w, 500, "EVIDENCE_STORAGE_FAILED", "Penyimpanan bukti tidak tersedia.", nil)
		return
	}
	if _, err := file.Seek(0, io.SeekStart); err != nil {
		s.fail(w, 500, "EVIDENCE_STORAGE_FAILED", "Bukti tidak dapat diproses.", nil)
		return
	}
	destination, err := os.OpenFile(filepath.Join(storageRoot, storageKey), os.O_CREATE|os.O_WRONLY|os.O_EXCL, 0o640)
	if err != nil {
		s.fail(w, 500, "EVIDENCE_STORAGE_FAILED", "Bukti tidak dapat disimpan.", nil)
		return
	}
	_, copyErr := io.Copy(destination, file)
	closeErr := destination.Close()
	if copyErr != nil || closeErr != nil {
		_ = os.Remove(filepath.Join(storageRoot, storageKey))
		s.fail(w, 500, "EVIDENCE_STORAGE_FAILED", "Bukti tidak dapat disimpan.", nil)
		return
	}
	evidence := domain.Evidence{ID: evidenceID, MonitoringItemID: item.ID, Name: filepath.Base(header.Filename), Size: header.Size, Type: contentType, Status: "UPLOADED", StorageKey: storageKey}
	item.Evidences = append(item.Evidences, evidence)
	item.OperationalVersion++
	s.store.WithLock(func() {
		s.store.Monitoring[item.ID] = item
		s.invalidateChecklistConfirmationsLocked(item.ID, actor)
		s.store.AddAudit(actor, "EVIDENCE_UPLOADED", "Evidence", evidence.ID, "")
	})
	s.write(w, 201, envelope{Data: evidence})
}

func (s *Server) removeEvidence(w http.ResponseWriter, r *http.Request, role domain.Role, actor string, item domain.MonitoringItem, evidenceID string) {
	if role != domain.RoleSatker {
		s.forbidden(w)
		return
	}
	if item.Status != "DRAFT" && item.Status != "REVISION_REQUESTED" {
		s.fail(w, 409, "WORKFLOW_TRANSITION_NOT_ALLOWED", "Bukti tidak dapat diubah pada status ini.", nil)
		return
	}
	found := false
	storageKey := ""
	next := item.Evidences[:0]
	for _, evidence := range item.Evidences {
		if evidence.ID == evidenceID {
			found = true
			storageKey = evidence.StorageKey
			continue
		}
		next = append(next, evidence)
	}
	if !found {
		s.fail(w, 404, "RESOURCE_NOT_FOUND", "Bukti tidak ditemukan.", nil)
		return
	}
	item.Evidences = next
	item.OperationalVersion++
	if storageKey != "" {
		storageRoot := os.Getenv("EVIDENCE_STORAGE_PATH")
		if storageRoot == "" {
			storageRoot = filepath.Join(os.TempDir(), "emonev-evidence")
		}
		_ = os.Remove(filepath.Join(storageRoot, filepath.Base(storageKey)))
	}
	s.store.WithLock(func() {
		s.store.Monitoring[item.ID] = item
		s.invalidateChecklistConfirmationsLocked(item.ID, actor)
		s.store.AddAudit(actor, "EVIDENCE_DELETED", "Evidence", evidenceID, "")
	})
	s.write(w, 204, envelope{})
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
	if (role == domain.RoleSatker || role == domain.RolePimpinan) && !s.scopeContains(actor, item.OrganizationID) {
		s.forbidden(w)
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
	auditReason := ""
	if action == "request-revision" || action == "reopen" {
		var input struct {
			Reason string `json:"reason"`
		}
		if json.NewDecoder(r.Body).Decode(&input) != nil {
			s.fail(w, 422, "VALIDATION_FAILED", "Alasan revisi wajib diisi.", nil)
			return
		}
		auditReason = strings.TrimSpace(input.Reason)
		if auditReason == "" || len(auditReason) > 5000 {
			s.fail(w, 422, "VALIDATION_FAILED", "Alasan revisi wajib diisi dan maksimal 5000 karakter.", nil)
			return
		}
	}
	if action == "verify" {
		var input struct {
			Confirmation bool   `json:"confirmation"`
			Note         string `json:"note"`
		}
		if json.NewDecoder(r.Body).Decode(&input) != nil || !input.Confirmation {
			s.fail(w, 422, "VALIDATION_FAILED", "Konfirmasi verifikasi wajib disetujui.", nil)
			return
		}
		auditReason = strings.TrimSpace(input.Note)
		if len(auditReason) > 5000 {
			s.fail(w, 422, "VALIDATION_FAILED", "Catatan verifikasi maksimal 5000 karakter.", nil)
			return
		}
	}
	if action == "submit" || action == "resubmit" {
		if monitoringTarget(s.store.Targets, item) == nil {
			s.fail(w, 422, "TARGET_NOT_FOUND", "Target baseline belum tersedia untuk OPD, indikator, tahun, dan periode Monitoring Item ini.", nil)
			return
		}
		for _, checklist := range s.store.Checklists {
			for _, checklistItem := range checklist.Items {
				if !checklistItem.Required || checklistItem.MonitoringItemID != item.ID {
					continue
				}
				if checklist.Status != "PUBLISHED" {
					s.fail(w, 422, "CHECKLIST_NOT_PUBLISHED", "Checklist Pimpinan belum diterbitkan. Minta Pimpinan menerbitkan checklist sebelum mengirim laporan.", nil)
					return
				}
				confirmation, ok := s.store.ChecklistConfirmations[confirmationKey(checklist.ID, checklistItem.ID)]
				readiness, unmet := checklistReadiness(checklistItem, item, confirmation, ok)
				if readiness != "CONFIRMED" {
					if ok && confirmation.Confirmed && confirmation.OperationalVersion != item.OperationalVersion {
						s.fail(w, 422, "CHECKLIST_NOT_CONFIRMED", "Data operasional berubah setelah checklist dikonfirmasi. Buka Checklist Saya dan konfirmasi ulang sebelum mengirim laporan.", []string{"Konfirmasi checklist sudah kedaluwarsa"})
						return
					}
					if readiness == "BLOCKED" && len(unmet) > 0 {
						s.fail(w, 422, "CHECKLIST_NOT_CONFIRMED", "Checklist belum lengkap: "+strings.Join(unmet, "; ")+". Lengkapi data tersebut lalu konfirmasi checklist sebelum mengirim laporan.", unmet)
						return
					}
					s.fail(w, 422, "CHECKLIST_NOT_CONFIRMED", "Data checklist sudah lengkap, tetapi belum dikonfirmasi. Buka Checklist Saya dan pilih Konfirmasi selesai sebelum mengirim laporan.", unmet)
					return
				}
			}
		}
	}
	item.Status = next
	item.Realization.Status = next
	if action == "request-revision" || action == "reopen" {
		item.Realization.RevisionNumber++
		item.Realization.Version++
	}
	auditAction := "SUBMISSION_" + next
	if action == "start-review" {
		auditAction = "SUBMISSION_REVIEW_STARTED"
	}
	if action == "reopen" {
		auditAction = "SUBMISSION_REOPENED"
	}
	s.store.WithLock(func() {
		s.store.Monitoring[item.ID] = item
		if next == "REVISION_REQUESTED" {
			s.invalidateChecklistConfirmationsLocked(item.ID, actor)
		}
		s.store.AddAudit(actor, auditAction, "Submission", item.SubmissionID, auditReason)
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
