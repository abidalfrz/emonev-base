package httpapi

import (
	"archive/zip"
	"bytes"
	"encoding/xml"
	"fmt"
	"io"
	"path"
	"strconv"
	"strings"

	"github.com/emonev/emonev-base/apps/backend/internal/domain"
	"github.com/emonev/emonev-base/apps/backend/internal/store"
)

type workbookRow struct {
	number   int
	values   map[string]string
	formulas map[string]bool
}

func parseAndValidateMasterWorkbook(data []byte, organizations map[string]domain.Organization, masters map[string]domain.MasterRecord) ([]domain.ImportSection, []domain.ImportRow, error) {
	sheets, err := readWorkbookRows(data)
	required := []string{"Struktur", "Tolok_Ukur", "Indikator", "Target", "Pagu", "Checklist", "Checklist_Item", "Paket", "Penawaran", "Realisasi", "Evidence_Meta"}
	if err != nil {
		return failedSections(required, "File bukan XLSX yang valid"), nil, err
	}

	working := make(map[string]domain.MasterRecord, len(masters))
	for id, record := range masters {
		working[id] = record
	}
	sections := make([]domain.ImportSection, 0, len(required))
	rows := []domain.ImportRow{}
	hasErrors := false
	allSheets := sheets
	for _, name := range required {
		owner := domain.RoleSatker
		if name == "Struktur" || name == "Tolok_Ukur" || name == "Indikator" {
			owner = domain.RoleAdmin
		}
		if name == "Target" || name == "Pagu" || name == "Checklist" || name == "Checklist_Item" {
			owner = domain.RolePimpinan
		}
		section := domain.ImportSection{Name: name, OwnerRole: owner, Status: "READY_FOR_PREVIEW"}
		input, ok := sheets[name]
		if !ok {
			problem := domain.ImportRowError{RowNumber: 1, Sheet: name, Field: "sheet", Problem: "Sheet wajib tidak ditemukan", ExpectedCorrection: "Gunakan template resmi", Severity: "ERROR"}
			section.Status, section.ErrorRows, section.Errors = "FAILED", 1, []domain.ImportRowError{problem}
			hasErrors = true
			sections = append(sections, section)
			continue
		}
		validated := validateWorkbookSheet(name, input, allSheets, organizations, working)
		for _, row := range validated {
			section.TotalRows++
			if row.Valid {
				section.ValidRows++
			} else {
				section.ErrorRows++
				hasErrors = true
				section.Errors = append(section.Errors, row.Errors...)
			}
			switch row.Action {
			case "CREATE":
				section.CreatedRows++
			case "UPDATE":
				section.UpdatedRows++
			case "UNCHANGED":
				section.UnchangedRows++
			}
			rows = append(rows, row)
		}
		if owner == domain.RoleAdmin && section.ErrorRows == 0 {
			_, _, _, _ = commitMasterRows(validated, organizations, working)
		}
		if section.ErrorRows > 0 {
			section.Status = "FAILED"
		}
		sections = append(sections, section)
	}
	if hasErrors {
		return sections, rows, domain.ErrValidation
	}
	return sections, rows, nil
}

