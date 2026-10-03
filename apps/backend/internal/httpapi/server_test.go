package httpapi

import (
	"bytes"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/emonev/emonev-base/apps/backend/internal/domain"
	"github.com/emonev/emonev-base/apps/backend/internal/store"
	"github.com/xuri/excelize/v2"
)

func newClient(t *testing.T) (*httptest.Server, *http.Client) {
	t.Helper()
	ts := httptest.NewServer(New(store.NewMemory()))
	jar, _ := cookiejar.New(nil)
	return ts, &http.Client{Jar: jar}
}

func TestHealthAliasIsPublic(t *testing.T) {
	ts, client := newClient(t)
	defer ts.Close()
	response, err := client.Get(ts.URL + "/health")
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		t.Fatalf("status=%d", response.StatusCode)
	}
}

func TestCurrentImportWorkbookCanBeBuilt(t *testing.T) {
	memory := store.NewMemory()
	memory.MasterRecords["sub-health-03"] = domain.MasterRecord{
		ID:             "sub-health-03",
		Kind:           "SUBACTIVITY",
		OrganizationID: "org-health",
		ParentID:       "activity-health",
		Code:           "1.02.01.2.01.03",
		Name:           "Pelayanan Kesehatan Bergerak",
		Status:         "ACTIVE",
		RowVersion:     4,
	}
	data, err := buildCurrentImportWorkbook(resolveImportTemplatePath(""), memory.Organizations, memory.MasterRecords, time.Now())
	if err != nil {
		t.Fatal(err)
	}
	if len(data) < 4 || string(data[:2]) != "PK" {
		t.Fatal("hasil generator bukan XLSX")
	}
	sheets, err := readWorkbookRows(data)
	if err != nil {
		t.Fatal(err)
	}
	if len(sheets["Struktur"]) != 4 {
		t.Fatalf("jumlah baris Struktur=%d", len(sheets["Struktur"]))
	}
	found := false
	for _, row := range sheets["Struktur"] {
		if row.values["_record_id"] == "sub-health-03" && row.values["_row_version"] == "4" {
			found = true
		}
	}
	if !found {
		t.Fatal("record dinamis tidak ditemukan pada workbook")
	}
}

func TestOfficialWorkbookCanBeConfirmedIdempotently(t *testing.T) {
	ts, client := newClient(t)
	defer ts.Close()
	login(t, client, ts.URL, "admin@emonev.local")
	data := downloadOfficialWorkbook(t, client, ts.URL)

	upload := func() struct{ ID, PreviewVersion, Status string } {
		var body bytes.Buffer
		writer := multipart.NewWriter(&body)
		_ = writer.WriteField("resourceType", "FULL_WORKBOOK")
		part, createErr := writer.CreateFormFile("file", "e-monev-import-template.xlsx")
		if createErr != nil {
			t.Fatal(createErr)
		}
		_, _ = part.Write(data)
		_ = writer.Close()
		request, _ := http.NewRequest(http.MethodPost, ts.URL+"/api/v1/admin/imports", &body)
		request.Header.Set("Content-Type", writer.FormDataContentType())
		response, requestErr := client.Do(request)
		if requestErr != nil {
			t.Fatal(requestErr)
		}
		defer response.Body.Close()
		if response.StatusCode != http.StatusAccepted {
			raw, _ := io.ReadAll(response.Body)
			t.Fatalf("upload status=%d body=%s", response.StatusCode, raw)
		}
		var result struct {
			Data struct {
				ID             string `json:"id"`
				PreviewVersion string `json:"previewVersion"`
				Status         string `json:"status"`
				Sections       []struct {
					Name      string `json:"name"`
					ErrorRows int    `json:"errorRows"`
				} `json:"sections"`
			} `json:"data"`
		}
		if err := json.NewDecoder(response.Body).Decode(&result); err != nil {
			t.Fatal(err)
		}
		for _, section := range result.Data.Sections {
			if section.Name == "Struktur" || section.Name == "Tolok_Ukur" || section.Name == "Indikator" {
				if section.ErrorRows != 0 {
					t.Fatalf("section %s errors=%d", section.Name, section.ErrorRows)
				}
			}
		}
		return struct{ ID, PreviewVersion, Status string }{result.Data.ID, result.Data.PreviewVersion, result.Data.Status}
	}

	first := upload()
	confirmBody, _ := json.Marshal(map[string]string{"previewVersion": first.PreviewVersion})
	response, err := client.Post(ts.URL+"/api/v1/admin/imports/"+first.ID+"/confirm", "application/json", bytes.NewReader(confirmBody))
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusAccepted {
		raw, _ := io.ReadAll(response.Body)
		t.Fatalf("confirm status=%d body=%s", response.StatusCode, raw)
	}
	second := upload()
	if second.Status != "READY_FOR_PREVIEW" {
		t.Fatalf("second upload status=%s", second.Status)
	}
}

