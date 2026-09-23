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
	postJSONStatus(t, client, server.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/verify", nil, http.StatusOK)
	if memory.Monitoring[monitoringID].Status != "VERIFIED" {
		t.Fatalf("status akhir=%s", memory.Monitoring[monitoringID].Status)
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