func validateWorkbookSheet(sheet string, input []workbookRow, sheets map[string][]workbookRow, organizations map[string]domain.Organization, masters map[string]domain.MasterRecord) []domain.ImportRow {
	if sheet == "Struktur" || sheet == "Tolok_Ukur" || sheet == "Indikator" {
		return validateMasterSheet(sheet, input, organizations, masters)
	}
	result := make([]domain.ImportRow, 0, len(input))
	for _, source := range input {
		row := domain.ImportRow{RowNumber: source.number, Sheet: sheet, Action: "CREATE", Valid: true, Values: source.values, Errors: []domain.ImportRowError{}}
		addError := func(field, problem, correction string) {
			row.Valid = false
			row.Action = "INVALID"
			row.Errors = append(row.Errors, domain.ImportRowError{RowNumber: source.number, Sheet: sheet, Field: field, Problem: problem, ExpectedCorrection: correction, Severity: "ERROR"})
		}
		for field := range source.formulas {
			addError(field, "Formula tidak diperbolehkan pada field import", "Ganti formula dengan nilai literal")
		}
		if source.values["_record_id"] != "" {
			row.Action = "UPDATE"
			if _, err := strconv.Atoi(source.values["_row_version"]); err != nil {
				addError("_row_version", "Versi record tidak valid", "Unduh snapshot terbaru dan jangan mengubah metadata sistem")
			}
		}
		require := func(fields ...string) { requiredFields(source.values, addError, fields...) }
		activeOrg := func(code string) {
			org := organizationByCode(organizations, code)
			if org == nil || org.Status != "ACTIVE" {
				addError("organization_code", "OPD aktif tidak ditemukan", "Gunakan organization_code dari sheet Referensi")
			}
		}
		switch sheet {
		case "Target":
			require("organization_code", "indicator_code", "fiscal_year", "target_horizon", "dimension", "value", "status")
			activeOrg(source.values["organization_code"])
			if !oneOf(source.values["target_horizon"], "ANNUAL", "PERIOD") {
				addError("target_horizon", "Horizon target tidak valid", "Gunakan ANNUAL atau PERIOD")
			}
			if source.values["target_horizon"] == "PERIOD" {
				require("period_code", "value_type")
			}
			if !oneOf(source.values["dimension"], "PERFORMANCE", "FINANCIAL") {
				addError("dimension", "Dimension tidak valid", "Gunakan PERFORMANCE atau FINANCIAL")
			}
		case "Pagu":
			require("organization_code", "subactivity_code", "fiscal_year", "effective_at", "amount_idr", "reason")
			activeOrg(source.values["organization_code"])
			if _, err := parseNonNegativeInt(source.values["amount_idr"]); err != nil {
				addError("amount_idr", "Pagu tidak valid", "Gunakan angka lebih besar atau sama dengan nol")
			}
		case "Checklist":
			require("checklist_code", "title", "organization_code", "fiscal_year", "period_code", "due_at", "status")
			activeOrg(source.values["organization_code"])
			if source.values["status"] != "DRAFT" {
				addError("status", "Checklist hasil import harus Draft", "Gunakan DRAFT; publikasi dilakukan Pimpinan di website")
			}
		case "Checklist_Item":
			require("checklist_code", "activity_code", "subactivity_code", "indicator_code")
			checklistRow := rowByValue(sheets["Checklist"], "checklist_code", source.values["checklist_code"])
			if checklistRow == nil {
				addError("checklist_code", "Checklist tidak ditemukan", "Gunakan kode pada sheet Checklist")
			} else if org := organizationByCode(organizations, checklistRow.values["organization_code"]); org != nil {
				activity := masterByCodeForOrg(masters, "ACTIVITY", org.ID, source.values["activity_code"])
				subactivity := masterByCodeForOrg(masters, "SUBACTIVITY", org.ID, source.values["subactivity_code"])
				indicator := masterByCodeForOrg(masters, "INDICATOR", org.ID, source.values["indicator_code"])
				if activity == nil || subactivity == nil || subactivity.ParentID != activity.ID {
					addError("subactivity_code", "Kegiatan/Subkegiatan tidak sesuai scope Checklist", "Gunakan hierarki aktif milik OPD Checklist")
				}
				if indicator == nil {
					addError("indicator_code", "Indikator tidak ditemukan pada OPD Checklist", "Gunakan kode indikator aktif milik OPD")
				}
			}
			if boolValue(source.values["require_financial"]) && source.values["financial_indicator_code"] == "" {
				addError("financial_indicator_code", "Indikator keuangan wajib untuk persyaratan finansial", "Isi kode indikator FINANCIAL pada Subkegiatan yang sama")
			} else if boolValue(source.values["require_financial"]) && checklistRow != nil {
				if org := organizationByCode(organizations, checklistRow.values["organization_code"]); org != nil {
					if indicator := masterByCodeForOrg(masters, "INDICATOR", org.ID, source.values["financial_indicator_code"]); indicator == nil || indicator.Dimension != "FINANCIAL" {
						addError("financial_indicator_code", "Indikator keuangan tidak valid", "Gunakan indikator berdimensi FINANCIAL pada OPD yang sama")
					}
				}
			}
		case "Paket":
			require("package_code", "package_name", "subactivity_code", "hps_idr", "status")
			if source.values["checklist_item_code"] == "" && source.values["checklist_item_id"] == "" {
				addError("checklist_item_code", "Referensi Checklist Item kosong", "Isi checklist_code dan checklist_item_code dari sheet Checklist_Item")
			} else if source.values["checklist_item_code"] != "" && !rowExists(sheets["Checklist_Item"], "checklist_item_code", source.values["checklist_item_code"]) {
				addError("checklist_item_code", "Checklist Item tidak ditemukan", "Gunakan kode pada sheet Checklist_Item")
			}
			if _, err := parseNonNegativeInt(source.values["hps_idr"]); err != nil {
				addError("hps_idr", "HPS tidak valid", "Gunakan angka lebih besar atau sama dengan nol")
			}
		case "Penawaran":
			require("package_code", "offer_code", "vendor_name", "amount_idr", "status")
			if !rowExists(sheets["Paket"], "package_code", source.values["package_code"]) {
				addError("package_code", "Paket tidak ditemukan", "Gunakan kode pada sheet Paket")
			}
			if _, err := parseNonNegativeInt(source.values["amount_idr"]); err != nil {
				addError("amount_idr", "Nilai penawaran tidak valid", "Gunakan angka lebih besar atau sama dengan nol")
			}
		case "Realisasi":
			require("indicator_code", "period_code", "dimension", "actual_value", "status")
			if source.values["checklist_item_code"] == "" && source.values["checklist_item_id"] == "" {
				addError("checklist_item_code", "Referensi Checklist Item kosong", "Isi checklist_code dan checklist_item_code dari sheet Checklist_Item")
			} else if source.values["checklist_item_code"] != "" && !rowExists(sheets["Checklist_Item"], "checklist_item_code", source.values["checklist_item_code"]) {
				addError("checklist_item_code", "Checklist Item tidak ditemukan", "Gunakan kode pada sheet Checklist_Item")
			}
			if !oneOf(source.values["dimension"], "PERFORMANCE", "FINANCIAL") {
				addError("dimension", "Dimension tidak valid", "Gunakan PERFORMANCE atau FINANCIAL")
			}
			if source.values["status"] != "DRAFT" {
				addError("status", "Realisasi hasil import harus Draft", "Gunakan DRAFT")
			}
			if source.values["dimension"] == "FINANCIAL" {
				if _, err := parseNonNegativeInt(source.values["actual_value"]); err != nil {
					addError("actual_value", "Realisasi keuangan tidak valid", "Gunakan angka lebih besar atau sama dengan nol")
				}
			}
		case "Evidence_Meta":
			require("target_type", "target_code", "document_type", "file_name", "upload_status")
			if source.values["upload_status"] != "PENDING_UPLOAD" {
				addError("upload_status", "Status evidence tidak valid", "Gunakan PENDING_UPLOAD; file diunggah melalui website")
			}
			if !rowExists(sheets["Paket"], "package_code", source.values["target_code"]) && !rowExists(sheets["Realisasi"], "realization_code", source.values["target_code"]) {
				addError("target_code", "Target Evidence tidak ditemukan", "Gunakan package_code atau realization_code pada workbook")
			}
		}
		result = append(result, row)
	}
	return result
}

