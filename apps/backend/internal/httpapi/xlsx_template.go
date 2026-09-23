package httpapi

import (
	"bytes"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"github.com/emonev/emonev-base/apps/backend/internal/domain"
	"github.com/emonev/emonev-base/apps/backend/internal/store"
	"github.com/xuri/excelize/v2"
)

const importTemplateFile = "e-monev-import-template.xlsx"

type workbookSheetData struct {
	name      string
	tableName string
	lastCol   int
	rows      [][]any
}

type importWorkbookData struct {
	targets    map[string]domain.Target
	budgets    map[string]domain.Budget
	checklists map[string]domain.Checklist
	monitoring map[string]domain.MonitoringItem
}

func resolveImportTemplatePath(configured string) string {
	if configured != "" {
		return filepath.Clean(configured)
	}
	workingDirectory, err := os.Getwd()
	if err != nil {
		return filepath.Join("outputs", "e-monev-implementation", importTemplateFile)
	}
	for directory, depth := workingDirectory, 0; depth < 8; depth++ {
		candidate := filepath.Join(directory, "outputs", "e-monev-implementation", importTemplateFile)
		if _, statErr := os.Stat(candidate); statErr == nil {
			return candidate
		}
		parent := filepath.Dir(directory)
		if parent == directory {
			break
		}
		directory = parent
	}
	return filepath.Join(workingDirectory, "outputs", "e-monev-implementation", importTemplateFile)
}

func buildCurrentImportWorkbook(basePath string, organizations map[string]domain.Organization, masters map[string]domain.MasterRecord, generatedAt time.Time, optional ...importWorkbookData) ([]byte, error) {
	file, err := excelize.OpenFile(basePath)
	if err != nil {
		return nil, fmt.Errorf("membuka workbook dasar: %w", err)
	}
	defer file.Close()

	structureRows, err := structureWorkbookRows(organizations, masters)
	if err != nil {
		return nil, err
	}
	measureRows, err := measureWorkbookRows(masters)
	if err != nil {
		return nil, err
	}
	indicatorRows, err := indicatorWorkbookRows(masters)
	if err != nil {
		return nil, err
	}
	data := importWorkbookData{targets: map[string]domain.Target{}, budgets: map[string]domain.Budget{}, checklists: map[string]domain.Checklist{}, monitoring: map[string]domain.MonitoringItem{}}
	if len(optional) > 0 {
		data = optional[0]
	}
	operational := operationalWorkbookRows(organizations, masters, data)

	referenceRows := [][]any{
		{"STATUS", "ACTIVE", "Aktif", true},
		{"STATUS", "INACTIVE", "Tidak aktif", true},
		{"DIMENSION", "PERFORMANCE", "Kinerja", true},
		{"DIMENSION", "FINANCIAL", "Keuangan", true},
		{"VALUE_TYPE", "PERIODIC", "Periodik", true},
		{"VALUE_TYPE", "CUMULATIVE", "Kumulatif", true},
		{"TARGET_HORIZON", "ANNUAL", "Tahunan", true},
		{"TARGET_HORIZON", "PERIOD", "Periode", true},
	}
	activeOrganizations := make([]domain.Organization, 0, len(organizations))
	for _, organization := range organizations {
		if organization.Label == "OPD" && organization.Status == "ACTIVE" {
			activeOrganizations = append(activeOrganizations, organization)
		}
	}
	sort.Slice(activeOrganizations, func(i, j int) bool { return activeOrganizations[i].Code < activeOrganizations[j].Code })
	for _, organization := range activeOrganizations {
		referenceRows = append(referenceRows, []any{"ORGANIZATION", organization.Code, organization.Name, true})
	}
	for _, record := range sortedMasterRecords(masters, "UNIT", "FUNDING_SOURCE") {
		if record.Status == "ACTIVE" {
			referenceRows = append(referenceRows, []any{record.Kind, record.Code, record.Name, true})
		}
	}

	for _, sheet := range []workbookSheetData{
		{name: "Struktur", tableName: "StrukturTable", lastCol: 10, rows: structureRows},
		{name: "Tolok_Ukur", tableName: "MeasureTable", lastCol: 7, rows: measureRows},
		{name: "Indikator", tableName: "IndicatorTable", lastCol: 12, rows: indicatorRows},
		{name: "Target", tableName: "TargetTable", lastCol: 11, rows: operational["Target"]},
		{name: "Pagu", tableName: "BudgetTable", lastCol: 10, rows: operational["Pagu"]},
		{name: "Checklist", tableName: "ChecklistTable", lastCol: 9, rows: operational["Checklist"]},
		{name: "Checklist_Item", tableName: "ChecklistItemTable", lastCol: 14, rows: operational["Checklist_Item"]},
		{name: "Paket", tableName: "PackageTable", lastCol: 9, rows: operational["Paket"]},
		{name: "Penawaran", tableName: "OfferTable", lastCol: 9, rows: operational["Penawaran"]},
		{name: "Realisasi", tableName: "RealizationTable", lastCol: 14, rows: operational["Realisasi"]},
		{name: "Evidence_Meta", tableName: "EvidenceMetaTable", lastCol: 8, rows: operational["Evidence_Meta"]},
		{name: "Referensi", tableName: "ReferenceTable", lastCol: 4, rows: referenceRows},
	} {
		if err := replaceWorkbookTable(file, sheet); err != nil {
			return nil, err
		}
	}

	if err := file.SetCellValue("Info", "B5", "1.2"); err != nil {
		return nil, err
	}
	if err := file.SetCellValue("Info", "B6", store.ID("export")); err != nil {
		return nil, err
	}
	if institution := primaryInstitution(organizations); institution != nil {
		if err := file.SetCellValue("Info", "B7", institution.Name); err != nil {
			return nil, err
		}
	}
	if err := file.SetCellValue("Info", "B9", generatedAt.UTC()); err != nil {
		return nil, err
	}
	if err := file.SetCellValue("Info", "A3", "Snapshot data aktif. Edit kolom input, lalu impor kembali melalui halaman Admin. Kolom abu-abu dikelola sistem."); err != nil {
		return nil, err
	}

	buffer, err := file.WriteToBuffer()
	if err != nil {
		return nil, fmt.Errorf("menulis workbook: %w", err)
	}
	return bytes.Clone(buffer.Bytes()), nil
}