func TestConfirmImportCreatesProgramBeforeOwnerInput(t *testing.T) {
	ts, client := newClient(t)
	defer ts.Close()
	login(t, client, ts.URL, "admin@emonev.local")

	data := downloadOfficialWorkbook(t, client, ts.URL)
	workbook, err := excelize.OpenReader(bytes.NewReader(data))
	if err != nil {
		t.Fatal(err)
	}
	defer workbook.Close()
	row := []any{"", "", "OPD-001", "9.99.01", "Program Baru dari Excel", "9.99.01.1.01", "Kegiatan Baru dari Excel", "9.99.01.1.01.01", "Subkegiatan Baru dari Excel", "ACTIVE"}
	if err := workbook.SetSheetRow("Struktur", "A8", &row); err != nil {
		t.Fatal(err)
	}
	buffer, err := workbook.WriteToBuffer()
	if err != nil {
		t.Fatal(err)
	}

	var uploadBody bytes.Buffer
	writer := multipart.NewWriter(&uploadBody)
	_ = writer.WriteField("resourceType", "FULL_WORKBOOK")
	part, err := writer.CreateFormFile("file", "program-baru.xlsx")
	if err != nil {
		t.Fatal(err)
	}
	_, _ = part.Write(buffer.Bytes())
	_ = writer.Close()
	request, _ := http.NewRequest(http.MethodPost, ts.URL+"/api/v1/admin/imports", &uploadBody)
	request.Header.Set("Content-Type", writer.FormDataContentType())
	response, err := client.Do(request)
	if err != nil {
		t.Fatal(err)
	}
	if response.StatusCode != http.StatusAccepted {
		raw, _ := io.ReadAll(response.Body)
		response.Body.Close()
		t.Fatalf("upload status=%d body=%s", response.StatusCode, raw)
	}
	var uploaded struct {
		Data domain.ImportJob `json:"data"`
	}
	if err := json.NewDecoder(response.Body).Decode(&uploaded); err != nil {
		response.Body.Close()
		t.Fatal(err)
	}
	response.Body.Close()

	confirmBody, _ := json.Marshal(map[string]string{"previewVersion": uploaded.Data.PreviewVersion})
	response, err = client.Post(ts.URL+"/api/v1/admin/imports/"+uploaded.Data.ID+"/confirm", "application/json", bytes.NewReader(confirmBody))
	if err != nil {
		t.Fatal(err)
	}
	if response.StatusCode != http.StatusAccepted {
		raw, _ := io.ReadAll(response.Body)
		response.Body.Close()
		t.Fatalf("confirm status=%d body=%s", response.StatusCode, raw)
	}
	var confirmed struct {
		Data domain.ImportJob `json:"data"`
	}
	if err := json.NewDecoder(response.Body).Decode(&confirmed); err != nil {
		response.Body.Close()
		t.Fatal(err)
	}
	response.Body.Close()
	if confirmed.Data.Status != "AWAITING_APPROVAL" {
		t.Fatalf("status setelah commit=%s", confirmed.Data.Status)
	}

	response, err = client.Get(ts.URL + "/api/v1/admin/master-data")
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	var masterData struct {
		Data struct {
			MasterRecords []domain.MasterRecord `json:"masterRecords"`
		} `json:"data"`
	}
	if err := json.NewDecoder(response.Body).Decode(&masterData); err != nil {
		t.Fatal(err)
	}
	wanted := map[string]string{
		"9.99.01":         "PROGRAM",
		"9.99.01.1.01":    "ACTIVITY",
		"9.99.01.1.01.01": "SUBACTIVITY",
	}
	for _, record := range masterData.Data.MasterRecords {
		if wanted[record.Code] == record.Kind {
			delete(wanted, record.Code)
		}
	}
	if len(wanted) != 0 {
		t.Fatalf("master data belum dibuat setelah konfirmasi: %+v", wanted)
	}
}