func rowExists(rows []workbookRow, field, value string) bool {
	for _, row := range rows {
		if strings.EqualFold(row.values[field], value) {
			return true
		}
	}
	return false
}

func rowByValue(rows []workbookRow, field, value string) *workbookRow {
	for index := range rows {
		if strings.EqualFold(rows[index].values[field], value) {
			return &rows[index]
		}
	}
	return nil
}

func boolValue(value string) bool { return strings.EqualFold(value, "true") || value == "1" }

func parseNonNegativeInt(value string) (int64, error) {
	n, err := strconv.ParseInt(strings.TrimSpace(value), 10, 64)
	if err != nil || n < 0 {
		return 0, fmt.Errorf("angka tidak valid")
	}
	return n, nil
}

func validateMasterSheet(sheet string, input []workbookRow, organizations map[string]domain.Organization, masters map[string]domain.MasterRecord) []domain.ImportRow {
	result := make([]domain.ImportRow, 0, len(input))
	for _, source := range input {
		row := domain.ImportRow{RowNumber: source.number, Sheet: sheet, Action: "UNCHANGED", Valid: true, Values: source.values, Errors: []domain.ImportRowError{}}
		addError := func(field, problem, correction string) {
			row.Valid = false
			row.Errors = append(row.Errors, domain.ImportRowError{RowNumber: source.number, Sheet: sheet, Field: field, Problem: problem, ExpectedCorrection: correction, Severity: "ERROR"})
		}
		for field := range source.formulas {
			addError(field, "Formula tidak diperbolehkan pada field import", "Ganti formula dengan nilai literal")
		}
		status := strings.ToUpper(source.values["status"])
		if status != "ACTIVE" && status != "INACTIVE" {
			addError("status", "Status tidak valid", "Gunakan ACTIVE atau INACTIVE")
		}

		var kind, orgID, parentID, code, name string
		switch sheet {
		case "Struktur":
			org := organizationByCode(organizations, source.values["organization_code"])
			if org == nil || org.Status != "ACTIVE" {
				addError("organization_code", "OPD aktif tidak ditemukan", "Gunakan kode OPD aktif dari template terbaru")
			} else {
				orgID = org.ID
			}
			requiredFields(source.values, addError, "program_code", "program_name", "activity_code", "activity_name", "subactivity_code", "subactivity_name")
			if row.Valid {
				if current := masterByKey(masters, "PROGRAM", orgID, "", source.values["program_code"]); current != nil && current.Name != source.values["program_name"] {
					addError("program_name", "Nama Program bertentangan dengan master yang ada", "Gunakan nama pada template terbaru atau ubah melalui menu Master Data")
				}
				program := previewParent(masters, "PROGRAM", orgID, "", source.values["program_code"], source.values["program_name"])
				if current := masterByKey(masters, "ACTIVITY", orgID, program.ID, source.values["activity_code"]); current != nil && current.Name != source.values["activity_name"] {
					addError("activity_name", "Nama Kegiatan bertentangan dengan master yang ada", "Gunakan nama pada template terbaru atau ubah melalui menu Master Data")
				}
				activity := previewParent(masters, "ACTIVITY", orgID, program.ID, source.values["activity_code"], source.values["activity_name"])
				kind, parentID, code, name = "SUBACTIVITY", activity.ID, source.values["subactivity_code"], source.values["subactivity_name"]
			}
		case "Tolok_Ukur":
			requiredFields(source.values, addError, "subactivity_code", "measure_code", "measure_name")
			parent := masterByCode(masters, "SUBACTIVITY", source.values["subactivity_code"])
			if parent == nil {
				addError("subactivity_code", "Subkegiatan tidak ditemukan", "Gunakan kode Subkegiatan pada sheet Struktur")
			} else {
				orgID, parentID = parent.OrganizationID, parent.ID
			}
			kind, code, name = "MEASURE", source.values["measure_code"], source.values["measure_name"]
		case "Indikator":
			requiredFields(source.values, addError, "measure_code", "indicator_code", "indicator_name", "dimension", "unit_code", "aggregation_method", "performance_direction")
			parent := masterByCode(masters, "MEASURE", source.values["measure_code"])
			if parent == nil {
				addError("measure_code", "Tolok Ukur tidak ditemukan", "Gunakan kode pada sheet Tolok_Ukur")
			} else {
				orgID, parentID = parent.OrganizationID, parent.ID
			}
			if unit := masterByCode(masters, "UNIT", source.values["unit_code"]); unit == nil || unit.Status != "ACTIVE" {
				addError("unit_code", "Satuan aktif tidak ditemukan", "Gunakan kode Satuan aktif")
			}
			if !oneOf(source.values["dimension"], "PERFORMANCE", "FINANCIAL") {
				addError("dimension", "Dimension tidak valid", "Gunakan PERFORMANCE atau FINANCIAL")
			}
			if !oneOf(source.values["aggregation_method"], "SUM", "WEIGHTED_AVERAGE", "LAST_VALUE", "NONE") {
				addError("aggregation_method", "Metode agregasi tidak valid", "Gunakan nilai referensi pada template")
			}
			if !oneOf(source.values["performance_direction"], "HIGHER_IS_BETTER", "LOWER_IS_BETTER", "TARGET_RANGE") {
				addError("performance_direction", "Arah performa tidak valid", "Gunakan nilai referensi pada template")
			}
			if source.values["performance_direction"] == "TARGET_RANGE" && (source.values["target_range_min"] == "" || source.values["target_range_max"] == "") {
				addError("target_range_min", "Rentang target wajib lengkap", "Isi nilai minimum dan maksimum")
			}
			kind, code, name = "INDICATOR", source.values["indicator_code"], source.values["indicator_name"]
		}
		if row.Valid {
			existing := masterByKey(masters, kind, orgID, parentID, code)
			row.Action = previewAction(existing, source.values["_record_id"], source.values["_row_version"], name, status, source.values)
			if strings.HasPrefix(row.Action, "ERROR:") {
				problem := strings.TrimPrefix(row.Action, "ERROR:")
				field := "_record_id"
				correction := "Unduh template terbaru dan jangan mengubah metadata record"
				if problem == "Versi record telah berubah" {
					field = "_row_version"
					correction = "Data berubah setelah workbook diunduh. Unduh snapshot terbaru"
				}
				addError(field, problem, correction)
				row.Action = "INVALID"
			}
		}
		result = append(result, row)
	}
	return result
}

