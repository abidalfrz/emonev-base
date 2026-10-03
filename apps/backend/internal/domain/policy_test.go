package domain

import "testing"

func TestFinancialControls(t *testing.T) {
	item := MonitoringItem{BudgetVersion: BudgetVersion{Amount: 1_000}, Realization: Realization{Financial: 400}}
	if got := RemainingBudget(item); got != 600 {
		t.Fatalf("remaining = %d, want 600", got)
	}
	if err := ValidatePackage(item, 601); err != nil {
		t.Fatalf("HPS below active budget rejected: %v", err)
	}
	if err := ValidatePackage(item, 1_001); err == nil {
		t.Fatal("HPS above active budget must fail")
	}
	if err := ValidatePackage(item, 0); err == nil {
		t.Fatal("zero HPS must fail")
	}
	if err := ValidateRealization(item, 1_001); err == nil {
		t.Fatal("realization above budget must fail")
	}
}

func TestDerivedWorklistState(t *testing.T) {
	item := MonitoringItem{Status: "DRAFT"}
	if got := DeriveWorklistState(item); got != "NOT_STARTED" {
		t.Fatalf("got %s", got)
	}
	item.Realization.Financial = 10
	if got := DeriveWorklistState(item); got != "DRAFT" {
		t.Fatalf("got %s", got)
	}
	item.Realization.Notes = "Lengkap"
	if got := DeriveWorklistState(item); got != "COMPLETE" {
		t.Fatalf("got %s", got)
	}
}
