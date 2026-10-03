package domain

import (
	"errors"
	"fmt"
)

var (
	ErrNotFound   = errors.New("resource tidak ditemukan")
	ErrConflict   = errors.New("data telah berubah")
	ErrForbidden  = errors.New("aksi tidak diizinkan")
	ErrValidation = errors.New("validasi gagal")
)

func RemainingBudget(item MonitoringItem) int64 {
	remaining := item.BudgetVersion.Amount - item.Realization.Financial
	if remaining < 0 {
		return 0
	}
	return remaining
}

func ValidatePackage(item MonitoringItem, hps int64) error {
	if hps <= 0 {
		return fmt.Errorf("%w: HPS harus lebih dari nol", ErrValidation)
	}
	if hps > item.BudgetVersion.Amount {
		return fmt.Errorf("%w: HPS melebihi Pagu aktif", ErrValidation)
	}
	return nil
}

func ValidateRealization(item MonitoringItem, actual int64) error {
	if actual < 0 {
		return fmt.Errorf("%w: Realisasi tidak boleh negatif", ErrValidation)
	}
	if actual > item.BudgetVersion.Amount {
		return fmt.Errorf("%w: Realisasi tidak boleh melebihi Pagu referenced", ErrValidation)
	}
	return nil
}

func DeriveWorklistState(item MonitoringItem) string {
	if item.Status != "DRAFT" {
		return item.Status
	}
	if item.Realization.Financial == 0 && item.Realization.Performance == "" && len(item.Packages) == 0 {
		return "NOT_STARTED"
	}
	if item.Realization.Notes != "" {
		return "COMPLETE"
	}
	return "DRAFT"
}