func requiredFields(values map[string]string, add func(string, string, string), fields ...string) {
	for _, field := range fields {
		if strings.TrimSpace(values[field]) == "" {
			add(field, "Nilai wajib kosong", "Isi field wajib sesuai petunjuk template")
		}
	}
}

func oneOf(value string, allowed ...string) bool {
	for _, item := range allowed {
		if value == item {
			return true
		}
	}
	return false
}

func previewAction(existing *domain.MasterRecord, recordID, rawVersion, name, status string, values map[string]string) string {
	if existing == nil {
		if recordID != "" || rawVersion != "" {
			return "ERROR:Metadata record mengacu pada data yang tidak ditemukan"
		}
		return "CREATE"
	}
	if recordID == "" || rawVersion == "" {
		return "ERROR:Kode sudah tersedia tetapi metadata record kosong"
	}
	version, err := strconv.Atoi(rawVersion)
	if recordID != existing.ID {
		return "ERROR:ID record tidak sesuai dengan business key"
	}
	if err != nil || version != existing.RowVersion {
		return "ERROR:Versi record telah berubah"
	}
	changed := existing.Name != name || existing.Status != status
	if existing.Kind == "MEASURE" {
		changed = changed || existing.Description != values["description"]
	}
	if existing.Kind == "INDICATOR" {
		changed = changed || existing.Dimension != values["dimension"] || existing.Unit != values["unit_code"] || existing.Aggregation != values["aggregation_method"] || existing.Direction != values["performance_direction"] || existing.TargetRangeMin != values["target_range_min"] || existing.TargetRangeMax != values["target_range_max"]
	}
	if changed {
		return "UPDATE"
	}
	return "UNCHANGED"
}