func TestDownloadedWorkbookUsesCurrentRowVersionAndRejectsStaleSnapshot(t *testing.T) {
	memory := store.NewMemory()
	record := memory.MasterRecords["ind-01"]
	record.RowVersion = 2
	memory.MasterRecords[record.ID] = record
	ts := httptest.NewServer(New(memory))
	defer ts.Close()
	jar, _ := cookiejar.New(nil)
	client := &http.Client{Jar: jar}
	login(t, client, ts.URL, "admin@emonev.local")

	data := downloadOfficialWorkbook(t, client, ts.URL)
	sheets, err := readWorkbookRows(data)
	if err != nil {
		t.Fatal(err)
	}
	indicatorRows := sheets["Indikator"]
	if len(indicatorRows) == 0 || indicatorRows[0].values["_record_id"] != "ind-01" || indicatorRows[0].values["_row_version"] != "2" {
		t.Fatalf("workbook tidak menggunakan versi aktif: %+v", indicatorRows)
	}

	memory.WithLock(func() {
		current := memory.MasterRecords["ind-01"]
		current.RowVersion = 3
		memory.MasterRecords[current.ID] = current
	})

	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	_ = writer.WriteField("resourceType", "FULL_WORKBOOK")
	part, err := writer.CreateFormFile("file", "snapshot-lama.xlsx")
	if err != nil {
		t.Fatal(err)
	}
	_, _ = part.Write(data)
	_ = writer.Close()
	request, _ := http.NewRequest(http.MethodPost, ts.URL+"/api/v1/admin/imports", &body)
	request.Header.Set("Content-Type", writer.FormDataContentType())
	response, err := client.Do(request)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusUnprocessableEntity {
		raw, _ := io.ReadAll(response.Body)
		t.Fatalf("status=%d body=%s", response.StatusCode, raw)
	}
	var result struct {
		Data struct {
			Sections []domain.ImportSection `json:"sections"`
		} `json:"data"`
	}
	if err := json.NewDecoder(response.Body).Decode(&result); err != nil {
		t.Fatal(err)
	}
	found := false
	for _, section := range result.Data.Sections {
		for _, rowError := range section.Errors {
			if rowError.Sheet == "Indikator" && rowError.RowNumber == 5 && rowError.Field == "_row_version" && rowError.Problem == "Versi record telah berubah" {
				found = true
			}
		}
	}
	if !found {
		t.Fatalf("error stale version tidak ditemukan: %+v", result.Data.Sections)
	}
}

func downloadOfficialWorkbook(t *testing.T, client *http.Client, baseURL string) []byte {
	t.Helper()
	response, err := client.Get(baseURL + "/api/v1/admin/import-templates/full")
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		raw, _ := io.ReadAll(response.Body)
		t.Fatalf("download status=%d body=%s", response.StatusCode, raw)
	}
	if contentType := response.Header.Get("Content-Type"); contentType != "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" {
		t.Fatalf("content-type=%s", contentType)
	}
	data, err := io.ReadAll(response.Body)
	if err != nil {
		t.Fatal(err)
	}
	if len(data) < 4 || string(data[:2]) != "PK" {
		t.Fatal("response bukan file XLSX")
	}
	return data
}

func TestAdminCanListImportHistory(t *testing.T) {
	ts, client := newClient(t)
	defer ts.Close()
	login(t, client, ts.URL, "admin@emonev.local")

	templatePath := filepath.Join("..", "..", "..", "..", "outputs", "e-monev-implementation", "e-monev-import-template.xlsx")
	data, err := os.ReadFile(templatePath)
	if err != nil {
		t.Fatal(err)
	}
	var uploadBody bytes.Buffer
	writer := multipart.NewWriter(&uploadBody)
	_ = writer.WriteField("resourceType", "FULL_WORKBOOK")
	part, err := writer.CreateFormFile("file", "riwayat-import.xlsx")
	if err != nil {
		t.Fatal(err)
	}
	_, _ = part.Write(data)
	_ = writer.Close()
	request, _ := http.NewRequest(http.MethodPost, ts.URL+"/api/v1/admin/imports", &uploadBody)
	request.Header.Set("Content-Type", writer.FormDataContentType())
	response, err := client.Do(request)
	if err != nil {
		t.Fatal(err)
	}
	response.Body.Close()
	if response.StatusCode != http.StatusAccepted {
		t.Fatalf("upload status=%d", response.StatusCode)
	}

	response, err = client.Get(ts.URL + "/api/v1/admin/imports?page=1&pageSize=20&search=riwayat")
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		t.Fatalf("list status=%d", response.StatusCode)
	}
	var result struct {
		Data []struct {
			FileName string `json:"fileName"`
			Rows     []any  `json:"rows"`
		} `json:"data"`
		Meta struct {
			Page       int `json:"page"`
			TotalItems int `json:"totalItems"`
		} `json:"meta"`
	}
	if err := json.NewDecoder(response.Body).Decode(&result); err != nil {
		t.Fatal(err)
	}
	if result.Meta.Page != 1 || result.Meta.TotalItems != 1 || len(result.Data) != 1 {
		t.Fatalf("unexpected pagination: %+v", result.Meta)
	}
	if result.Data[0].FileName != "riwayat-import.xlsx" || len(result.Data[0].Rows) != 0 {
		t.Fatalf("unexpected summary: %+v", result.Data[0])
	}
}

func login(t *testing.T, client *http.Client, base, identifier string) {
	t.Helper()
	body, _ := json.Marshal(map[string]string{"identifier": identifier, "password": "Demo123!"})
	response, err := client.Post(base+"/api/v1/auth/login", "application/json", bytes.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		data, _ := io.ReadAll(response.Body)
		t.Fatalf("login failed: %s", data)
	}
}

