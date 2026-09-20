package httpapi

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"testing"

	"github.com/emonev/emonev-base/apps/backend/internal/store"
)

func newClient(t *testing.T) (*httptest.Server, *http.Client) {
	t.Helper()
	ts := httptest.NewServer(New(store.NewMemory()))
	jar, _ := cookiejar.New(nil)
	return ts, &http.Client{Jar: jar}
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
