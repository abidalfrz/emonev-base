package httpapi

import (
	"bytes"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/emonev/emonev-base/apps/backend/internal/domain"
	"github.com/emonev/emonev-base/apps/backend/internal/store"
	"github.com/xuri/excelize/v2"
)

func TestPimpinanCanListAndApproveLegacyImportWithoutApprovalMap(t *testing.T) {
	memory := store.NewMemory()
	memory.Imports["legacy-import"] = domain.ImportJob{
		ID:             "legacy-import",
		FileName:       "legacy.xlsx",
		Status:         "AWAITING_APPROVAL",
		PreviewVersion: "preview-legacy",
		CreatedAt:      time.Now().UTC(),
		Sections: []domain.ImportSection{
			{Name: "Struktur", OwnerRole: domain.RoleAdmin, Status: "COMPLETED"},
			{Name: "Target", OwnerRole: domain.RolePimpinan, Status: "AWAITING_APPROVAL"},
		},
	}
	memory.Imports["unconfirmed-import"] = domain.ImportJob{
		ID:             "unconfirmed-import",
		FileName:       "unconfirmed.xlsx",
		Status:         "READY_FOR_PREVIEW",
		PreviewVersion: "preview-unconfirmed",
		CreatedAt:      time.Now().UTC(),
		Sections: []domain.ImportSection{
			{Name: "Struktur", OwnerRole: domain.RoleAdmin, Status: "READY_FOR_PREVIEW"},
		},
	}
	server := httptest.NewServer(New(memory))
	defer server.Close()
	jar, _ := cookiejar.New(nil)
	client := &http.Client{Jar: jar}
	login(t, client, server.URL, "pimpinan@emonev.local")

	response, err := client.Get(server.URL + "/api/v1/pimpinan/imports")
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		raw, _ := io.ReadAll(response.Body)
		t.Fatalf("list status=%d body=%s", response.StatusCode, raw)
	}
	var list struct {
		Data []domain.ImportJob `json:"data"`
	}
	if err := json.NewDecoder(response.Body).Decode(&list); err != nil {
		t.Fatal(err)
	}
	if len(list.Data) != 1 || list.Data[0].ID != "legacy-import" {
		t.Fatalf("antrean Pimpinan=%+v", list.Data)
	}
	if list.Data[0].Approvals["PIMPINAN"] != "PENDING" {
		t.Fatalf("approval fallback=%#v", list.Data[0].Approvals)
	}

	postJSONStatus(t, client, server.URL+"/api/v1/pimpinan/imports/legacy-import/approve", map[string]string{"previewVersion": "preview-legacy"}, http.StatusOK)
	if memory.Imports["legacy-import"].Approvals["PIMPINAN"] != "COMPLETED" {
		t.Fatalf("approval Pimpinan tidak tersimpan: %#v", memory.Imports["legacy-import"].Approvals)
	}
}