func TestBudgetTransferCreatesTwoVersions(t *testing.T) {
	ts, client := newClient(t)
	defer ts.Close()
	login(t, client, ts.URL, "pimpinan@emonev.local")
	previewBody, _ := json.Marshal(map[string]any{"sourceBudgetId": "budget-health", "destinationBudgetId": "budget-edu", "amount": int64(100_000_000)})
	response, err := client.Post(ts.URL+"/api/v1/pimpinan/budget-transfers/preview", "application/json", bytes.NewReader(previewBody))
	if err != nil {
		t.Fatal(err)
	}
	var preview struct {
		Data struct {
			PreviewVersion string `json:"previewVersion"`
		} `json:"data"`
	}
	_ = json.NewDecoder(response.Body).Decode(&preview)
	response.Body.Close()
	if response.StatusCode != http.StatusOK {
		t.Fatalf("preview status %d", response.StatusCode)
	}
	confirmBody, _ := json.Marshal(map[string]string{"previewVersion": preview.Data.PreviewVersion, "reason": "Penyesuaian kebutuhan antar subkegiatan"})
	response, err = client.Post(ts.URL+"/api/v1/pimpinan/budget-transfers/confirm", "application/json", bytes.NewReader(confirmBody))
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusCreated {
		data, _ := io.ReadAll(response.Body)
		t.Fatalf("confirm: %s", data)
	}
}

func TestSatkerCannotCreateBudget(t *testing.T) {
	ts, client := newClient(t)
	defer ts.Close()
	login(t, client, ts.URL, "satker@emonev.local")
	response, err := client.Post(ts.URL+"/api/v1/pimpinan/budgets", "application/json", bytes.NewBufferString(`{}`))
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusForbidden {
		t.Fatalf("status=%d", response.StatusCode)
	}
}

func TestPublishedChecklistIsConfirmedByScopedSatkerAndGatesSubmit(t *testing.T) {
	memory := store.NewMemory()
	memory.Targets["target-health-q2"] = domain.Target{ID: "target-health-q2", OrganizationID: "org-health", IndicatorID: "ind-01", IndicatorCode: "IK-001", FiscalYearID: "fy-2026", TargetHorizon: "PERIOD", PeriodID: "period-q2", Dimension: "PERFORMANCE", ValueType: "PERIODIC", Value: "80", Status: "ACTIVE", Version: 1}
	ts := httptest.NewServer(New(memory))
	defer ts.Close()

	newSession := func(identifier string) *http.Client {
		jar, _ := cookiejar.New(nil)
		client := &http.Client{Jar: jar}
		login(t, client, ts.URL, identifier)
		return client
	}
	pimpinan := newSession("pimpinan@emonev.local")
	satker := newSession("satker@emonev.local")

	createBody, _ := json.Marshal(map[string]any{
		"code": "CHK-Q2-01", "title": "Checklist Triwulan II", "organizationId": "org-health",
		"fiscalYearId": "fy-2026", "periodId": "period-q2", "dueAt": time.Now().UTC().Add(time.Hour).Format(time.RFC3339),
		"items": []map[string]any{{"monitoringItemId": "monitor-health", "required": true, "requirePerformance": true}},
	})
	response, err := pimpinan.Post(ts.URL+"/api/v1/pimpinan/checklists", "application/json", bytes.NewReader(createBody))
	if err != nil {
		t.Fatal(err)
	}
	var created struct {
		Data domain.Checklist `json:"data"`
	}
	if err := json.NewDecoder(response.Body).Decode(&created); err != nil {
		t.Fatal(err)
	}
	response.Body.Close()
	if response.StatusCode != http.StatusCreated {
		t.Fatalf("create status=%d", response.StatusCode)
	}

	response, err = pimpinan.Post(ts.URL+"/api/v1/pimpinan/checklists/"+created.Data.ID+"/publish", "application/json", nil)
	if err != nil {
		t.Fatal(err)
	}
	response.Body.Close()
	if response.StatusCode != http.StatusOK {
		t.Fatalf("publish status=%d", response.StatusCode)
	}
	memory.WithLock(func() {
		memory.Checklists["checklist-edu"] = domain.Checklist{ID: "checklist-edu", Code: "CHK-EDU", Title: "Checklist Pendidikan", OrganizationID: "org-edu", FiscalYearID: "fy-2026", PeriodID: "period-q2", DueAt: time.Now().UTC().Add(time.Hour), Status: "PUBLISHED", Version: 1}
	})

	response, err = satker.Get(ts.URL + "/api/v1/satker/checklists")
	if err != nil {
		t.Fatal(err)
	}
	var assigned struct {
		Data []struct {
			ID    string                           `json:"id"`
			Items []struct{ ID, Readiness string } `json:"items"`
		} `json:"data"`
	}
	if err := json.NewDecoder(response.Body).Decode(&assigned); err != nil {
		t.Fatal(err)
	}
	response.Body.Close()
	if len(assigned.Data) != 1 || assigned.Data[0].Items[0].Readiness != "READY_TO_CONFIRM" {
		t.Fatalf("assigned=%+v", assigned.Data)
	}

	response, err = satker.Post(ts.URL+"/api/v1/submissions/submission-health/submit", "application/json", nil)
	if err != nil {
		t.Fatal(err)
	}
	response.Body.Close()
	if response.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("submit without confirmation status=%d", response.StatusCode)
	}

	confirmBody := bytes.NewBufferString(`{"confirmed":true,"version":0}`)
	request, _ := http.NewRequest(http.MethodPut, ts.URL+"/api/v1/satker/checklists/"+created.Data.ID+"/items/"+created.Data.Items[0].ID+"/confirmation", confirmBody)
	request.Header.Set("Content-Type", "application/json")
	response, err = satker.Do(request)
	if err != nil {
		t.Fatal(err)
	}
	response.Body.Close()
	if response.StatusCode != http.StatusOK {
		t.Fatalf("confirm status=%d", response.StatusCode)
	}

	draftBody := bytes.NewBufferString(`{"version":1,"financialActual":760000000,"performanceActual":"66","notes":"Pembaruan progres","cause":"","followUpPlan":""}`)
	request, _ = http.NewRequest(http.MethodPut, ts.URL+"/api/v1/monitoring-items/monitor-health/realization-draft", draftBody)
	request.Header.Set("Content-Type", "application/json")
	response, err = satker.Do(request)
	if err != nil {
		t.Fatal(err)
	}
	response.Body.Close()
	if response.StatusCode != http.StatusOK {
		t.Fatalf("save draft status=%d", response.StatusCode)
	}
	if len(memory.ChecklistConfirmations) != 0 {
		t.Fatal("konfirmasi harus dibatalkan ketika data berubah")
	}
}

