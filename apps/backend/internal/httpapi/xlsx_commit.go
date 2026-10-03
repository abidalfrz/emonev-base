package httpapi

import (
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/emonev/emonev-base/apps/backend/internal/domain"
	"github.com/emonev/emonev-base/apps/backend/internal/store"
)

func commitPlanningRows(rows []domain.ImportRow, organizations map[string]domain.Organization, masters map[string]domain.MasterRecord, targets map[string]domain.Target, budgets map[string]domain.Budget, monitoring map[string]domain.MonitoringItem, checklists map[string]domain.Checklist, actor string) error {
	for _, row := range rows {
		if !row.Valid || row.Sheet != "Target" {
			continue
		}
		v := row.Values
		org := organizationByCode(organizations, v["organization_code"])
		if org == nil {
			return fmt.Errorf("Target baris %d: OPD tidak ditemukan", row.RowNumber)
		}
		indicator := masterByCodeForOrg(masters, "INDICATOR", org.ID, v["indicator_code"])
		if indicator == nil || indicator.Dimension != v["dimension"] {
			return fmt.Errorf("Target baris %d: indikator tidak ditemukan atau dimension tidak sesuai", row.RowNumber)
		}
		key := targetKey(org.ID, indicator.ID, fiscalYearID(v["fiscal_year"]), periodID(v["period_code"]), v["dimension"], v["value_type"])
		current := targetByKey(targets, key)
		if current == nil {
			id := store.ID("target")
			targets[id] = domain.Target{ID: id, OrganizationID: org.ID, IndicatorID: indicator.ID, IndicatorCode: indicator.Code, FiscalYearID: fiscalYearID(v["fiscal_year"]), TargetHorizon: v["target_horizon"], PeriodID: periodID(v["period_code"]), Dimension: v["dimension"], ValueType: v["value_type"], Value: v["value"], Status: v["status"], Version: 1}
		} else if current.Value != v["value"] || current.Status != v["status"] {
			current.Value, current.Status, current.Version = v["value"], v["status"], current.Version+1
			targets[current.ID] = *current
		}
	}

	for _, row := range rows {
		if !row.Valid || row.Sheet != "Pagu" {
			continue
		}
		v := row.Values
		org := organizationByCode(organizations, v["organization_code"])
		if org == nil {
			return fmt.Errorf("Pagu baris %d: OPD tidak ditemukan", row.RowNumber)
		}
		sub := masterByCodeForOrg(masters, "SUBACTIVITY", org.ID, v["subactivity_code"])
		if sub == nil {
			return fmt.Errorf("Pagu baris %d: Subkegiatan tidak ditemukan", row.RowNumber)
		}
		amount, err := parseNonNegativeInt(v["amount_idr"])
		if err != nil {
			return err
		}
		current := budgetByKey(budgets, org.ID, fiscalYearID(v["fiscal_year"]), sub.ID, sub.Code)
		if current == nil {
			id := store.ID("budget")
			version := domain.BudgetVersion{ID: store.ID("budget-version"), BudgetID: id, VersionNumber: 1, Amount: amount, Currency: "IDR", EffectiveAt: normalizeDate(v["effective_at"]), Reason: v["reason"], Source: "EXCEL_IMPORT", CreatedBy: actor, CreatedAt: time.Now().UTC()}
			activity, program := planningParents(masters, *sub)
			budgets[id] = domain.Budget{ID: id, OrganizationID: org.ID, FiscalYearID: fiscalYearID(v["fiscal_year"]), ProgramCode: program.Code, ActivityCode: activity.Code, SubactivityID: sub.ID, SubactivityCode: sub.Code, ActiveVersion: version, Versions: []domain.BudgetVersion{version}}
		} else if current.ActiveVersion.Amount != amount || current.ActiveVersion.Reason != v["reason"] {
			version := domain.BudgetVersion{ID: store.ID("budget-version"), BudgetID: current.ID, PreviousVersionID: &current.ActiveVersion.ID, VersionNumber: current.ActiveVersion.VersionNumber + 1, Amount: amount, Currency: "IDR", EffectiveAt: normalizeDate(v["effective_at"]), Reason: v["reason"], Source: "EXCEL_IMPORT", CreatedBy: actor, CreatedAt: time.Now().UTC()}
			current.Versions = append(current.Versions, version)
			current.ActiveVersion = version
			budgets[current.ID] = *current
		}
	}

	for _, row := range rows {
		if !row.Valid || row.Sheet != "Checklist" {
			continue
		}
		v := row.Values
		org := organizationByCode(organizations, v["organization_code"])
		if org == nil {
			return fmt.Errorf("Checklist baris %d: OPD tidak ditemukan", row.RowNumber)
		}
		dueAt, err := parseWorkbookTime(v["due_at"])
		if err != nil {
			return fmt.Errorf("Checklist baris %d: due_at tidak valid", row.RowNumber)
		}
		current := checklistByCode(checklists, org.ID, v["checklist_code"])
		if current == nil {
			id := store.ID("checklist")
			checklists[id] = domain.Checklist{ID: id, Code: v["checklist_code"], Title: v["title"], OrganizationID: org.ID, FiscalYearID: fiscalYearID(v["fiscal_year"]), PeriodID: periodID(v["period_code"]), DueAt: dueAt, Status: "DRAFT", Version: 1, Items: []domain.ChecklistItem{}}
		} else {
			if current.Status != "DRAFT" {
				return fmt.Errorf("Checklist %s sudah diterbitkan dan tidak dapat ditimpa", current.Code)
			}
			current.Title, current.DueAt, current.Version = v["title"], dueAt, current.Version+1
			checklists[current.ID] = *current
		}
	}

	for _, row := range rows {
		if !row.Valid || row.Sheet != "Checklist_Item" {
			continue
		}
		v := row.Values
		checklist := checklistByAnyCode(checklists, v["checklist_code"])
		if checklist == nil {
			return fmt.Errorf("Checklist Item baris %d: checklist tidak ditemukan", row.RowNumber)
		}
		indicator := masterByCodeForOrg(masters, "INDICATOR", checklist.OrganizationID, v["indicator_code"])
		sub := masterByCodeForOrg(masters, "SUBACTIVITY", checklist.OrganizationID, v["subactivity_code"])
		if indicator == nil || sub == nil {
			return fmt.Errorf("Checklist Item baris %d: indikator atau Subkegiatan tidak ditemukan", row.RowNumber)
		}
		activity, program := planningParents(masters, *sub)
		budget := budgetByKey(budgets, checklist.OrganizationID, checklist.FiscalYearID, sub.ID, sub.Code)
		budgetVersion := domain.BudgetVersion{Currency: "IDR", VersionNumber: 1}
		if budget != nil {
			budgetVersion = budget.ActiveVersion
		}
		monitor := monitoringByKey(monitoring, checklist.OrganizationID, indicator.Code, checklist.FiscalYearID, checklist.PeriodID)
		if monitor == nil {
			mid := store.ID("monitor")
			realization := domain.Realization{ID: store.ID("realization"), MonitoringItemID: mid, RevisionNumber: 1, Status: "DRAFT", BudgetVersionID: budgetVersion.ID, Version: 1}
			monitoring[mid] = domain.MonitoringItem{ID: mid, SubmissionID: store.ID("submission"), OrganizationID: checklist.OrganizationID, ProgramCode: program.Code, ActivityCode: activity.Code, SubactivityCode: sub.Code, IndicatorCode: indicator.Code, FiscalYearID: checklist.FiscalYearID, PeriodID: checklist.PeriodID, Required: boolValue(v["required"]), Status: "DRAFT", BudgetVersion: budgetVersion, Realization: realization, OperationalVersion: 1, AllowedActions: []string{"SUBMIT"}}
			copy := monitoring[mid]
			monitor = &copy
		}
		itemCode := strings.TrimSpace(v["checklist_item_code"])
		if itemCode == "" {
			itemCode = checklist.Code + ":" + sub.Code + ":" + indicator.Code
		}
		item := domain.ChecklistItem{ID: strings.TrimSpace(v["_record_id"]), Code: itemCode, MonitoringItemID: monitor.ID, ActivityCode: activity.Code, SubactivityCode: sub.Code, IndicatorCode: indicator.Code, FinancialIndicatorCode: v["financial_indicator_code"], Required: boolValue(v["required"]), RequirePerformance: boolValue(v["require_performance"]), RequireFinancial: boolValue(v["require_financial"]), RequireHPS: boolValue(v["require_hps"]), RequireOffers: boolValue(v["require_offers"]), RequireEvidence: boolValue(v["require_evidence"])}
		if item.ID == "" {
			item.ID = store.ID("checklist-item")
		}
		updated := false
		for i := range checklist.Items {
			if checklist.Items[i].Code == item.Code || checklist.Items[i].ID == item.ID {
				item.ID = checklist.Items[i].ID
				checklist.Items[i] = item
				updated = true
				break
			}
		}
		if !updated {
			checklist.Items = append(checklist.Items, item)
		}
		checklists[checklist.ID] = *checklist
	}
	return nil
}