func operationalWorkbookRows(organizations map[string]domain.Organization, masters map[string]domain.MasterRecord, data importWorkbookData) map[string][][]any {
	result := map[string][][]any{"Target": {}, "Pagu": {}, "Checklist": {}, "Checklist_Item": {}, "Paket": {}, "Penawaran": {}, "Realisasi": {}, "Evidence_Meta": {}}
	organizationCode := func(id string) string {
		if item, ok := organizations[id]; ok {
			return item.Code
		}
		return ""
	}
	year := func(id string) string { return strings.TrimPrefix(id, "fy-") }
	period := func(id string) string { return strings.ToUpper(strings.TrimPrefix(id, "period-")) }

	targets := make([]domain.Target, 0, len(data.targets))
	for _, item := range data.targets {
		targets = append(targets, item)
	}
	sort.Slice(targets, func(i, j int) bool { return targets[i].ID < targets[j].ID })
	for _, item := range targets {
		result["Target"] = append(result["Target"], []any{item.ID, item.Version, organizationCode(item.OrganizationID), item.IndicatorCode, year(item.FiscalYearID), item.TargetHorizon, period(item.PeriodID), item.Dimension, item.ValueType, item.Value, item.Status})
	}

	budgets := make([]domain.Budget, 0, len(data.budgets))
	for _, item := range data.budgets {
		budgets = append(budgets, item)
	}
	sort.Slice(budgets, func(i, j int) bool { return budgets[i].ID < budgets[j].ID })
	for _, item := range budgets {
		result["Pagu"] = append(result["Pagu"], []any{item.ID, item.ActiveVersion.VersionNumber, organizationCode(item.OrganizationID), item.SubactivityCode, year(item.FiscalYearID), "APBD", item.ActiveVersion.EffectiveAt, item.ActiveVersion.Amount, item.ActiveVersion.Reason, item.ActiveVersion.VersionNumber})
	}

	checklists := make([]domain.Checklist, 0, len(data.checklists))
	for _, item := range data.checklists {
		checklists = append(checklists, item)
	}
	sort.Slice(checklists, func(i, j int) bool { return checklists[i].Code < checklists[j].Code })
	for _, checklist := range checklists {
		result["Checklist"] = append(result["Checklist"], []any{checklist.ID, checklist.Version, checklist.Code, checklist.Title, organizationCode(checklist.OrganizationID), year(checklist.FiscalYearID), period(checklist.PeriodID), checklist.DueAt, checklist.Status})
		for _, item := range checklist.Items {
			result["Checklist_Item"] = append(result["Checklist_Item"], []any{item.ID, checklist.Version, checklist.Code, item.Code, item.ActivityCode, item.SubactivityCode, item.IndicatorCode, item.FinancialIndicatorCode, item.Required, item.RequirePerformance, item.RequireFinancial, item.RequireHPS, item.RequireOffers, item.RequireEvidence})
			monitor, ok := data.monitoring[item.MonitoringItemID]
			if !ok {
				continue
			}
			for _, pkg := range monitor.Packages {
				result["Paket"] = append(result["Paket"], []any{pkg.ID, pkg.Version, checklist.Code, item.Code, pkg.Code, pkg.Name, monitor.SubactivityCode, pkg.HPS, pkg.Status})
				for _, offer := range pkg.Offers {
					result["Penawaran"] = append(result["Penawaran"], []any{offer.ID, 1, pkg.Code, offer.Code, offer.Vendor, offer.Amount, offer.Selected, offer.Warning, offer.Status})
				}
			}
			if monitor.Realization.Performance != "" {
				result["Realisasi"] = append(result["Realisasi"], []any{monitor.Realization.ID, monitor.Realization.Version, monitor.Realization.Code, checklist.Code, item.Code, item.IndicatorCode, period(monitor.PeriodID), "PERFORMANCE", "PERIODIC", monitor.Realization.Performance, monitor.Realization.Notes, monitor.Realization.Cause, monitor.Realization.FollowUpPlan, "DRAFT"})
			}
			if monitor.Realization.Financial > 0 {
				result["Realisasi"] = append(result["Realisasi"], []any{monitor.Realization.ID, monitor.Realization.Version, monitor.Realization.Code, checklist.Code, item.Code, item.FinancialIndicatorCode, period(monitor.PeriodID), "FINANCIAL", "CUMULATIVE", monitor.Realization.Financial, monitor.Realization.Notes, monitor.Realization.Cause, monitor.Realization.FollowUpPlan, "DRAFT"})
			}
			for _, evidence := range monitor.Evidences {
				result["Evidence_Meta"] = append(result["Evidence_Meta"], []any{evidence.ID, 1, evidence.TargetType, evidence.TargetCode, evidence.DocumentType, evidence.Name, evidence.Description, "PENDING_UPLOAD"})
			}
		}
	}
	_ = masters
	return result
}

