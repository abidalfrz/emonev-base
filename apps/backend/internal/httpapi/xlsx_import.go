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
		if owner != domain.RoleAdmin {
			section.TotalRows = len(input)
			section.ValidRows = len(input)
			sections = append(sections, section)
			continue
		}
		validated := validateMasterSheet(name, input, organizations, working)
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
		if section.ErrorRows == 0 {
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
				addError("_record_id", strings.TrimPrefix(row.Action, "ERROR:"), "Unduh template terbaru dan jangan mengubah metadata record")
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