func commitOperationalRows(rows []domain.ImportRow, organizationID string, checklists map[string]domain.Checklist, monitoring map[string]domain.MonitoringItem) (map[string]struct{}, error) {
	changedMonitoringIDs := map[string]struct{}{}
	for _, row := range rows {
		if !row.Valid || row.Sheet != "Paket" {
			continue
		}
		item, checklist := checklistItemForRow(checklists, row.Values)
		if item == nil || checklist.OrganizationID != organizationID {
			continue
		}
		m := monitoring[item.MonitoringItemID]
		hps, err := parseNonNegativeInt(row.Values["hps_idr"])
		if err != nil {
			return nil, err
		}
		if err := domain.ValidatePackage(m, hps); err != nil {
			return nil, fmt.Errorf("Paket %s: %w", row.Values["package_code"], err)
		}
		p := domain.ProcurementPackage{ID: row.Values["_record_id"], MonitoringItemID: m.ID, Code: row.Values["package_code"], Name: row.Values["package_name"], HPS: hps, Offers: []domain.Offer{}, Version: 1, Status: row.Values["status"]}
		if p.ID == "" {
			p.ID = store.ID("package")
		}
		found := false
		changed := false
		for i := range m.Packages {
			if m.Packages[i].Code == p.Code {
				existing := m.Packages[i]
				p.ID, p.Offers, p.Version = existing.ID, existing.Offers, existing.Version
				if existing.Name != p.Name || existing.HPS != p.HPS || existing.Status != p.Status {
					p.Version++
					m.Packages[i] = p
					changed = true
				}
				found = true
				break
			}
		}
		if !found {
			m.Packages = append(m.Packages, p)
			changed = true
		}
		if changed {
			m.OperationalVersion++
			monitoring[m.ID] = m
			changedMonitoringIDs[m.ID] = struct{}{}
		}
	}
	for _, row := range rows {
		if !row.Valid || row.Sheet != "Penawaran" {
			continue
		}
		m, pi := monitoringPackageByCode(monitoring, organizationID, row.Values["package_code"])
		if m == nil {
			continue
		}
		amount, err := parseNonNegativeInt(row.Values["amount_idr"])
		if err != nil {
			return nil, err
		}
		o := domain.Offer{ID: row.Values["_record_id"], Code: row.Values["offer_code"], Vendor: row.Values["vendor_name"], Amount: amount, Selected: boolValue(row.Values["selected"]), Status: row.Values["status"]}
		if o.ID == "" {
			o.ID = store.ID("offer")
		}
		if amount > m.Packages[pi].HPS {
			o.Warning = "Penawaran melebihi HPS"
		}
		if o.Selected {
			for _, existing := range m.Packages[pi].Offers {
				if existing.Selected && existing.Code != o.Code {
					return nil, fmt.Errorf("Paket %s memiliki lebih dari satu Penawaran terpilih", m.Packages[pi].Code)
				}
			}
		}
		found := false
		changed := false
		for i := range m.Packages[pi].Offers {
			if m.Packages[pi].Offers[i].Code == o.Code {
				existing := m.Packages[pi].Offers[i]
				o.ID = existing.ID
				if existing.Vendor != o.Vendor || existing.Amount != o.Amount || existing.Selected != o.Selected || existing.Warning != o.Warning || existing.Status != o.Status {
					m.Packages[pi].Offers[i] = o
					changed = true
				}
				found = true
				break
			}
		}
		if !found {
			m.Packages[pi].Offers = append(m.Packages[pi].Offers, o)
			changed = true
		}
		if changed {
			m.Packages[pi].Version++
			m.OperationalVersion++
			monitoring[m.ID] = *m
			changedMonitoringIDs[m.ID] = struct{}{}
		}
	}
	for _, row := range rows {
		if !row.Valid || row.Sheet != "Realisasi" {
			continue
		}
		item, checklist := checklistItemForRow(checklists, row.Values)
		if item == nil || checklist.OrganizationID != organizationID {
			continue
		}
		m := monitoring[item.MonitoringItemID]
		m.Realization.Code = row.Values["realization_code"]
		if row.Values["dimension"] == "FINANCIAL" {
			actual, err := parseNonNegativeInt(row.Values["actual_value"])
			if err != nil {
				return nil, err
			}
			if actual > m.BudgetVersion.Amount {
				return nil, fmt.Errorf("Realisasi %s melebihi Pagu aktif", row.Values["realization_code"])
			}
			if m.Realization.Financial == actual && m.Realization.Code == row.Values["realization_code"] && m.Realization.Notes == row.Values["notes"] && m.Realization.Cause == row.Values["cause"] && m.Realization.FollowUpPlan == row.Values["follow_up_plan"] {
				continue
			}
			m.Realization.Financial = actual
		} else {
			if m.Realization.Performance == row.Values["actual_value"] && m.Realization.Code == row.Values["realization_code"] && m.Realization.Notes == row.Values["notes"] && m.Realization.Cause == row.Values["cause"] && m.Realization.FollowUpPlan == row.Values["follow_up_plan"] {
				continue
			}
			m.Realization.Performance = row.Values["actual_value"]
		}
		m.Realization.Notes, m.Realization.Cause, m.Realization.FollowUpPlan = row.Values["notes"], row.Values["cause"], row.Values["follow_up_plan"]
		m.Realization.Status = "DRAFT"
		m.Realization.Version++
		m.OperationalVersion++
		monitoring[m.ID] = m
		changedMonitoringIDs[m.ID] = struct{}{}
	}
	for _, row := range rows {
		if !row.Valid || row.Sheet != "Evidence_Meta" {
			continue
		}
		m := monitoringForTargetCode(monitoring, organizationID, row.Values["target_code"])
		if m == nil {
			continue
		}
		e := domain.Evidence{ID: row.Values["_record_id"], MonitoringItemID: m.ID, Name: row.Values["file_name"], Type: row.Values["document_type"], Status: "PENDING_UPLOAD", TargetType: row.Values["target_type"], TargetCode: row.Values["target_code"], DocumentType: row.Values["document_type"], Description: row.Values["description"]}
		if e.ID == "" {
			e.ID = store.ID("evidence")
		}
		found := false
		changed := false
		for i := range m.Evidences {
			if m.Evidences[i].TargetType == e.TargetType && m.Evidences[i].TargetCode == e.TargetCode && m.Evidences[i].Name == e.Name {
				existing := m.Evidences[i]
				e.ID, e.Size, e.Type, e.Status, e.StorageKey = existing.ID, existing.Size, existing.Type, existing.Status, existing.StorageKey
				if existing.DocumentType != e.DocumentType || existing.Description != e.Description {
					m.Evidences[i] = e
					changed = true
				}
				found = true
				break
			}
		}
		if !found {
			m.Evidences = append(m.Evidences, e)
			changed = true
		}
		if changed {
			m.OperationalVersion++
			monitoring[m.ID] = *m
			changedMonitoringIDs[m.ID] = struct{}{}
		}
	}
	return changedMonitoringIDs, nil
}