func TestUnchangedDraftSavePreservesChecklistConfirmation(t *testing.T) {
	memory := store.NewMemory()
	monitoring := memory.Monitoring["monitor-health"]
	memory.Targets["target-health-q2"] = domain.Target{ID: "target-health-q2", OrganizationID: "org-health", IndicatorID: "ind-01", IndicatorCode: "IK-001", FiscalYearID: "fy-2026", TargetHorizon: "PERIOD", PeriodID: "period-q2", Dimension: "PERFORMANCE", ValueType: "PERIODIC", Value: "80", Status: "ACTIVE", Version: 1}
	memory.Checklists["checklist-published"] = domain.Checklist{ID: "checklist-published", Code: "CHK-IDEMPOTENT", Title: "Checklist idempotent", OrganizationID: "org-health", FiscalYearID: "fy-2026", PeriodID: "period-q2", Status: "PUBLISHED", Version: 1, Items: []domain.ChecklistItem{{ID: "item-published", MonitoringItemID: monitoring.ID, Required: true, RequirePerformance: true}}}
	key := confirmationKey("checklist-published", "item-published")
	memory.ChecklistConfirmations[key] = domain.ChecklistConfirmation{
		ChecklistID:        "checklist-published",
		ChecklistItemID:    "item-published",
		MonitoringItemID:   monitoring.ID,
		OrganizationID:     monitoring.OrganizationID,
		Confirmed:          true,
		OperationalVersion: monitoring.OperationalVersion,
		Version:            1,
	}
	versionBefore := monitoring.Realization.Version
	operationalVersionBefore := monitoring.OperationalVersion
	auditCountBefore := len(memory.Audit)

	ts := httptest.NewServer(New(memory))
	defer ts.Close()
	jar, _ := cookiejar.New(nil)
	client := &http.Client{Jar: jar}
	login(t, client, ts.URL, "satker@emonev.local")
	doJSONStatus(t, client, http.MethodPut, ts.URL+"/api/v1/monitoring-items/monitor-health/realization-draft", map[string]any{
		"version":           versionBefore,
		"financialActual":   monitoring.Realization.Financial,
		"performanceActual": monitoring.Realization.Performance,
		"notes":             monitoring.Realization.Notes,
		"cause":             monitoring.Realization.Cause,
		"followUpPlan":      monitoring.Realization.FollowUpPlan,
	}, http.StatusOK)

	updated := memory.Monitoring[monitoring.ID]
	if updated.Realization.Version != versionBefore || updated.OperationalVersion != operationalVersionBefore {
		t.Fatalf("save tanpa perubahan menaikkan versi: realization=%d operational=%d", updated.Realization.Version, updated.OperationalVersion)
	}
	if _, ok := memory.ChecklistConfirmations[key]; !ok {
		t.Fatal("konfirmasi checklist terhapus oleh save tanpa perubahan")
	}
	if len(memory.Audit) != auditCountBefore {
		t.Fatalf("save tanpa perubahan menambah audit: sebelum=%d sesudah=%d", auditCountBefore, len(memory.Audit))
	}
	postJSONStatus(t, client, ts.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/submit", nil, http.StatusOK)
}

func TestSubmissionExplainsMissingChecklistEvidence(t *testing.T) {
	memory := store.NewMemory()
	memory.Targets["target-health-q2"] = domain.Target{ID: "target-health-q2", OrganizationID: "org-health", IndicatorID: "ind-01", IndicatorCode: "IK-001", FiscalYearID: "fy-2026", TargetHorizon: "PERIOD", PeriodID: "period-q2", Dimension: "PERFORMANCE", ValueType: "PERIODIC", Value: "80", Status: "ACTIVE", Version: 1}
	memory.Checklists["checklist-published"] = domain.Checklist{ID: "checklist-published", Code: "CHK-EVIDENCE", Title: "Checklist bukti", OrganizationID: "org-health", FiscalYearID: "fy-2026", PeriodID: "period-q2", Status: "PUBLISHED", Version: 1, Items: []domain.ChecklistItem{{ID: "item-published", MonitoringItemID: "monitor-health", Required: true, RequireEvidence: true}}}
	monitoring := memory.Monitoring["monitor-health"]
	monitoring.Evidences = nil
	memory.Monitoring[monitoring.ID] = monitoring

	ts := httptest.NewServer(New(memory))
	defer ts.Close()
	jar, _ := cookiejar.New(nil)
	client := &http.Client{Jar: jar}
	login(t, client, ts.URL, "satker@emonev.local")
	response, err := client.Post(ts.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/submit", "application/json", nil)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("status=%d", response.StatusCode)
	}
	var result struct {
		Error struct {
			Code    string   `json:"code"`
			Message string   `json:"message"`
			Details []string `json:"details"`
		} `json:"error"`
	}
	if err := json.NewDecoder(response.Body).Decode(&result); err != nil {
		t.Fatal(err)
	}
	if result.Error.Code != "CHECKLIST_NOT_CONFIRMED" || !strings.Contains(result.Error.Message, "Bukti dukung belum tersedia") {
		t.Fatalf("error tidak menjelaskan bukti yang hilang: %+v", result.Error)
	}
	if len(result.Error.Details) != 1 || result.Error.Details[0] != "Bukti dukung belum tersedia" {
		t.Fatalf("details=%v", result.Error.Details)
	}
}

func TestSubmissionRequiresMatchingTargetBaseline(t *testing.T) {
	memory := store.NewMemory()
	ts := httptest.NewServer(New(memory))
	defer ts.Close()
	jar, _ := cookiejar.New(nil)
	client := &http.Client{Jar: jar}
	login(t, client, ts.URL, "satker@emonev.local")

	response, err := client.Post(ts.URL+"/api/v1/submissions/submission-health/submit", "application/json", nil)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("status=%d", response.StatusCode)
	}
	var result struct {
		Error struct {
			Code string `json:"code"`
		} `json:"error"`
	}
	if err := json.NewDecoder(response.Body).Decode(&result); err != nil {
		t.Fatal(err)
	}
	if result.Error.Code != "TARGET_NOT_FOUND" {
		t.Fatalf("code=%s", result.Error.Code)
	}
}