func TestExcelImportProcessesFullApprovalPipeline(t *testing.T) {
	memory := store.NewMemory()
	server := httptest.NewServer(New(memory))
	defer server.Close()
	jar, _ := cookiejar.New(nil)
	client := &http.Client{Jar: jar}

	login(t, client, server.URL, "admin@emonev.local")
	workbook, err := excelize.OpenReader(bytes.NewReader(downloadOfficialWorkbook(t, client, server.URL)))
	if err != nil {
		t.Fatal(err)
	}
	defer workbook.Close()
	setImportRow(t, workbook, "Target", 5, []any{"", "", "OPD-001", "IK-001", "2026", "PERIOD", "Q2", "PERFORMANCE", "PERIODIC", "80", "ACTIVE"})
	setImportRow(t, workbook, "Pagu", 6, []any{"budget-health", 1, "OPD-001", "1.02.01.2.01.01", "2026", "APBD", "2026-01-01", 3_100_000_000, "Revisi melalui workbook", 1})
	setImportRow(t, workbook, "Checklist", 5, []any{"", "", "CHK-PIPELINE-001", "Checklist pipeline penuh", "OPD-001", "2026", "Q2", "2026-12-31", "DRAFT"})
	setImportRow(t, workbook, "Checklist_Item", 5, []any{"", "", "CHK-PIPELINE-001", "ITEM-PIPELINE-001", "1.02.01.2.01", "1.02.01.2.01.01", "IK-001", "IK-FIN-001", true, true, true, true, true, false})
	setImportRow(t, workbook, "Paket", 5, []any{"", "", "CHK-PIPELINE-001", "ITEM-PIPELINE-001", "PKG-PIPELINE-001", "Paket uji pipeline", "1.02.01.2.01.01", 1_000_000_000, "ACTIVE"})
	setImportRow(t, workbook, "Penawaran", 5, []any{"", "", "PKG-PIPELINE-001", "OFF-PIPELINE-001", "PT Uji Pipeline", 900_000_000, true, "", "ACTIVE"})
	setImportRow(t, workbook, "Realisasi", 5, []any{"", "", "REAL-PIPELINE-001", "CHK-PIPELINE-001", "ITEM-PIPELINE-001", "IK-001", "Q2", "PERFORMANCE", "PERIODIC", "75", "Capaian uji", "", "", "DRAFT"})
	setImportRow(t, workbook, "Realisasi", 6, []any{"", "", "REAL-PIPELINE-001", "CHK-PIPELINE-001", "ITEM-PIPELINE-001", "IK-FIN-001", "Q2", "FINANCIAL", "CUMULATIVE", "500000000", "Serapan uji", "", "", "DRAFT"})
	buffer, err := workbook.WriteToBuffer()
	if err != nil {
		t.Fatal(err)
	}
	job := uploadWorkbook(t, client, server.URL, buffer.Bytes())
	postJSONStatus(t, client, server.URL+"/api/v1/admin/imports/"+job.ID+"/confirm", map[string]string{"previewVersion": job.PreviewVersion}, http.StatusAccepted)

	login(t, client, server.URL, "pimpinan@emonev.local")
	postJSONStatus(t, client, server.URL+"/api/v1/pimpinan/imports/"+job.ID+"/approve", map[string]string{"previewVersion": job.PreviewVersion}, http.StatusOK)
	var target domain.Target
	for _, item := range memory.Targets {
		if item.IndicatorCode == "IK-001" && item.PeriodID == "period-q2" {
			target = item
		}
	}
	if target.ID == "" || target.Value != "80" || target.OrganizationID != "org-health" {
		t.Fatalf("Target hasil import tidak sesuai: %+v", target)
	}
	budget := memory.Budgets["budget-health"]
	if budget.ActiveVersion.Amount != 3_100_000_000 || budget.ActiveVersion.VersionNumber != 2 {
		t.Fatalf("versi aktif Pagu hasil import tidak sesuai: %+v", budget.ActiveVersion)
	}
	var checklist domain.Checklist
	for _, item := range memory.Checklists {
		if item.Code == "CHK-PIPELINE-001" {
			checklist = item
		}
	}
	if checklist.ID == "" || len(checklist.Items) != 1 {
		t.Fatalf("Checklist hasil import tidak lengkap: %+v", checklist)
	}
	monitoringID := checklist.Items[0].MonitoringItemID
	if monitoringID == "" {
		t.Fatal("approval Pimpinan tidak membuat/menghubungkan Monitoring Item")
	}
	approvals := memory.Imports[job.ID].Approvals
	if len(approvals) != 3 || approvals["SATKER:org-health"] != "PENDING" {
		t.Fatalf("penugasan Satker tidak sesuai scope OPD-001: %#v", approvals)
	}

	login(t, client, server.URL, "satker@emonev.local")
	postJSONStatus(t, client, server.URL+"/api/v1/satker/imports/"+job.ID+"/approve", map[string]string{"previewVersion": job.PreviewVersion}, http.StatusOK)
	monitoring := memory.Monitoring[monitoringID]
	if len(monitoring.Packages) != 1 || len(monitoring.Packages[0].Offers) != 1 || monitoring.Realization.Financial != 500_000_000 {
		t.Fatalf("data operasional belum diproses: %+v", monitoring)
	}
	if memory.Imports[job.ID].Status != "COMPLETED" {
		t.Fatalf("status import=%s", memory.Imports[job.ID].Status)
	}

	login(t, client, server.URL, "pimpinan@emonev.local")
	postJSONStatus(t, client, server.URL+"/api/v1/pimpinan/checklists/"+checklist.ID+"/publish", nil, http.StatusOK)
	login(t, client, server.URL, "satker@emonev.local")
	doJSONStatus(t, client, http.MethodPut, server.URL+"/api/v1/satker/checklists/"+checklist.ID+"/items/"+checklist.Items[0].ID+"/confirmation", map[string]any{"confirmed": true, "version": 0}, http.StatusOK)
	postJSONStatus(t, client, server.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/submit", nil, http.StatusOK)
	login(t, client, server.URL, "pimpinan@emonev.local")
	postJSONStatus(t, client, server.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/start-review", nil, http.StatusOK)
	postJSONStatus(t, client, server.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/verify", map[string]any{"confirmation": true}, http.StatusOK)
	if memory.Monitoring[monitoringID].Status != "VERIFIED" {
		t.Fatalf("status akhir=%s", memory.Monitoring[monitoringID].Status)
	}
}

func TestManualFullExcelPipelinePositive(t *testing.T) {
	memory, server, client, job, checklist, monitoring := prepareManualPipeline(t, "001", nil)

	login(t, client, server.URL, "satker@emonev.local")
	doJSONStatus(t, client, http.MethodPut, server.URL+"/api/v1/satker/checklists/"+checklist.ID+"/items/"+checklist.Items[0].ID+"/confirmation", map[string]any{"confirmed": true, "version": 0}, http.StatusOK)
	viewResponse, err := client.Get(server.URL + "/api/v1/satker/checklists/" + checklist.ID)
	if err != nil {
		t.Fatal(err)
	}
	defer viewResponse.Body.Close()
	var view struct {
		Data struct {
			CompletedItems int    `json:"completedItems"`
			TotalItems     int    `json:"totalItems"`
			ProgressStatus string `json:"progressStatus"`
		} `json:"data"`
	}
	if viewResponse.StatusCode != http.StatusOK || json.NewDecoder(viewResponse.Body).Decode(&view) != nil {
		t.Fatalf("detail checklist status=%d", viewResponse.StatusCode)
	}
	if view.Data.CompletedItems != 1 || view.Data.TotalItems != 1 || view.Data.ProgressStatus != "COMPLETE" {
		t.Fatalf("progress checklist=%+v", view.Data)
	}
	postJSONStatus(t, client, server.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/submit", nil, http.StatusOK)
	current := memory.Monitoring[monitoring.ID]
	doJSONStatus(t, client, http.MethodPut, server.URL+"/api/v1/monitoring-items/"+monitoring.ID+"/realization-draft", map[string]any{
		"version": current.Realization.Version, "financialActual": 500_000_000, "performanceActual": "75",
	}, http.StatusConflict)

	login(t, client, server.URL, "pimpinan@emonev.local")
	postJSONStatus(t, client, server.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/start-review", nil, http.StatusOK)
	postJSONStatus(t, client, server.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/verify", map[string]any{"confirmation": true, "note": "Data sesuai hasil review."}, http.StatusOK)
	final := memory.Monitoring[monitoring.ID]
	if final.Status != "VERIFIED" || final.Realization.Status != "VERIFIED" {
		t.Fatalf("status akhir bukan VERIFIED: %+v", final)
	}
	if memory.Imports[job.ID].Status != "COMPLETED" {
		t.Fatalf("status job akhir=%s", memory.Imports[job.ID].Status)
	}
	for action, reason := range map[string]string{
		"IMPORT_UPLOADED":           "",
		"IMPORT_CONFIRMED":          "",
		"IMPORT_SECTION_APPROVED":   "",
		"CHECKLIST_PUBLISHED":       "",
		"CHECKLIST_ITEM_CONFIRMED":  "",
		"SUBMISSION_SUBMITTED":      "",
		"SUBMISSION_REVIEW_STARTED": "",
		"SUBMISSION_VERIFIED":       "Data sesuai hasil review.",
	} {
		assertAuditContains(t, memory.Audit, action, reason)
	}
}

func TestManualFullExcelPipelineRevision(t *testing.T) {
	memory, server, client, _, checklist, monitoring := prepareManualPipeline(t, "002", nil)

	login(t, client, server.URL, "satker@emonev.local")
	doJSONStatus(t, client, http.MethodPut, server.URL+"/api/v1/satker/checklists/"+checklist.ID+"/items/"+checklist.Items[0].ID+"/confirmation", map[string]any{"confirmed": true, "version": 0}, http.StatusOK)
	postJSONStatus(t, client, server.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/submit", nil, http.StatusOK)

	login(t, client, server.URL, "pimpinan@emonev.local")
	postJSONStatus(t, client, server.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/start-review", nil, http.StatusOK)
	postJSONStatus(t, client, server.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/request-revision", map[string]string{"reason": "Nilai realisasi perlu dikoreksi berdasarkan hasil review."}, http.StatusOK)
	if got := memory.Monitoring[monitoring.ID]; got.Status != "REVISION_REQUESTED" || got.Realization.RevisionNumber != 2 {
		t.Fatalf("status/revisi setelah request revision=%s/%d", got.Status, got.Realization.RevisionNumber)
	}
	if _, exists := memory.ChecklistConfirmations[confirmationKey(checklist.ID, checklist.Items[0].ID)]; exists {
		t.Fatal("konfirmasi checklist lama belum dibatalkan")
	}

	login(t, client, server.URL, "satker@emonev.local")
	current := memory.Monitoring[monitoring.ID]
	doJSONStatus(t, client, http.MethodPut, server.URL+"/api/v1/monitoring-items/"+monitoring.ID+"/realization-draft", map[string]any{
		"version":           current.Realization.Version,
		"financialActual":   550_000_000,
		"performanceActual": "78",
		"notes":             "Dikoreksi setelah review",
		"cause":             "Validasi ulang data",
		"followUpPlan":      "Pemutakhiran berkala",
	}, http.StatusOK)
	doJSONStatus(t, client, http.MethodPut, server.URL+"/api/v1/satker/checklists/"+checklist.ID+"/items/"+checklist.Items[0].ID+"/confirmation", map[string]any{"confirmed": true, "version": 0}, http.StatusOK)
	postJSONStatus(t, client, server.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/resubmit", nil, http.StatusOK)
	if got := memory.Monitoring[monitoring.ID]; got.Status != "RESUBMITTED" || got.Realization.Performance != "78" || got.Realization.Financial != 550_000_000 {
		t.Fatalf("hasil resubmit tidak sesuai: %+v", got)
	}

	login(t, client, server.URL, "pimpinan@emonev.local")
	postJSONStatus(t, client, server.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/start-review", nil, http.StatusOK)
	postJSONStatus(t, client, server.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/verify", map[string]any{"confirmation": true, "note": "Koreksi telah sesuai."}, http.StatusOK)
	if got := memory.Monitoring[monitoring.ID]; got.Status != "VERIFIED" || got.Realization.Status != "VERIFIED" || got.Realization.RevisionNumber != 2 {
		t.Fatalf("status akhir revisi tidak sesuai: %+v", got)
	}
	assertAuditContains(t, memory.Audit, "SUBMISSION_REVISION_REQUESTED", "Nilai realisasi perlu dikoreksi berdasarkan hasil review.")
	assertAuditContains(t, memory.Audit, "SUBMISSION_RESUBMITTED", "")
	assertAuditContains(t, memory.Audit, "SUBMISSION_VERIFIED", "Koreksi telah sesuai.")

}

func TestManualFullExcelPipelineRejectsInvalidWorkflowPayloads(t *testing.T) {
	_, server, client, _, checklist, monitoring := prepareManualPipeline(t, "PAYLOAD", nil)
	login(t, client, server.URL, "satker@emonev.local")
	doJSONStatus(t, client, http.MethodPut, server.URL+"/api/v1/satker/checklists/"+checklist.ID+"/items/"+checklist.Items[0].ID+"/confirmation", map[string]any{"confirmed": true, "version": 0}, http.StatusOK)
	postJSONStatus(t, client, server.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/submit", nil, http.StatusOK)
	login(t, client, server.URL, "pimpinan@emonev.local")
	postJSONStatus(t, client, server.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/start-review", nil, http.StatusOK)
	postJSONStatus(t, client, server.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/request-revision", map[string]string{"reason": ""}, http.StatusUnprocessableEntity)
	postJSONStatus(t, client, server.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/verify", map[string]any{"confirmation": false}, http.StatusUnprocessableEntity)
}

func TestManualFullExcelPipelineNegativeValidations(t *testing.T) {
	t.Run("HPS melebihi Pagu tanpa commit parsial", func(t *testing.T) {
		memory, server, client, job, _, monitoring := prepareManualPipelineUntilSatker(t, "NEG-HPS", func(workbook *excelize.File) {
			setImportRow(t, workbook, "Paket", 5, []any{"", "", "CHK-MANUAL-NEG-HPS", "ITEM-MANUAL-NEG-HPS", "PKG-MANUAL-NEG-HPS", "Paket uji pipeline", "1.02.01.2.01.01", 3_000_000_001, "ACTIVE"})
		})
		before := memory.Monitoring[monitoring.ID]
		postJSONStatus(t, client, server.URL+"/api/v1/satker/imports/"+job.ID+"/approve", map[string]string{"previewVersion": job.PreviewVersion}, http.StatusConflict)
		after := memory.Monitoring[monitoring.ID]
		if after.OperationalVersion != before.OperationalVersion || len(after.Packages) != len(before.Packages) || after.Realization.Version != before.Realization.Version {
			t.Fatalf("approval gagal menghasilkan commit parsial: sebelum=%+v sesudah=%+v", before, after)
		}
	})

	t.Run("dua Penawaran terpilih tanpa commit parsial", func(t *testing.T) {
		memory, server, client, job, _, monitoring := prepareManualPipelineUntilSatker(t, "NEG-OFFER", func(workbook *excelize.File) {
			setImportRow(t, workbook, "Penawaran", 6, []any{"", "", "PKG-MANUAL-NEG-OFFER", "OFF-MANUAL-NEG-OFFER-002", "PT Uji Manual Dua", 850_000_000, true, "", "ACTIVE"})
		})
		before := memory.Monitoring[monitoring.ID]
		postJSONStatus(t, client, server.URL+"/api/v1/satker/imports/"+job.ID+"/approve", map[string]string{"previewVersion": job.PreviewVersion}, http.StatusConflict)
		after := memory.Monitoring[monitoring.ID]
		if after.OperationalVersion != before.OperationalVersion || len(after.Packages) != len(before.Packages) {
			t.Fatalf("approval gagal menghasilkan commit parsial: sebelum=%+v sesudah=%+v", before, after)
		}
	})

	t.Run("Realisasi keuangan melebihi Pagu tanpa commit parsial", func(t *testing.T) {
		memory, server, client, job, _, monitoring := prepareManualPipelineUntilSatker(t, "NEG-REAL", func(workbook *excelize.File) {
			setImportRow(t, workbook, "Realisasi", 6, []any{"", "", "REAL-MANUAL-NEG-REAL", "CHK-MANUAL-NEG-REAL", "ITEM-MANUAL-NEG-REAL", "IK-FIN-001", "Q2", "FINANCIAL", "CUMULATIVE", "3000000001", "", "", "", "DRAFT"})
		})
		before := memory.Monitoring[monitoring.ID]
		postJSONStatus(t, client, server.URL+"/api/v1/satker/imports/"+job.ID+"/approve", map[string]string{"previewVersion": job.PreviewVersion}, http.StatusConflict)
		after := memory.Monitoring[monitoring.ID]
		if after.OperationalVersion != before.OperationalVersion || len(after.Packages) != len(before.Packages) || after.Realization.Version != before.Realization.Version {
			t.Fatalf("approval gagal menghasilkan commit parsial: sebelum=%+v sesudah=%+v", before, after)
		}
	})

	t.Run("konflik row version ditolak saat upload", func(t *testing.T) {
		memory := store.NewMemory()
		server := httptest.NewServer(New(memory))
		t.Cleanup(server.Close)
		jar, _ := cookiejar.New(nil)
		client := &http.Client{Jar: jar}
		login(t, client, server.URL, "admin@emonev.local")
		workbook, err := excelize.OpenReader(bytes.NewReader(downloadOfficialWorkbook(t, client, server.URL)))
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _ = workbook.Close() })
		if err := workbook.SetCellValue("Struktur", "B5", 999); err != nil {
			t.Fatal(err)
		}
		buffer, err := workbook.WriteToBuffer()
		if err != nil {
			t.Fatal(err)
		}
		job, status := uploadWorkbookResult(t, client, server.URL, buffer.Bytes())
		if status != http.StatusUnprocessableEntity || job.Status != "FAILED" || job.ErrorRows == 0 {
			t.Fatalf("upload konflik versi status=%d job=%+v", status, job)
		}
		found := false
		for _, section := range job.Sections {
			for _, problem := range section.Errors {
				if problem.Field == "_row_version" {
					found = true
				}
			}
		}
		if !found {
			t.Fatal("error _row_version tidak ditemukan pada preview")
		}
	})

	t.Run("Satker scope lain tidak melihat atau memproses job", func(t *testing.T) {
		memory, server, client, job, _, _ := prepareManualPipelineUntilSatker(t, "NEG-SCOPE", nil)
		other := memory.Users["satker@emonev.local"]
		other.ID = "user-satker-other"
		other.Identifier = "satker.other@emonev.local"
		other.Name = "Operator Satker Lain"
		other.OrganizationScopeIDs = []string{"org-edu"}
		memory.Users[other.Identifier] = other
		login(t, client, server.URL, other.Identifier)
		response, err := client.Get(server.URL + "/api/v1/satker/imports")
		if err != nil {
			t.Fatal(err)
		}
		defer response.Body.Close()
		var list struct {
			Data []domain.ImportJob `json:"data"`
		}
		if response.StatusCode != http.StatusOK || json.NewDecoder(response.Body).Decode(&list) != nil {
			t.Fatalf("list import scope lain status=%d", response.StatusCode)
		}
		for _, candidate := range list.Data {
			if candidate.ID == job.ID {
				t.Fatal("job OPD-001 muncul pada Satker scope lain")
			}
		}
		postJSONStatus(t, client, server.URL+"/api/v1/satker/imports/"+job.ID+"/approve", map[string]string{"previewVersion": job.PreviewVersion}, http.StatusConflict)
	})

	t.Run("approval dua kali idempoten", func(t *testing.T) {
		memory, server, client, job, checklist, monitoring := prepareManualPipelineUntilSatker(t, "NEG-IDEMPOTENT", nil)
		login(t, client, server.URL, "pimpinan@emonev.local")
		postJSONStatus(t, client, server.URL+"/api/v1/pimpinan/imports/"+job.ID+"/approve", map[string]string{"previewVersion": job.PreviewVersion}, http.StatusOK)
		persistedChecklist := memory.Checklists[checklist.ID]
		if len(persistedChecklist.Items) != 1 {
			t.Fatalf("butir checklist terduplikasi: %+v", persistedChecklist.Items)
		}
		login(t, client, server.URL, "satker@emonev.local")
		postJSONStatus(t, client, server.URL+"/api/v1/satker/imports/"+job.ID+"/approve", map[string]string{"previewVersion": job.PreviewVersion}, http.StatusOK)
		first := memory.Monitoring[monitoring.ID]
		postJSONStatus(t, client, server.URL+"/api/v1/satker/imports/"+job.ID+"/approve", map[string]string{"previewVersion": job.PreviewVersion}, http.StatusOK)
		second := memory.Monitoring[monitoring.ID]
		if len(second.Packages) != len(first.Packages) || len(second.Packages[0].Offers) != len(first.Packages[0].Offers) || second.OperationalVersion != first.OperationalVersion {
			t.Fatalf("approval kedua mengubah data: pertama=%+v kedua=%+v", first, second)
		}
	})

	t.Run("import tidak menimpa Monitoring Item terverifikasi", func(t *testing.T) {
		memory, server, client, job, _, monitoring := prepareManualPipelineUntilSatker(t, "NEG-VERIFIED", nil)
		monitoring.Status = "VERIFIED"
		monitoring.Realization.Status = "VERIFIED"
		memory.Monitoring[monitoring.ID] = monitoring
		before := memory.Monitoring[monitoring.ID]
		postJSONStatus(t, client, server.URL+"/api/v1/satker/imports/"+job.ID+"/approve", map[string]string{"previewVersion": job.PreviewVersion}, http.StatusConflict)
		after := memory.Monitoring[monitoring.ID]
		if after.OperationalVersion != before.OperationalVersion || len(after.Packages) != len(before.Packages) || after.Realization.Version != before.Realization.Version || after.Status != "VERIFIED" {
			t.Fatalf("import mengubah data terverifikasi: sebelum=%+v sesudah=%+v", before, after)
		}
	})

	t.Run("perubahan import membatalkan konfirmasi lama", func(t *testing.T) {
		memory, server, client, job, checklist, monitoring := prepareManualPipelineUntilSatker(t, "INVALIDATE", nil)
		key := confirmationKey(checklist.ID, checklist.Items[0].ID)
		memory.ChecklistConfirmations[key] = domain.ChecklistConfirmation{ChecklistID: checklist.ID, ChecklistItemID: checklist.Items[0].ID, MonitoringItemID: monitoring.ID, OrganizationID: monitoring.OrganizationID, Confirmed: true, OperationalVersion: monitoring.OperationalVersion, Version: 1}
		postJSONStatus(t, client, server.URL+"/api/v1/satker/imports/"+job.ID+"/approve", map[string]string{"previewVersion": job.PreviewVersion}, http.StatusOK)
		if _, exists := memory.ChecklistConfirmations[key]; exists {
			t.Fatal("konfirmasi lama tidak dibatalkan setelah data operasional berubah")
		}
		assertAuditContains(t, memory.Audit, "CHECKLIST_ITEM_CONFIRMATION_INVALIDATED", "Data operasional berubah")
	})
}

func TestPlanningOnlyWorkbookDoesNotCreateContradictorySatkerStage(t *testing.T) {
	memory := store.NewMemory()
	server := httptest.NewServer(New(memory))
	t.Cleanup(server.Close)
	jar, _ := cookiejar.New(nil)
	client := &http.Client{Jar: jar}

	login(t, client, server.URL, "admin@emonev.local")
	workbook, err := excelize.OpenReader(bytes.NewReader(downloadOfficialWorkbook(t, client, server.URL)))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = workbook.Close() })
	setImportRow(t, workbook, "Target", 5, []any{"", "", "OPD-001", "IK-001", "2026", "PERIOD", "Q2", "PERFORMANCE", "PERIODIC", "80", "ACTIVE"})
	buffer, err := workbook.WriteToBuffer()
	if err != nil {
		t.Fatal(err)
	}
	job := uploadWorkbook(t, client, server.URL, buffer.Bytes())
	postJSONStatus(t, client, server.URL+"/api/v1/admin/imports/"+job.ID+"/confirm", map[string]string{"previewVersion": job.PreviewVersion}, http.StatusAccepted)

	login(t, client, server.URL, "pimpinan@emonev.local")
	postJSONStatus(t, client, server.URL+"/api/v1/pimpinan/imports/"+job.ID+"/approve", map[string]string{"previewVersion": job.PreviewVersion}, http.StatusOK)
	completed := memory.Imports[job.ID]
	if completed.Status != "COMPLETED" {
		t.Fatalf("planning-only job status=%s", completed.Status)
	}
	for key := range completed.Approvals {
		if len(key) >= len("SATKER:") && key[:len("SATKER:")] == "SATKER:" {
			t.Fatalf("planning-only job memiliki approval Satker: %#v", completed.Approvals)
		}
	}
	for _, section := range completed.Sections {
		if section.OwnerRole == domain.RoleSatker && section.Status != "COMPLETED" {
			t.Fatalf("section Satker kosong kontradiktif: %+v", section)
		}
	}

	login(t, client, server.URL, "satker@emonev.local")
	response, err := client.Get(server.URL + "/api/v1/satker/imports")
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	var list struct {
		Data []domain.ImportJob `json:"data"`
	}
	if response.StatusCode != http.StatusOK || json.NewDecoder(response.Body).Decode(&list) != nil {
		t.Fatalf("list import Satker status=%d", response.StatusCode)
	}
	for _, candidate := range list.Data {
		if candidate.ID == job.ID {
			t.Fatal("planning-only job muncul pada antrean Satker")
		}
	}
}

func TestOperationalImportRowsAreIdempotentAcrossJobs(t *testing.T) {
	monitoring := map[string]domain.MonitoringItem{
		"monitor-1": {
			ID: "monitor-1", OrganizationID: "org-health", Status: "DRAFT", OperationalVersion: 1,
			BudgetVersion: domain.BudgetVersion{Amount: 3_000_000_000},
			Realization:   domain.Realization{ID: "realization-1", MonitoringItemID: "monitor-1", Status: "DRAFT", Version: 1},
		},
	}
	checklists := map[string]domain.Checklist{
		"checklist-1": {ID: "checklist-1", Code: "CHK-IDEMPOTENT", OrganizationID: "org-health", Items: []domain.ChecklistItem{{ID: "item-1", Code: "ITEM-IDEMPOTENT", MonitoringItemID: "monitor-1"}}},
	}
	rows := []domain.ImportRow{
		{Sheet: "Paket", RowNumber: 5, Valid: true, Values: map[string]string{"checklist_code": "CHK-IDEMPOTENT", "checklist_item_code": "ITEM-IDEMPOTENT", "package_code": "PKG-1", "package_name": "Paket satu", "hps_idr": "1000000000", "status": "ACTIVE"}},
		{Sheet: "Penawaran", RowNumber: 5, Valid: true, Values: map[string]string{"package_code": "PKG-1", "offer_code": "OFF-1", "vendor_name": "PT Satu", "amount_idr": "900000000", "selected": "true", "status": "ACTIVE"}},
		{Sheet: "Realisasi", RowNumber: 5, Valid: true, Values: map[string]string{"checklist_code": "CHK-IDEMPOTENT", "checklist_item_code": "ITEM-IDEMPOTENT", "realization_code": "REAL-1", "dimension": "PERFORMANCE", "actual_value": "75", "notes": "Capaian"}},
		{Sheet: "Realisasi", RowNumber: 6, Valid: true, Values: map[string]string{"checklist_code": "CHK-IDEMPOTENT", "checklist_item_code": "ITEM-IDEMPOTENT", "realization_code": "REAL-1", "dimension": "FINANCIAL", "actual_value": "500000000", "notes": "Capaian"}},
	}
	changed, err := commitOperationalRows(rows, "org-health", checklists, monitoring)
	if err != nil || len(changed) != 1 {
		t.Fatalf("commit pertama gagal: changed=%v err=%v", changed, err)
	}
	first := monitoring["monitor-1"]
	changed, err = commitOperationalRows(rows, "org-health", checklists, monitoring)
	if err != nil {
		t.Fatal(err)
	}
	second := monitoring["monitor-1"]
	if len(changed) != 0 || second.OperationalVersion != first.OperationalVersion || second.Realization.Version != first.Realization.Version || second.Packages[0].Version != first.Packages[0].Version {
		t.Fatalf("import identik mengubah versi: changed=%v first=%+v second=%+v", changed, first, second)
	}
}

func TestPimpinanRejectsLegacyImportWithMissingPlanningRows(t *testing.T) {
	memory := store.NewMemory()
	memory.Imports["truncated-import"] = domain.ImportJob{
		ID:             "truncated-import",
		FileName:       "legacy-truncated.xlsx",
		Status:         "AWAITING_APPROVAL",
		PreviewVersion: "preview-truncated",
		Approvals:      map[string]string{"ADMIN": "COMPLETED", "PIMPINAN": "PENDING"},
		Sections: []domain.ImportSection{
			{Name: "Struktur", OwnerRole: domain.RoleAdmin, Status: "COMPLETED", TotalRows: 1},
			{Name: "Target", OwnerRole: domain.RolePimpinan, Status: "AWAITING_APPROVAL", TotalRows: 1},
		},
		Rows: []domain.ImportRow{{Sheet: "Struktur", RowNumber: 5, Valid: true}},
	}
	server := httptest.NewServer(New(memory))
	defer server.Close()
	jar, _ := cookiejar.New(nil)
	client := &http.Client{Jar: jar}
	login(t, client, server.URL, "pimpinan@emonev.local")

	postJSONStatus(t, client, server.URL+"/api/v1/pimpinan/imports/truncated-import/approve", map[string]string{"previewVersion": "preview-truncated"}, http.StatusConflict)
	if memory.Imports["truncated-import"].Approvals["PIMPINAN"] != "PENDING" {
		t.Fatalf("job staging tidak lengkap seharusnya tidak selesai: %#v", memory.Imports["truncated-import"].Approvals)
	}
}

func setImportRow(t *testing.T, workbook *excelize.File, sheet string, row int, values []any) {
	t.Helper()
	cell, _ := excelize.CoordinatesToCellName(1, row)
	if err := workbook.SetSheetRow(sheet, cell, &values); err != nil {
		t.Fatal(err)
	}
}

func uploadWorkbook(t *testing.T, client *http.Client, baseURL string, data []byte) domain.ImportJob {
	t.Helper()
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	_ = writer.WriteField("resourceType", "FULL_WORKBOOK")
	part, err := writer.CreateFormFile("file", "pipeline.xlsx")
	if err != nil {
		t.Fatal(err)
	}
	_, _ = part.Write(data)
	_ = writer.Close()
	request, _ := http.NewRequest(http.MethodPost, baseURL+"/api/v1/admin/imports", &body)
	request.Header.Set("Content-Type", writer.FormDataContentType())
	response, err := client.Do(request)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusAccepted {
		raw, _ := io.ReadAll(response.Body)
		t.Fatalf("upload status=%d body=%s", response.StatusCode, raw)
	}
	var result struct {
		Data domain.ImportJob `json:"data"`
	}
	if err := json.NewDecoder(response.Body).Decode(&result); err != nil {
		t.Fatal(err)
	}
	return result.Data
}

func postJSONStatus(t *testing.T, client *http.Client, url string, input any, expected int) {
	t.Helper()
	doJSONStatus(t, client, http.MethodPost, url, input, expected)
}

func doJSONStatus(t *testing.T, client *http.Client, method, url string, input any, expected int) {
	t.Helper()
	body, _ := json.Marshal(input)
	request, _ := http.NewRequest(method, url, bytes.NewReader(body))
	request.Header.Set("Content-Type", "application/json")
	response, err := client.Do(request)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != expected {
		raw, _ := io.ReadAll(response.Body)
		t.Fatalf("%s %s status=%d body=%s", method, url, response.StatusCode, raw)
	}
}

func prepareManualPipeline(t *testing.T, suffix string, modify func(*excelize.File)) (*store.Memory, *httptest.Server, *http.Client, domain.ImportJob, domain.Checklist, domain.MonitoringItem) {
	t.Helper()
	memory, server, client, job, checklist, monitoring := prepareManualPipelineUntilSatker(t, suffix, modify)
	postJSONStatus(t, client, server.URL+"/api/v1/satker/imports/"+job.ID+"/approve", map[string]string{"previewVersion": job.PreviewVersion}, http.StatusOK)
	monitoring = memory.Monitoring[monitoring.ID]
	if memory.Imports[job.ID].Status != "COMPLETED" {
		t.Fatalf("status import setelah Satker=%s", memory.Imports[job.ID].Status)
	}
	if len(monitoring.Packages) != 1 || monitoring.Packages[0].HPS != 1_000_000_000 || len(monitoring.Packages[0].Offers) != 1 || !monitoring.Packages[0].Offers[0].Selected || monitoring.Packages[0].Offers[0].Amount != 900_000_000 {
		t.Fatalf("Paket/Penawaran hasil import tidak sesuai: %+v", monitoring.Packages)
	}
	if monitoring.Realization.Performance != "75" || monitoring.Realization.Financial != 500_000_000 || monitoring.Status != "DRAFT" || monitoring.Realization.Status != "DRAFT" {
		t.Fatalf("Realisasi hasil import tidak sesuai: %+v", monitoring)
	}
	login(t, client, server.URL, "pimpinan@emonev.local")
	postJSONStatus(t, client, server.URL+"/api/v1/pimpinan/checklists/"+checklist.ID+"/publish", nil, http.StatusOK)
	if got := memory.Checklists[checklist.ID]; got.Status != "PUBLISHED" {
		t.Fatalf("status checklist=%s", got.Status)
	}
	return memory, server, client, job, checklist, monitoring
}

func prepareManualPipelineUntilSatker(t *testing.T, suffix string, modify func(*excelize.File)) (*store.Memory, *httptest.Server, *http.Client, domain.ImportJob, domain.Checklist, domain.MonitoringItem) {
	t.Helper()
	memory := store.NewMemory()
	server := httptest.NewServer(New(memory))
	t.Cleanup(server.Close)
	jar, _ := cookiejar.New(nil)
	client := &http.Client{Jar: jar}
	login(t, client, server.URL, "admin@emonev.local")

	workbook, err := excelize.OpenReader(bytes.NewReader(downloadOfficialWorkbook(t, client, server.URL)))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = workbook.Close() })
	checklistCode := "CHK-MANUAL-" + suffix
	itemCode := "ITEM-MANUAL-" + suffix
	packageCode := "PKG-MANUAL-" + suffix
	realizationCode := "REAL-MANUAL-" + suffix
	setImportRow(t, workbook, "Target", 5, []any{"", "", "OPD-001", "IK-001", "2026", "PERIOD", "Q2", "PERFORMANCE", "PERIODIC", "80", "ACTIVE"})
	setImportRow(t, workbook, "Checklist", 5, []any{"", "", checklistCode, "Checklist uji pipeline penuh", "OPD-001", "2026", "Q2", "2026-12-31", "DRAFT"})
	setImportRow(t, workbook, "Checklist_Item", 5, []any{"", "", checklistCode, itemCode, "1.02.01.2.01", "1.02.01.2.01.01", "IK-001", "IK-FIN-001", true, true, true, true, true, false})
	setImportRow(t, workbook, "Paket", 5, []any{"", "", checklistCode, itemCode, packageCode, "Paket uji pipeline", "1.02.01.2.01.01", 1_000_000_000, "ACTIVE"})
	setImportRow(t, workbook, "Penawaran", 5, []any{"", "", packageCode, "OFF-MANUAL-" + suffix, "PT Uji Manual", 900_000_000, true, "", "ACTIVE"})
	setImportRow(t, workbook, "Realisasi", 5, []any{"", "", realizationCode, checklistCode, itemCode, "IK-001", "Q2", "PERFORMANCE", "PERIODIC", "75", "", "", "", "DRAFT"})
	setImportRow(t, workbook, "Realisasi", 6, []any{"", "", realizationCode, checklistCode, itemCode, "IK-FIN-001", "Q2", "FINANCIAL", "CUMULATIVE", "500000000", "", "", "", "DRAFT"})
	if modify != nil {
		modify(workbook)
	}
	buffer, err := workbook.WriteToBuffer()
	if err != nil {
		t.Fatal(err)
	}
	job := uploadWorkbook(t, client, server.URL, buffer.Bytes())
	if job.ErrorRows != 0 || len(job.Sections) != 11 {
		t.Fatalf("preview tidak valid: sections=%d errorRows=%d", len(job.Sections), job.ErrorRows)
	}
	for _, section := range job.Sections {
		if section.ErrorRows != 0 || section.Status != "READY_FOR_PREVIEW" {
			t.Fatalf("section preview tidak siap: %+v", section)
		}
	}
	postJSONStatus(t, client, server.URL+"/api/v1/admin/imports/"+job.ID+"/confirm", map[string]string{"previewVersion": job.PreviewVersion}, http.StatusAccepted)
	confirmedJob := memory.Imports[job.ID]
	if confirmedJob.Status != "AWAITING_APPROVAL" || confirmedJob.Approvals["ADMIN"] != "COMPLETED" {
		t.Fatalf("hasil konfirmasi Admin=%+v", confirmedJob)
	}
	for _, section := range confirmedJob.Sections {
		if section.OwnerRole == domain.RoleAdmin && section.Status != "COMPLETED" {
			t.Fatalf("section Admin belum selesai: %+v", section)
		}
	}

	login(t, client, server.URL, "pimpinan@emonev.local")
	postJSONStatus(t, client, server.URL+"/api/v1/pimpinan/imports/"+job.ID+"/approve", map[string]string{"previewVersion": job.PreviewVersion}, http.StatusOK)
	var target domain.Target
	for _, candidate := range memory.Targets {
		if candidate.OrganizationID == "org-health" && candidate.IndicatorCode == "IK-001" && candidate.PeriodID == "period-q2" {
			target = candidate
		}
	}
	if target.ID == "" || target.Value != "80" {
		t.Fatalf("Target Q2 hasil import=%+v", target)
	}
	var checklist domain.Checklist
	for _, candidate := range memory.Checklists {
		if candidate.Code == checklistCode {
			checklist = candidate
		}
	}
	if checklist.ID == "" || checklist.Status != "DRAFT" || len(checklist.Items) != 1 {
		t.Fatalf("Checklist hasil import=%+v", checklist)
	}
	monitoring := memory.Monitoring[checklist.Items[0].MonitoringItemID]
	if monitoring.ID == "" || monitoring.OrganizationID != "org-health" || memory.Imports[job.ID].Approvals["SATKER:org-health"] != "PENDING" {
		t.Fatalf("Monitoring/scope hasil import tidak sesuai: monitoring=%+v approvals=%+v", monitoring, memory.Imports[job.ID].Approvals)
	}
	login(t, client, server.URL, "satker@emonev.local")
	return memory, server, client, job, checklist, monitoring
}

func uploadWorkbookResult(t *testing.T, client *http.Client, baseURL string, data []byte) (domain.ImportJob, int) {
	t.Helper()
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	_ = writer.WriteField("resourceType", "FULL_WORKBOOK")
	part, err := writer.CreateFormFile("file", "pipeline.xlsx")
	if err != nil {
		t.Fatal(err)
	}
	_, _ = part.Write(data)
	_ = writer.Close()
	request, _ := http.NewRequest(http.MethodPost, baseURL+"/api/v1/admin/imports", &body)
	request.Header.Set("Content-Type", writer.FormDataContentType())
	response, err := client.Do(request)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	var result struct {
		Data domain.ImportJob `json:"data"`
	}
	if err := json.NewDecoder(response.Body).Decode(&result); err != nil {
		t.Fatal(err)
	}
	return result.Data, response.StatusCode
}

func assertAuditContains(t *testing.T, events []domain.AuditEvent, action, reason string) {
	t.Helper()
	for _, event := range events {
		if event.Action == action && (reason == "" || event.Reason == reason) {
			return
		}
	}
	t.Fatalf("audit action=%s reason=%q tidak ditemukan: %+v", action, reason, events)
}