func masterByCodeForOrg(items map[string]domain.MasterRecord, kind, orgID, code string) *domain.MasterRecord {
	for _, item := range items {
		if item.Kind == kind && item.OrganizationID == orgID && strings.EqualFold(item.Code, code) {
			copy := item
			return &copy
		}
	}
	return nil
}
func planningParents(masters map[string]domain.MasterRecord, sub domain.MasterRecord) (domain.MasterRecord, domain.MasterRecord) {
	activity := masters[sub.ParentID]
	program := masters[activity.ParentID]
	return activity, program
}
func fiscalYearID(year string) string {
	year = strings.TrimSpace(year)
	if strings.HasPrefix(year, "fy-") {
		return year
	}
	return "fy-" + year
}
func periodID(code string) string {
	code = strings.TrimSpace(code)
	if code == "" || strings.HasPrefix(code, "period-") {
		return code
	}
	return "period-" + strings.ToLower(code)
}
func targetKey(org, indicator, year, period, dimension, valueType string) string {
	return strings.Join([]string{org, indicator, year, period, dimension, valueType}, "|")
}
func targetByKey(items map[string]domain.Target, key string) *domain.Target {
	for _, item := range items {
		if targetKey(item.OrganizationID, item.IndicatorID, item.FiscalYearID, item.PeriodID, item.Dimension, item.ValueType) == key {
			copy := item
			return &copy
		}
	}
	return nil
}
func budgetByKey(items map[string]domain.Budget, org, year, subID, subCode string) *domain.Budget {
	for _, item := range items {
		if item.OrganizationID == org && item.FiscalYearID == year && (item.SubactivityID == subID || strings.EqualFold(item.SubactivityCode, subCode)) {
			copy := item
			return &copy
		}
	}
	return nil
}
func checklistByCode(items map[string]domain.Checklist, org, code string) *domain.Checklist {
	for _, item := range items {
		if item.OrganizationID == org && strings.EqualFold(item.Code, code) {
			copy := item
			return &copy
		}
	}
	return nil
}
func checklistByAnyCode(items map[string]domain.Checklist, code string) *domain.Checklist {
	for _, item := range items {
		if strings.EqualFold(item.Code, code) {
			copy := item
			return &copy
		}
	}
	return nil
}
func monitoringByKey(items map[string]domain.MonitoringItem, org, indicator, year, period string) *domain.MonitoringItem {
	for _, item := range items {
		if item.OrganizationID == org && item.IndicatorCode == indicator && item.FiscalYearID == year && item.PeriodID == period {
			copy := item
			return &copy
		}
	}
	return nil
}
func normalizeDate(value string) string {
	if t, err := parseWorkbookTime(value); err == nil {
		return t.Format("2006-01-02")
	}
	return value
}
func parseWorkbookTime(value string) (time.Time, error) {
	value = strings.TrimSpace(value)
	for _, layout := range []string{time.RFC3339, "2006-01-02", "2006-01-02 15:04:05"} {
		if t, err := time.Parse(layout, value); err == nil {
			return t.UTC(), nil
		}
	}
	serial, err := strconv.ParseFloat(value, 64)
	if err != nil {
		return time.Time{}, err
	}
	return time.Date(1899, 12, 30, 0, 0, 0, 0, time.UTC).Add(time.Duration(serial * float64(24*time.Hour))), nil
}
func checklistItemForRow(items map[string]domain.Checklist, values map[string]string) (*domain.ChecklistItem, *domain.Checklist) {
	for _, checklist := range items {
		if values["checklist_code"] != "" && !strings.EqualFold(checklist.Code, values["checklist_code"]) {
			continue
		}
		for _, item := range checklist.Items {
			if (values["checklist_item_code"] != "" && strings.EqualFold(item.Code, values["checklist_item_code"])) || (values["checklist_item_id"] != "" && item.ID == values["checklist_item_id"]) {
				itemCopy, checklistCopy := item, checklist
				return &itemCopy, &checklistCopy
			}
		}
	}
	return nil, nil
}
func monitoringPackageByCode(items map[string]domain.MonitoringItem, org, code string) (*domain.MonitoringItem, int) {
	for _, item := range items {
		if item.OrganizationID != org {
			continue
		}
		for i, p := range item.Packages {
			if strings.EqualFold(p.Code, code) {
				copy := item
				return &copy, i
			}
		}
	}
	return nil, -1
}
func monitoringForTargetCode(items map[string]domain.MonitoringItem, org, code string) *domain.MonitoringItem {
	for _, item := range items {
		if item.OrganizationID != org {
			continue
		}
		if item.Realization.Code == code {
			copy := item
			return &copy
		}
		for _, p := range item.Packages {
			if p.Code == code {
				copy := item
				return &copy
			}
		}
	}
	return nil
}

