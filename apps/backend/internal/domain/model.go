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

type Target struct {
	ID             string `json:"id"`
	OrganizationID string `json:"organizationId"`
	IndicatorID    string `json:"indicatorId"`
	IndicatorCode  string `json:"indicatorCode"`
	FiscalYearID   string `json:"fiscalYearId"`
	TargetHorizon  string `json:"targetHorizon"`
	PeriodID       string `json:"periodId,omitempty"`
	Dimension      string `json:"dimension"`
	ValueType      string `json:"valueType,omitempty"`
	Value          string `json:"value"`
	Status         string `json:"status"`
	Version        int    `json:"version"`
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
	ID                     string `json:"id"`
	Code                   string `json:"code"`
	MonitoringItemID       string `json:"monitoringItemId"`
	ActivityCode           string `json:"activityCode"`
	SubactivityCode        string `json:"subactivityCode"`
	IndicatorCode          string `json:"indicatorCode"`
	FinancialIndicatorCode string `json:"financialIndicatorCode,omitempty"`
	Required               bool   `json:"required"`
	RequirePerformance     bool   `json:"requirePerformance"`
	RequireFinancial       bool   `json:"requireFinancial"`
	RequireHPS             bool   `json:"requireHps"`
	RequireOffers          bool   `json:"requireOffers"`
	RequireEvidence        bool   `json:"requireEvidence"`
}

type ChecklistConfirmation struct {
	ChecklistID        string    `json:"checklistId"`
	ChecklistItemID    string    `json:"checklistItemId"`
	MonitoringItemID   string    `json:"monitoringItemId"`
	OrganizationID     string    `json:"organizationId"`
	Confirmed          bool      `json:"confirmed"`
	ConfirmedBy        string    `json:"confirmedBy"`
	ConfirmedAt        time.Time `json:"confirmedAt"`
	OperationalVersion int       `json:"operationalVersion"`
	Version            int       `json:"version"`
}

type Evidence struct {
	ID               string `json:"id"`
	MonitoringItemID string `json:"monitoringItemId"`
	Name             string `json:"name"`
	Size             int64  `json:"size"`
	Type             string `json:"type"`
	Status           string `json:"status"`
	StorageKey       string `json:"storageKey,omitempty"`
	TargetType       string `json:"targetType,omitempty"`
	TargetCode       string `json:"targetCode,omitempty"`
	DocumentType     string `json:"documentType,omitempty"`
	Description      string `json:"description,omitempty"`
}

type Offer struct {
	ID       string `json:"id"`
	Code     string `json:"code"`
	Vendor   string `json:"vendor"`
	Amount   int64  `json:"amount"`
	Selected bool   `json:"selected"`
	Warning  string `json:"warning,omitempty"`
	Status   string `json:"status,omitempty"`
}

type ProcurementPackage struct {
	ID               string  `json:"id"`
	MonitoringItemID string  `json:"monitoringItemId"`
	Code             string  `json:"code"`
	Name             string  `json:"name"`
	HPS              int64   `json:"hps"`
	Offers           []Offer `json:"offers"`
	Version          int     `json:"version"`
	Status           string  `json:"status,omitempty"`
}

type Realization struct {
	ID               string `json:"id"`
	Code             string `json:"code,omitempty"`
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
	ID                 string               `json:"id"`
	SubmissionID       string               `json:"submissionId"`
	OrganizationID     string               `json:"organizationId"`
	ProgramCode        string               `json:"programCode"`
	ActivityCode       string               `json:"activityCode"`
	SubactivityCode    string               `json:"subactivityCode"`
	IndicatorCode      string               `json:"indicatorCode"`
	FiscalYearID       string               `json:"fiscalYearId"`
	PeriodID           string               `json:"periodId"`
	Required           bool                 `json:"required"`
	Status             string               `json:"status"`
	BudgetVersion      BudgetVersion        `json:"budgetVersion"`
	Realization        Realization          `json:"realization"`
	Packages           []ProcurementPackage `json:"packages"`
	Evidences          []Evidence           `json:"evidences"`
	OperationalVersion int                  `json:"operationalVersion"`
	AllowedActions     []string             `json:"allowedActions"`
}

type ImportRowError struct {
	RowNumber          int    `json:"rowNumber"`
	Sheet              string `json:"sheet"`
	Field              string `json:"field"`
	Problem            string `json:"problem"`
	ExpectedCorrection string `json:"expectedCorrection"`
	Severity           string `json:"severity"`
}

type Organization struct {
	ID        string `json:"id"`
	Code      string `json:"code"`
	Name      string `json:"name"`
	Label     string `json:"label"`
	ParentID  string `json:"parentId,omitempty"`
	Status    string `json:"status"`
	UserCount int    `json:"userCount"`
}

// MasterRecord is the runtime representation shared by manual administration and
// Excel import. ParentID preserves the hierarchy Program -> Activity ->
// Subactivity -> Measure -> Indicator.
type MasterRecord struct {
	ID             string `json:"id"`
	Kind           string `json:"kind"`
	OrganizationID string `json:"organizationId,omitempty"`
	ParentID       string `json:"parentId,omitempty"`
	Code           string `json:"code"`
	Name           string `json:"name"`
	Description    string `json:"description,omitempty"`
	Dimension      string `json:"dimension,omitempty"`
	Unit           string `json:"unit,omitempty"`
	Aggregation    string `json:"aggregation,omitempty"`
	Direction      string `json:"direction,omitempty"`
	TargetRangeMin string `json:"targetRangeMin,omitempty"`
	TargetRangeMax string `json:"targetRangeMax,omitempty"`
	Status         string `json:"status"`
	RowVersion     int    `json:"rowVersion"`
}

type ImportSection struct {
	Name             string           `json:"name"`
	OwnerRole        Role             `json:"ownerRole"`
	OrganizationCode string           `json:"organizationCode,omitempty"`
	Status           string           `json:"status"`
	TotalRows        int              `json:"totalRows"`
	ValidRows        int              `json:"validRows"`
	WarningRows      int              `json:"warningRows"`
	ErrorRows        int              `json:"errorRows"`
	CreatedRows      int              `json:"createdRows"`
	UpdatedRows      int              `json:"updatedRows"`
	UnchangedRows    int              `json:"unchangedRows"`
	Errors           []ImportRowError `json:"errors,omitempty"`
}

type ImportRow struct {
	RowNumber          int               `json:"rowNumber"`
	Sheet              string            `json:"sheet"`
	Action             string            `json:"action"`
	Valid              bool              `json:"valid"`
	Values             map[string]string `json:"values"`
	Errors             []ImportRowError  `json:"errors"`
	ImportedEntityType string            `json:"importedEntityType,omitempty"`
	ImportedEntityID   string            `json:"importedEntityId,omitempty"`
}

type ImportJob struct {
	ID             string            `json:"id"`
	ResourceType   string            `json:"resourceType"`
	FileName       string            `json:"fileName"`
	Checksum       string            `json:"checksum"`
	Status         string            `json:"status"`
	TotalRows      int               `json:"totalRows"`
	ValidRows      int               `json:"validRows"`
	ErrorRows      int               `json:"errorRows"`
	DuplicateRows  int               `json:"duplicateRows"`
	PreviewVersion string            `json:"previewVersion"`
	Sections       []ImportSection   `json:"sections"`
	Rows           []ImportRow       `json:"rows,omitempty"`
	Approvals      map[string]string `json:"approvals,omitempty"`
	CreatedBy      string            `json:"createdBy"`
	CreatedAt      time.Time         `json:"createdAt"`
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