func previewParent(masters map[string]domain.MasterRecord, kind, orgID, parentID, code, name string) domain.MasterRecord {
	if current := masterByKey(masters, kind, orgID, parentID, code); current != nil {
		return *current
	}
	return domain.MasterRecord{ID: "preview:" + kind + ":" + code, Kind: kind, OrganizationID: orgID, ParentID: parentID, Code: code, Name: name, Status: "ACTIVE", RowVersion: 1}
}

func organizationByCode(items map[string]domain.Organization, code string) *domain.Organization {
	for _, item := range items {
		if strings.EqualFold(item.Code, code) {
			copy := item
			return &copy
		}
	}
	return nil
}
func masterByCode(items map[string]domain.MasterRecord, kind, code string) *domain.MasterRecord {
	for _, item := range items {
		if item.Kind == kind && strings.EqualFold(item.Code, code) {
			copy := item
			return &copy
		}
	}
	return nil
}
func masterByKey(items map[string]domain.MasterRecord, kind, orgID, parentID, code string) *domain.MasterRecord {
	for _, item := range items {
		if item.Kind == kind && item.OrganizationID == orgID && item.ParentID == parentID && strings.EqualFold(item.Code, code) {
			copy := item
			return &copy
		}
	}
	return nil
}

func commitMasterRows(rows []domain.ImportRow, organizations map[string]domain.Organization, masters map[string]domain.MasterRecord) (created, updated, unchanged int, err error) {
	for index := range rows {
		row := &rows[index]
		if !row.Valid || (row.Sheet != "Struktur" && row.Sheet != "Tolok_Ukur" && row.Sheet != "Indikator") {
			continue
		}
		v := row.Values
		status := strings.ToUpper(v["status"])
		var record domain.MasterRecord
		switch row.Sheet {
		case "Struktur":
			org := organizationByCode(organizations, v["organization_code"])
			if org == nil {
				return 0, 0, 0, fmt.Errorf("OPD %s tidak ditemukan", v["organization_code"])
			}
			program := commitOne(masters, domain.MasterRecord{Kind: "PROGRAM", OrganizationID: org.ID, Code: v["program_code"], Name: v["program_name"], Status: status})
			activity := commitOne(masters, domain.MasterRecord{Kind: "ACTIVITY", OrganizationID: org.ID, ParentID: program.ID, Code: v["activity_code"], Name: v["activity_name"], Status: status})
			record = domain.MasterRecord{Kind: "SUBACTIVITY", OrganizationID: org.ID, ParentID: activity.ID, Code: v["subactivity_code"], Name: v["subactivity_name"], Status: status}
		case "Tolok_Ukur":
			parent := masterByCode(masters, "SUBACTIVITY", v["subactivity_code"])
			if parent == nil {
				return 0, 0, 0, fmt.Errorf("Subkegiatan %s tidak ditemukan", v["subactivity_code"])
			}
			record = domain.MasterRecord{Kind: "MEASURE", OrganizationID: parent.OrganizationID, ParentID: parent.ID, Code: v["measure_code"], Name: v["measure_name"], Description: v["description"], Status: status}
		case "Indikator":
			parent := masterByCode(masters, "MEASURE", v["measure_code"])
			if parent == nil {
				return 0, 0, 0, fmt.Errorf("Tolok Ukur %s tidak ditemukan", v["measure_code"])
			}
			record = domain.MasterRecord{Kind: "INDICATOR", OrganizationID: parent.OrganizationID, ParentID: parent.ID, Code: v["indicator_code"], Name: v["indicator_name"], Dimension: v["dimension"], Unit: v["unit_code"], Aggregation: v["aggregation_method"], Direction: v["performance_direction"], TargetRangeMin: v["target_range_min"], TargetRangeMax: v["target_range_max"], Status: status}
		}
		current := masterByKey(masters, record.Kind, record.OrganizationID, record.ParentID, record.Code)
		if row.Action == "CREATE" && current != nil {
			return 0, 0, 0, fmt.Errorf("%s %s dibuat setelah preview; validasi ulang workbook", record.Kind, record.Code)
		}
		if row.Action == "UPDATE" || row.Action == "UNCHANGED" {
			if current == nil || current.ID != v["_record_id"] {
				return 0, 0, 0, fmt.Errorf("%s %s berubah setelah preview; validasi ulang workbook", record.Kind, record.Code)
			}
			version, versionErr := strconv.Atoi(v["_row_version"])
			if versionErr != nil || current.RowVersion != version {
				return 0, 0, 0, fmt.Errorf("versi %s %s berubah setelah preview; validasi ulang workbook", record.Kind, record.Code)
			}
		}
		if current == nil {
			record.ID, record.RowVersion = store.ID(strings.ToLower(record.Kind)), 1
			masters[record.ID] = record
			row.ImportedEntityID = record.ID
			created++
		} else if row.Action == "UPDATE" {
			record.ID, record.RowVersion = current.ID, current.RowVersion+1
			masters[record.ID] = record
			row.ImportedEntityID = record.ID
			updated++
		} else {
			row.ImportedEntityID = current.ID
			unchanged++
		}
		row.ImportedEntityType = record.Kind
	}
	return created, updated, unchanged, nil
}

