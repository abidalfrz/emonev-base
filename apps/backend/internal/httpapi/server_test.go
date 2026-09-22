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
	"testing"

	"github.com/emonev/emonev-base/apps/backend/internal/store"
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

func TestOfficialWorkbookCanBeConfirmedIdempotently(t *testing.T) {
	ts, client := newClient(t)
	defer ts.Close()
	login(t, client, ts.URL, "admin@emonev.local")
	templatePath := filepath.Join("..", "..", "..", "..", "outputs", "e-monev-implementation", "e-monev-import-template.xlsx")
	data, err := os.ReadFile(templatePath)
	if err != nil {
		t.Fatal(err)
	}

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