func TestSubmissionWaitsForLinkedDraftChecklistToBePublished(t *testing.T) {
	memory := store.NewMemory()
	memory.Targets["target-health-q2"] = domain.Target{ID: "target-health-q2", OrganizationID: "org-health", IndicatorID: "ind-01", IndicatorCode: "IK-001", FiscalYearID: "fy-2026", TargetHorizon: "PERIOD", PeriodID: "period-q2", Dimension: "PERFORMANCE", ValueType: "PERIODIC", Value: "80", Status: "ACTIVE", Version: 1}
	memory.Checklists["checklist-draft"] = domain.Checklist{ID: "checklist-draft", Code: "CHK-DRAFT", Title: "Checklist belum terbit", OrganizationID: "org-health", FiscalYearID: "fy-2026", PeriodID: "period-q2", Status: "DRAFT", Version: 1, Items: []domain.ChecklistItem{{ID: "item-draft", MonitoringItemID: "monitor-health", Required: true}}}
	ts := httptest.NewServer(New(memory))
	defer ts.Close()
	jar, _ := cookiejar.New(nil)
	client := &http.Client{Jar: jar}
	login(t, client, ts.URL, "satker@emonev.local")

	response, err := client.Post(ts.URL+"/api/v1/submissions/submission-health/submit", "application/json", nil)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("status=%d", response.StatusCode)
	}
	var result struct {
		Error struct {
			Code string `json:"code"`
		} `json:"error"`
	}
	if err := json.NewDecoder(response.Body).Decode(&result); err != nil {
		t.Fatal(err)
	}
	if result.Error.Code != "CHECKLIST_NOT_PUBLISHED" {
		t.Fatalf("code=%s", result.Error.Code)
	}
}