func commitOne(masters map[string]domain.MasterRecord, record domain.MasterRecord) domain.MasterRecord {
	if current := masterByKey(masters, record.Kind, record.OrganizationID, record.ParentID, record.Code); current != nil {
		if current.Name != record.Name || current.Status != record.Status {
			record.ID, record.RowVersion = current.ID, current.RowVersion+1
			masters[record.ID] = record
			return record
		}
		return *current
	}
	record.ID, record.RowVersion = store.ID(strings.ToLower(record.Kind)), 1
	masters[record.ID] = record
	return record
}

func readWorkbookRows(data []byte) (map[string][]workbookRow, error) {
	zr, err := zip.NewReader(bytes.NewReader(data), int64(len(data)))
	if err != nil {
		return nil, err
	}
	files := map[string]*zip.File{}
	for _, file := range zr.File {
		files[file.Name] = file
	}
	read := func(name string) ([]byte, error) {
		file := files[name]
		if file == nil {
			return nil, fmt.Errorf("%s tidak ditemukan", name)
		}
		rc, e := file.Open()
		if e != nil {
			return nil, e
		}
		defer rc.Close()
		return io.ReadAll(io.LimitReader(rc, 16<<20))
	}
	shared := []string{}
	if raw, e := read("xl/sharedStrings.xml"); e == nil {
		var root struct {
			Items []struct {
				Texts []string `xml:"t"`
			} `xml:"si"`
		}
		if xml.Unmarshal(raw, &root) == nil {
			for _, item := range root.Items {
				shared = append(shared, strings.Join(item.Texts, ""))
			}
		}
	}
	var workbook struct {
		Sheets []struct {
			Name, RelID string `xml:"-"`
			NameAttr    string `xml:"name,attr"`
			IDAttr      string `xml:"http://schemas.openxmlformats.org/officeDocument/2006/relationships id,attr"`
		} `xml:"sheets>sheet"`
	}
	raw, err := read("xl/workbook.xml")
	if err != nil {
		return nil, err
	}
	type sheetDef struct {
		Name  string `xml:"name,attr"`
		RelID string `xml:"http://schemas.openxmlformats.org/officeDocument/2006/relationships id,attr"`
	}
	var wb struct {
		Sheets []sheetDef `xml:"sheets>sheet"`
	}
	if err = xml.Unmarshal(raw, &wb); err != nil {
		return nil, err
	}
	_ = workbook
	var rels struct {
		Items []struct {
			ID     string `xml:"Id,attr"`
			Target string `xml:"Target,attr"`
		} `xml:"Relationship"`
	}
	raw, err = read("xl/_rels/workbook.xml.rels")
	if err != nil {
		return nil, err
	}
	if err = xml.Unmarshal(raw, &rels); err != nil {
		return nil, err
	}
	relMap := map[string]string{}
	for _, rel := range rels.Items {
		relMap[rel.ID] = rel.Target
	}
	result := map[string][]workbookRow{}
	for _, sheet := range wb.Sheets {
		target := strings.TrimPrefix(relMap[sheet.RelID], "/")
		if !strings.HasPrefix(target, "xl/") {
			target = path.Join("xl", target)
		}
		raw, e := read(target)
		if e != nil {
			continue
		}
		rows, e := decodeSheet(raw, shared)
		if e != nil {
			return nil, e
		}
		result[sheet.Name] = rows
	}
	return result, nil
}