func primaryInstitution(organizations map[string]domain.Organization) *domain.Organization {
	items := make([]domain.Organization, 0, len(organizations))
	for _, organization := range organizations {
		if organization.Label == "Institution" {
			items = append(items, organization)
		}
	}
	if len(items) == 0 {
		return nil
	}
	sort.Slice(items, func(i, j int) bool { return items[i].Code < items[j].Code })
	return &items[0]
}

func replaceWorkbookTable(file *excelize.File, sheet workbookSheetData) error {
	styleIDs := make([]int, sheet.lastCol)
	for col := 1; col <= sheet.lastCol; col++ {
		cell, _ := excelize.CoordinatesToCellName(col, 5)
		styleID, err := file.GetCellStyle(sheet.name, cell)
		if err != nil {
			return fmt.Errorf("membaca style %s!%s: %w", sheet.name, cell, err)
		}
		styleIDs[col-1] = styleID
	}

	existingRows, err := file.GetRows(sheet.name)
	if err != nil {
		return fmt.Errorf("membaca sheet %s: %w", sheet.name, err)
	}
	lastRow := 5
	if len(sheet.rows) > 0 {
		lastRow = 4 + len(sheet.rows)
	}
	clearUntil := len(existingRows)
	if lastRow > clearUntil {
		clearUntil = lastRow
	}
	for row := 5; row <= clearUntil; row++ {
		for col := 1; col <= sheet.lastCol; col++ {
			cell, _ := excelize.CoordinatesToCellName(col, row)
			if err := file.SetCellValue(sheet.name, cell, nil); err != nil {
				return err
			}
			if err := file.SetCellStyle(sheet.name, cell, cell, styleIDs[col-1]); err != nil {
				return err
			}
		}
	}
	for rowIndex, values := range sheet.rows {
		row := rowIndex + 5
		for colIndex, value := range values {
			cell, _ := excelize.CoordinatesToCellName(colIndex+1, row)
			if err := file.SetCellValue(sheet.name, cell, value); err != nil {
				return fmt.Errorf("menulis %s!%s: %w", sheet.name, cell, err)
			}
		}
	}

	endCell, _ := excelize.CoordinatesToCellName(sheet.lastCol, lastRow)
	if err := updateWorkbookTableRange(file, sheet.tableName, "A4:"+endCell); err != nil {
		return err
	}
	return nil
}