func TestSatkerCanRecoverMissingConfirmationAfterSubmission(t *testing.T) {
	memory := store.NewMemory()
	monitoring := memory.Monitoring["monitor-health"]
	monitoring.Status = "SUBMITTED"
	monitoring.Realization.Status = "SUBMITTED"
	memory.Monitoring[monitoring.ID] = monitoring
	memory.Checklists["checklist-published"] = domain.Checklist{ID: "checklist-published", Code: "CHK-MANUAL-001", Title: "Checklist uji pipeline penuh", OrganizationID: "org-health", FiscalYearID: "fy-2026", PeriodID: "period-q2", Status: "PUBLISHED", Version: 2, Items: []domain.ChecklistItem{{ID: "item-published", MonitoringItemID: "monitor-health", Required: true, RequirePerformance: true}}}
	ts := httptest.NewServer(New(memory))
	defer ts.Close()
	jar, _ := cookiejar.New(nil)
	client := &http.Client{Jar: jar}
	login(t, client, ts.URL, "satker@emonev.local")

	request, _ := http.NewRequest(http.MethodPut, ts.URL+"/api/v1/satker/checklists/checklist-published/items/item-published/confirmation", bytes.NewBufferString(`{"confirmed":true,"version":0}`))
	request.Header.Set("Content-Type", "application/json")
	response, err := client.Do(request)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		raw, _ := io.ReadAll(response.Body)
		t.Fatalf("status=%d body=%s", response.StatusCode, raw)
	}
	confirmation, ok := memory.ChecklistConfirmations["checklist-published:item-published"]
	if !ok || !confirmation.Confirmed {
		t.Fatalf("konfirmasi pemulihan tidak tersimpan: %+v", confirmation)
	}
}

func TestPackageUsesActiveBudgetAndRejectsNonEditableStatus(t *testing.T) {
	memory := store.NewMemory()
	ts := httptest.NewServer(New(memory))
	defer ts.Close()
	jar, _ := cookiejar.New(nil)
	client := &http.Client{Jar: jar}
	login(t, client, ts.URL, "satker@emonev.local")

	// Sisa Pagu setelah Realisasi adalah 2,25 miliar, tetapi HPS adalah kontrol
	// terhadap Pagu aktif dan tidak boleh dikurangi lagi dengan Realisasi.
	postJSONStatus(t, client, ts.URL+"/api/v1/monitoring-items/monitor-health/packages", map[string]any{
		"code": "PKG-ACTIVE-BUDGET", "name": "Paket sesuai Pagu aktif", "hps": 2_500_000_000,
	}, http.StatusCreated)
	postJSONStatus(t, client, ts.URL+"/api/v1/monitoring-items/monitor-health/packages", map[string]any{
		"code": "PKG-ZERO", "name": "Paket tanpa HPS", "hps": 0,
	}, http.StatusUnprocessableEntity)

	monitoring := memory.Monitoring["monitor-health"]
	monitoring.Status = "VERIFIED"
	monitoring.Realization.Status = "VERIFIED"
	memory.Monitoring[monitoring.ID] = monitoring
	postJSONStatus(t, client, ts.URL+"/api/v1/monitoring-items/monitor-health/packages", map[string]any{
		"code": "PKG-LOCKED", "name": "Paket terkunci", "hps": 100_000_000,
	}, http.StatusConflict)
	postJSONStatus(t, client, ts.URL+"/api/v1/monitoring-items/monitor-health/packages/"+monitoring.Packages[0].ID+"/offers", map[string]any{
		"code": "OFF-LOCKED", "vendor": "Penyedia", "amount": 90_000_000, "selected": true,
	}, http.StatusConflict)
}

func TestSubmissionExplainsStaleChecklistConfirmation(t *testing.T) {
	memory := store.NewMemory()
	memory.Targets["target-health-q2"] = domain.Target{ID: "target-health-q2", OrganizationID: "org-health", IndicatorID: "ind-01", IndicatorCode: "IK-001", FiscalYearID: "fy-2026", TargetHorizon: "PERIOD", PeriodID: "period-q2", Dimension: "PERFORMANCE", ValueType: "PERIODIC", Value: "80", Status: "ACTIVE", Version: 1}
	memory.Checklists["checklist-published"] = domain.Checklist{ID: "checklist-published", Code: "CHK-STALE", Title: "Checklist stale", OrganizationID: "org-health", FiscalYearID: "fy-2026", PeriodID: "period-q2", Status: "PUBLISHED", Version: 1, Items: []domain.ChecklistItem{{ID: "item-published", MonitoringItemID: "monitor-health", Required: true, RequirePerformance: true}}}
	monitoring := memory.Monitoring["monitor-health"]
	memory.ChecklistConfirmations["checklist-published:item-published"] = domain.ChecklistConfirmation{ChecklistID: "checklist-published", ChecklistItemID: "item-published", MonitoringItemID: monitoring.ID, OrganizationID: monitoring.OrganizationID, Confirmed: true, OperationalVersion: monitoring.OperationalVersion, Version: 1}
	monitoring.OperationalVersion++
	memory.Monitoring[monitoring.ID] = monitoring

	ts := httptest.NewServer(New(memory))
	defer ts.Close()
	jar, _ := cookiejar.New(nil)
	client := &http.Client{Jar: jar}
	login(t, client, ts.URL, "satker@emonev.local")
	response, err := client.Post(ts.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/submit", "application/json", nil)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("status=%d", response.StatusCode)
	}
	var result struct {
		Error struct {
			Code    string `json:"code"`
			Message string `json:"message"`
		} `json:"error"`
	}
	if err := json.NewDecoder(response.Body).Decode(&result); err != nil {
		t.Fatal(err)
	}
	if result.Error.Code != "CHECKLIST_NOT_CONFIRMED" || !strings.Contains(result.Error.Message, "konfirmasi ulang") {
		t.Fatalf("error tidak menjelaskan pemulihan: %+v", result.Error)
	}
}