func decodeSheet(raw []byte, shared []string) ([]workbookRow, error) {
	type cell struct {
		Ref, Type string `xml:"-"`
		R         string `xml:"r,attr"`
		T         string `xml:"t,attr"`
		Value     string `xml:"v"`
		Formula   string `xml:"f"`
		Inline    struct {
			Text string `xml:"t"`
		} `xml:"is"`
	}
	type xmlRow struct {
		Number int    `xml:"r,attr"`
		Cells  []cell `xml:"c"`
	}
	var root struct {
		Rows []xmlRow `xml:"sheetData>row"`
	}
	if err := xml.Unmarshal(raw, &root); err != nil {
		return nil, err
	}
	headers := map[int]string{}
	result := []workbookRow{}
	for _, row := range root.Rows {
		valuesByColumn := map[int]string{}
		formulas := map[int]bool{}
		for _, c := range row.Cells {
			col := columnIndex(c.R)
			value := c.Value
			if c.T == "s" {
				if i, e := strconv.Atoi(value); e == nil && i >= 0 && i < len(shared) {
					value = shared[i]
				}
			}
			if c.T == "inlineStr" {
				value = c.Inline.Text
			}
			valuesByColumn[col] = strings.TrimSpace(value)
			if c.Formula != "" {
				formulas[col] = true
			}
		}
		if row.Number == 4 {
			for col, value := range valuesByColumn {
				headers[col] = value
			}
			continue
		}
		if row.Number < 5 {
			continue
		}
		values, formulaFields, nonempty := map[string]string{}, map[string]bool{}, false
		for col, header := range headers {
			if header == "" {
				continue
			}
			value := valuesByColumn[col]
			values[header] = value
			if value != "" {
				nonempty = true
			}
			if formulas[col] {
				formulaFields[header] = true
			}
		}
		if nonempty {
			result = append(result, workbookRow{number: row.Number, values: values, formulas: formulaFields})
		}
	}
	return result, nil
}

func columnIndex(ref string) int {
	n := 0
	for _, r := range ref {
		if r < 'A' || r > 'Z' {
			break
		}
		n = n*26 + int(r-'A'+1)
	}
	return n
}