func updateWorkbookTableRange(file *excelize.File, tableName, cellRange string) error {
	found := false
	file.Pkg.Range(func(key, value any) bool {
		path, ok := key.(string)
		content, contentOK := value.([]byte)
		if !ok || !contentOK || !bytes.HasPrefix([]byte(path), []byte("xl/tables/table")) || !bytes.Contains(content, []byte(`name="`+tableName+`"`)) {
			return true
		}
		file.Pkg.Store(path, replaceXMLAttributeValues(content, "ref", cellRange))
		found = true
		return false
	})
	if !found {
		return fmt.Errorf("table %s tidak ditemukan dalam workbook dasar", tableName)
	}
	return nil
}

func replaceXMLAttributeValues(content []byte, name, value string) []byte {
	marker := []byte(name + `="`)
	remaining := content
	updated := make([]byte, 0, len(content))
	for {
		start := bytes.Index(remaining, marker)
		if start < 0 {
			return append(updated, remaining...)
		}
		valueStart := start + len(marker)
		valueEndOffset := bytes.IndexByte(remaining[valueStart:], '"')
		if valueEndOffset < 0 {
			return append(updated, remaining...)
		}
		valueEnd := valueStart + valueEndOffset
		updated = append(updated, remaining[:valueStart]...)
		updated = append(updated, value...)
		remaining = remaining[valueEnd:]
	}
}