func TestPimpinanCanReadSubmittedMonitoringItem(t *testing.T) {
	memory := store.NewMemory()
	monitoring := memory.Monitoring["monitor-health"]
	monitoring.Status = "SUBMITTED"
	monitoring.Realization.Status = "SUBMITTED"
	memory.Monitoring[monitoring.ID] = monitoring
	memory.Audit = append(memory.Audit, domain.AuditEvent{ID: "audit-submit", OccurredAt: time.Date(2026, 9, 23, 1, 0, 0, 0, time.UTC), Actor: "user-satker", Action: "SUBMISSION_SUBMITTED", EntityType: "Submission", EntityID: monitoring.SubmissionID})

	ts := httptest.NewServer(New(memory))
	defer ts.Close()
	jar, _ := cookiejar.New(nil)
	client := &http.Client{Jar: jar}
	login(t, client, ts.URL, "pimpinan@emonev.local")

	response, err := client.Get(ts.URL + "/api/v1/monitoring-items")
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		t.Fatalf("status=%d", response.StatusCode)
	}
	var result struct {
		Data []struct {
			Item struct {
				ID     string `json:"id"`
				Status string `json:"status"`
			} `json:"item"`
			OrganizationName string `json:"organizationName"`
			SubmittedBy      string `json:"submittedBy"`
			SubmittedAt      string `json:"submittedAt"`
		} `json:"data"`
	}
	if err := json.NewDecoder(response.Body).Decode(&result); err != nil {
		t.Fatal(err)
	}
	if len(result.Data) != 1 || result.Data[0].Item.ID != monitoring.ID || result.Data[0].Item.Status != "SUBMITTED" {
		t.Fatalf("submission tidak muncul di antrean Pimpinan: %+v", result.Data)
	}
	if result.Data[0].OrganizationName != "Dinas Kesehatan" || result.Data[0].SubmittedBy != "Operator Satker" || result.Data[0].SubmittedAt == "" {
		t.Fatalf("metadata submission tidak lengkap: %+v", result.Data[0])
	}

	response, err = client.Post(ts.URL+"/api/v1/submissions/"+monitoring.SubmissionID+"/start-review", "application/json", nil)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		raw, _ := io.ReadAll(response.Body)
		t.Fatalf("start review status=%d body=%s", response.StatusCode, raw)
	}
	if memory.Monitoring[monitoring.ID].Status != "IN_REVIEW" {
		t.Fatalf("status=%s", memory.Monitoring[monitoring.ID].Status)
	}
}

func TestChecklistReadinessRequiresPersistedEvidence(t *testing.T) {
	checklistItem := domain.ChecklistItem{RequireEvidence: true}
	monitoring := domain.MonitoringItem{OperationalVersion: 1}
	readiness, unmet := checklistReadiness(checklistItem, monitoring, domain.ChecklistConfirmation{}, false)
	if readiness != "BLOCKED" || len(unmet) != 1 {
		t.Fatalf("readiness=%s unmet=%v", readiness, unmet)
	}
	monitoring.Evidences = []domain.Evidence{{ID: "evidence-1", Status: "UPLOADED"}}
	readiness, unmet = checklistReadiness(checklistItem, monitoring, domain.ChecklistConfirmation{}, false)
	if readiness != "READY_TO_CONFIRM" || unmet == nil || len(unmet) != 0 {
		t.Fatalf("readiness=%s unmet=%v", readiness, unmet)
	}
}

func TestMonitoringRuntimeViewNormalizesNilCollections(t *testing.T) {
	memory := store.NewMemory()
	monitoring := memory.Monitoring["monitor-health"]
	monitoring.Packages = []domain.ProcurementPackage{{ID: "package-1", MonitoringItemID: monitoring.ID, Code: "PKG-1", Name: "Paket tanpa penawaran", HPS: 1_000_000}}
	monitoring.Evidences = nil
	view := (&Server{store: memory}).monitoringRuntimeView(monitoring)
	normalized := view["item"].(domain.MonitoringItem)
	if normalized.Packages == nil || normalized.Packages[0].Offers == nil || normalized.Evidences == nil {
		t.Fatalf("koleksi API belum dinormalisasi: %+v", normalized)
	}
}