func cloneTargets(source map[string]domain.Target) map[string]domain.Target {
	result := make(map[string]domain.Target, len(source))
	for id, item := range source {
		result[id] = item
	}
	return result
}

func cloneBudgets(source map[string]domain.Budget) map[string]domain.Budget {
	result := make(map[string]domain.Budget, len(source))
	for id, item := range source {
		item.Versions = append([]domain.BudgetVersion(nil), item.Versions...)
		result[id] = item
	}
	return result
}

func cloneMonitoring(source map[string]domain.MonitoringItem) map[string]domain.MonitoringItem {
	result := make(map[string]domain.MonitoringItem, len(source))
	for id, item := range source {
		item.AllowedActions = append([]string(nil), item.AllowedActions...)
		item.Evidences = append([]domain.Evidence(nil), item.Evidences...)
		item.Packages = append([]domain.ProcurementPackage(nil), item.Packages...)
		for index := range item.Packages {
			item.Packages[index].Offers = append([]domain.Offer(nil), item.Packages[index].Offers...)
		}
		result[id] = item
	}
	return result
}

func cloneChecklists(source map[string]domain.Checklist) map[string]domain.Checklist {
	result := make(map[string]domain.Checklist, len(source))
	for id, item := range source {
		item.Items = append([]domain.ChecklistItem(nil), item.Items...)
		result[id] = item
	}
	return result
}

func checklistOrganizationIDs(rows []domain.ImportRow, checklists map[string]domain.Checklist) []string {
	seen := map[string]bool{}
	for _, row := range rows {
		if !row.Valid || (row.Sheet != "Checklist" && row.Sheet != "Checklist_Item") {
			continue
		}
		if checklist := checklistByAnyCode(checklists, row.Values["checklist_code"]); checklist != nil {
			seen[checklist.OrganizationID] = true
		}
	}
	ids := make([]string, 0, len(seen))
	for id := range seen {
		ids = append(ids, id)
	}
	return ids
}
