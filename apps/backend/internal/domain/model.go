package domain

import "time"

type Role string

const (
	RoleAdmin    Role = "ADMIN"
	RolePimpinan Role = "PIMPINAN"
	RoleSatker   Role = "SATKER"
)

type BudgetVersion struct {
	ID                string    `json:"id"`
	BudgetID          string    `json:"budgetId"`
	PreviousVersionID *string   `json:"previousVersionId"`
	VersionNumber     int       `json:"versionNumber"`
	Amount            int64     `json:"amount"`
	Currency          string    `json:"currency"`
	FundingSourceID   *string   `json:"fundingSourceId"`
	EffectiveAt       string    `json:"effectiveAt"`
	Reason            string    `json:"reason"`
	Source            string    `json:"source"`
	CreatedBy         string    `json:"createdBy"`
	CreatedAt         time.Time `json:"createdAt"`
}

type Budget struct {
	ID              string          `json:"id"`
	OrganizationID  string          `json:"organizationId"`
	FiscalYearID    string          `json:"fiscalYearId"`
	ProgramCode     string          `json:"programCode"`
	ActivityCode    string          `json:"activityCode"`
	SubactivityID   string          `json:"subactivityId"`
	SubactivityCode string          `json:"subactivityCode"`
	ActiveVersion   BudgetVersion   `json:"activeVersion"`
	Versions        []BudgetVersion `json:"versions,omitempty"`
}

type Checklist struct {
	ID             string          `json:"id"`
	Code           string          `json:"code"`
	Title          string          `json:"title"`
	OrganizationID string          `json:"organizationId"`
	FiscalYearID   string          `json:"fiscalYearId"`
	PeriodID       string          `json:"periodId"`
	DueAt          time.Time       `json:"dueAt"`
	Status         string          `json:"status"`
	Items          []ChecklistItem `json:"items"`
	Version        int             `json:"version"`
}

type ChecklistItem struct {
	ID                 string `json:"id"`
	ActivityCode       string `json:"activityCode"`
	SubactivityCode    string `json:"subactivityCode"`
	IndicatorCode      string `json:"indicatorCode"`
	Required           bool   `json:"required"`
	RequirePerformance bool   `json:"requirePerformance"`
	RequireFinancial   bool   `json:"requireFinancial"`
	RequireHPS         bool   `json:"requireHps"`
	RequireOffers      bool   `json:"requireOffers"`
	RequireEvidence    bool   `json:"requireEvidence"`
}

type Offer struct {
	ID       string `json:"id"`
	Code     string `json:"code"`
	Vendor   string `json:"vendor"`
	Amount   int64  `json:"amount"`
	Selected bool   `json:"selected"`
	Warning  string `json:"warning,omitempty"`
}

type ProcurementPackage struct {
	ID               string  `json:"id"`
	MonitoringItemID string  `json:"monitoringItemId"`
	Code             string  `json:"code"`
	Name             string  `json:"name"`
	HPS              int64   `json:"hps"`
	Offers           []Offer `json:"offers"`
	Version          int     `json:"version"`
}

type Realization struct {
	ID               string `json:"id"`
	MonitoringItemID string `json:"monitoringItemId"`
	RevisionNumber   int    `json:"revisionNumber"`
	Status           string `json:"status"`
	Performance      string `json:"performanceActual"`
	Financial        int64  `json:"financialActual"`
	Notes            string `json:"notes"`
	Cause            string `json:"cause"`
	FollowUpPlan     string `json:"followUpPlan"`
	BudgetVersionID  string `json:"budgetVersionId"`
	Version          int    `json:"version"`
}

type MonitoringItem struct {
	ID              string               `json:"id"`
	SubmissionID    string               `json:"submissionId"`
	OrganizationID  string               `json:"organizationId"`
	ProgramCode     string               `json:"programCode"`
	ActivityCode    string               `json:"activityCode"`
	SubactivityCode string               `json:"subactivityCode"`
	IndicatorCode   string               `json:"indicatorCode"`
	FiscalYearID    string               `json:"fiscalYearId"`
	PeriodID        string               `json:"periodId"`
	Required        bool                 `json:"required"`
	Status          string               `json:"status"`
	BudgetVersion   BudgetVersion        `json:"budgetVersion"`
	Realization     Realization          `json:"realization"`
	Packages        []ProcurementPackage `json:"packages"`
	AllowedActions  []string             `json:"allowedActions"`
}

type ImportRowError struct {
	RowNumber          int    `json:"rowNumber"`
	Sheet              string `json:"sheet"`
	Field              string `json:"field"`
	Problem            string `json:"problem"`
	ExpectedCorrection string `json:"expectedCorrection"`
	Severity           string `json:"severity"`
}

type ImportSection struct {
	Name        string           `json:"name"`
	OwnerRole   Role             `json:"ownerRole"`
	Status      string           `json:"status"`
	TotalRows   int              `json:"totalRows"`
	ValidRows   int              `json:"validRows"`
	WarningRows int              `json:"warningRows"`
	ErrorRows   int              `json:"errorRows"`
	Errors      []ImportRowError `json:"errors,omitempty"`
}

type ImportJob struct {
	ID             string          `json:"id"`
	FileName       string          `json:"fileName"`
	Checksum       string          `json:"checksum"`
	Status         string          `json:"status"`
	PreviewVersion string          `json:"previewVersion"`
	Sections       []ImportSection `json:"sections"`
	CreatedBy      string          `json:"createdBy"`
	CreatedAt      time.Time       `json:"createdAt"`
}

type TransferImpact struct {
	SourceBudgetID      string   `json:"sourceBudgetId"`
	DestinationBudgetID string   `json:"destinationBudgetId"`
	Amount              int64    `json:"amount"`
	SourceBefore        int64    `json:"sourceBefore"`
	SourceAfter         int64    `json:"sourceAfter"`
	DestinationBefore   int64    `json:"destinationBefore"`
	DestinationAfter    int64    `json:"destinationAfter"`
	CurrentRealization  int64    `json:"currentRealization"`
	ActiveHPS           int64    `json:"activeHps"`
	ActiveOffers        int64    `json:"activeOffers"`
	Warnings            []string `json:"warnings"`
	BlockingErrors      []string `json:"blockingErrors"`
	PreviewVersion      string   `json:"previewVersion"`
}

type AuditEvent struct {
	ID         string    `json:"id"`
	OccurredAt time.Time `json:"occurredAt"`
	Actor      string    `json:"actor"`
	Action     string    `json:"action"`
	EntityType string    `json:"entityType"`
	EntityID   string    `json:"entityId"`
	Reason     string    `json:"reason,omitempty"`
}