func structureWorkbookRows(organizations map[string]domain.Organization, masters map[string]domain.MasterRecord) ([][]any, error) {
	type structureRow struct {
		organization domain.Organization
		program      domain.MasterRecord
		activity     domain.MasterRecord
		subactivity  domain.MasterRecord
	}
	items := []structureRow{}
	for _, subactivity := range masters {
		if subactivity.Kind != "SUBACTIVITY" {
			continue
		}
		activity, ok := masters[subactivity.ParentID]
		if !ok || activity.Kind != "ACTIVITY" {
			return nil, fmt.Errorf("subkegiatan %s tidak memiliki Kegiatan yang valid", subactivity.Code)
		}
		program, ok := masters[activity.ParentID]
		if !ok || program.Kind != "PROGRAM" {
			return nil, fmt.Errorf("kegiatan %s tidak memiliki Program yang valid", activity.Code)
		}
		organization, ok := organizations[subactivity.OrganizationID]
		if !ok {
			return nil, fmt.Errorf("subkegiatan %s tidak memiliki OPD yang valid", subactivity.Code)
		}
		items = append(items, structureRow{organization: organization, program: program, activity: activity, subactivity: subactivity})
	}
	sort.Slice(items, func(i, j int) bool {
		left := items[i].organization.Code + "\x00" + items[i].program.Code + "\x00" + items[i].activity.Code + "\x00" + items[i].subactivity.Code
		right := items[j].organization.Code + "\x00" + items[j].program.Code + "\x00" + items[j].activity.Code + "\x00" + items[j].subactivity.Code
		return left < right
	})
	rows := make([][]any, 0, len(items))
	for _, item := range items {
		rows = append(rows, []any{
			item.subactivity.ID,
			item.subactivity.RowVersion,
			item.organization.Code,
			item.program.Code,
			item.program.Name,
			item.activity.Code,
			item.activity.Name,
			item.subactivity.Code,
			item.subactivity.Name,
			item.subactivity.Status,
		})
	}
	return rows, nil
}

func measureWorkbookRows(masters map[string]domain.MasterRecord) ([][]any, error) {
	items := sortedMasterRecords(masters, "MEASURE")
	rows := make([][]any, 0, len(items))
	for _, measure := range items {
		parent, ok := masters[measure.ParentID]
		if !ok || parent.Kind != "SUBACTIVITY" {
			return nil, fmt.Errorf("tolok ukur %s tidak memiliki Subkegiatan yang valid", measure.Code)
		}
		rows = append(rows, []any{measure.ID, measure.RowVersion, parent.Code, measure.Code, measure.Name, measure.Description, measure.Status})
	}
	sort.Slice(rows, func(i, j int) bool {
		return fmt.Sprint(rows[i][2], "\x00", rows[i][3]) < fmt.Sprint(rows[j][2], "\x00", rows[j][3])
	})
	return rows, nil
}

func indicatorWorkbookRows(masters map[string]domain.MasterRecord) ([][]any, error) {
	items := sortedMasterRecords(masters, "INDICATOR")
	rows := make([][]any, 0, len(items))
	for _, indicator := range items {
		parent, ok := masters[indicator.ParentID]
		if !ok || parent.Kind != "MEASURE" {
			return nil, fmt.Errorf("indikator %s tidak memiliki Tolok Ukur yang valid", indicator.Code)
		}
		rows = append(rows, []any{
			indicator.ID,
			indicator.RowVersion,
			parent.Code,
			indicator.Code,
			indicator.Name,
			indicator.Dimension,
			indicator.Unit,
			indicator.Aggregation,
			indicator.Direction,
			indicator.TargetRangeMin,
			indicator.TargetRangeMax,
			indicator.Status,
		})
	}
	sort.Slice(rows, func(i, j int) bool {
		return fmt.Sprint(rows[i][2], "\x00", rows[i][3]) < fmt.Sprint(rows[j][2], "\x00", rows[j][3])
	})
	return rows, nil
}

func sortedMasterRecords(masters map[string]domain.MasterRecord, kinds ...string) []domain.MasterRecord {
	wanted := map[string]bool{}
	for _, kind := range kinds {
		wanted[kind] = true
	}
	items := []domain.MasterRecord{}
	for _, record := range masters {
		if wanted[record.Kind] {
			items = append(items, record)
		}
	}
	sort.Slice(items, func(i, j int) bool {
		if items[i].Kind != items[j].Kind {
			return items[i].Kind < items[j].Kind
		}
		if items[i].Code != items[j].Code {
			return items[i].Code < items[j].Code
		}
		return items[i].ID < items[j].ID
	})
	return items
}
