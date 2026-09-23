package store

import (
	"strings"

	"github.com/emonev/emonev-base/apps/backend/internal/domain"
)

// NormalizeLegacyImportApprovals reconstructs approval markers that were not
// persisted by older versions of the Excel import pipeline. Existing markers
// are preserved, so partially migrated jobs are safe to normalize as well.
func NormalizeLegacyImportApprovals(job *domain.ImportJob, organizations map[string]domain.Organization, checklists map[string]domain.Checklist) bool {
	if job == nil || (job.Status != "AWAITING_APPROVAL" && job.Status != "COMPLETED") {
		return false
	}

	adminFound, adminComplete := importSectionsComplete(job.Sections, domain.RoleAdmin)
	if !adminFound || (!adminComplete && job.Status != "COMPLETED") {
		return false
	}

	approvals := make(map[string]string, len(job.Approvals)+2)
	for key, status := range job.Approvals {
		approvals[key] = status
	}
	changed := false
	if approvals["ADMIN"] == "" {
		approvals["ADMIN"] = "COMPLETED"
		changed = true
	}
	pimpinanFound, pimpinanComplete := importSectionsComplete(job.Sections, domain.RolePimpinan)
	if pimpinanFound && approvals["PIMPINAN"] == "" {
		if pimpinanComplete || job.Status == "COMPLETED" {
			approvals["PIMPINAN"] = "COMPLETED"
		} else {
			approvals["PIMPINAN"] = "PENDING"
		}
		changed = true
	}

	hasSatkerApproval := false
	for key := range approvals {
		if strings.HasPrefix(key, "SATKER:") {
			hasSatkerApproval = true
			break
		}
	}
	if approvals["PIMPINAN"] == "COMPLETED" && !hasSatkerApproval {
		_, satkerComplete := importSectionsComplete(job.Sections, domain.RoleSatker)
		status := "PENDING"
		if satkerComplete || job.Status == "COMPLETED" {
			status = "COMPLETED"
		}
		for _, organizationID := range legacyImportOrganizationIDs(*job, organizations, checklists) {
			key := "SATKER:" + organizationID
			if approvals[key] == "" {
				approvals[key] = status
				changed = true
			}
		}
	}

	if changed {
		job.Approvals = approvals
	}
	return changed
}

func importSectionsComplete(sections []domain.ImportSection, role domain.Role) (bool, bool) {
	found := false
	complete := true
	for _, section := range sections {
		if section.OwnerRole != role {
			continue
		}
		found = true
		complete = complete && section.Status == "COMPLETED"
	}
	return found, found && complete
}

func legacyImportOrganizationIDs(job domain.ImportJob, organizations map[string]domain.Organization, checklists map[string]domain.Checklist) []string {
	organizationByCode := make(map[string]string, len(organizations))
	for id, organization := range organizations {
		organizationByCode[strings.ToUpper(strings.TrimSpace(organization.Code))] = id
	}
	checklistByCode := make(map[string]domain.Checklist, len(checklists))
	for _, checklist := range checklists {
		checklistByCode[strings.ToUpper(strings.TrimSpace(checklist.Code))] = checklist
	}

	ids := map[string]struct{}{}
	addOrganizationCode := func(code string) {
		if id := organizationByCode[strings.ToUpper(strings.TrimSpace(code))]; id != "" {
			ids[id] = struct{}{}
		}
	}
	addChecklistCode := func(code string) {
		if checklist, ok := checklistByCode[strings.ToUpper(strings.TrimSpace(code))]; ok && checklist.OrganizationID != "" {
			ids[checklist.OrganizationID] = struct{}{}
		}
	}

	for _, section := range job.Sections {
		if section.OwnerRole == domain.RoleSatker {
			addOrganizationCode(section.OrganizationCode)
		}
	}
	for _, row := range job.Rows {
		if !row.Valid {
			continue
		}
		addOrganizationCode(row.Values["organization_code"])
		addChecklistCode(row.Values["checklist_code"])
	}

	result := make([]string, 0, len(ids))
	for id := range ids {
		result = append(result, id)
	}
	return result
}
