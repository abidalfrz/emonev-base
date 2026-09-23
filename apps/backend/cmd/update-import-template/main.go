package main

import (
	"bytes"
	"fmt"
	"os"
	"strconv"
	"strings"

	"github.com/xuri/excelize/v2"
)

type sheetContract struct {
	name      string
	tableName string
	headers   []string
}

func main() {
	if len(os.Args) != 2 {
		fmt.Fprintln(os.Stderr, "usage: update-import-template <workbook.xlsx>")
		os.Exit(2)
	}
	path := os.Args[1]
	file, err := excelize.OpenFile(path)
	if err != nil {
		panic(err)
	}
	defer file.Close()

	contracts := []sheetContract{
		{name: "Checklist_Item", tableName: "ChecklistItemTable", headers: []string{"_record_id", "_row_version", "checklist_code", "checklist_item_code", "activity_code", "subactivity_code", "indicator_code", "financial_indicator_code", "required", "require_performance", "require_financial", "require_hps", "require_offers", "require_evidence"}},
		{name: "Paket", tableName: "PackageTable", headers: []string{"_record_id", "_row_version", "checklist_code", "checklist_item_code", "package_code", "package_name", "subactivity_code", "hps_idr", "status"}},
		{name: "Penawaran", tableName: "OfferTable", headers: []string{"_record_id", "_row_version", "package_code", "offer_code", "vendor_name", "amount_idr", "selected", "warning", "status"}},
		{name: "Realisasi", tableName: "RealizationTable", headers: []string{"_record_id", "_row_version", "realization_code", "checklist_code", "checklist_item_code", "indicator_code", "period_code", "dimension", "value_type", "actual_value", "notes", "cause", "follow_up_plan", "status"}},
		{name: "Evidence_Meta", tableName: "EvidenceMetaTable", headers: []string{"_record_id", "_row_version", "target_type", "target_code", "document_type", "file_name", "description", "upload_status"}},
	}
	for _, contract := range contracts {
		if err := rewriteContract(file, contract); err != nil {
			panic(err)
		}
	}
	if err := file.SetCellValue("Info", "B5", "1.2"); err != nil {
		panic(err)
	}
	if err := file.SetCellValue("Info", "A3", "Snapshot data aktif. Gunakan checklist_code dan checklist_item_code sebagai referensi lintas-sheet; metadata abu-abu dikelola sistem."); err != nil {
		panic(err)
	}
	if err := file.SaveAs(path); err != nil {
		panic(err)
	}
}

func rewriteContract(file *excelize.File, contract sheetContract) error {
	headerStyle, _ := file.GetCellStyle(contract.name, "A4")
	rowStyle, _ := file.GetCellStyle(contract.name, "A5")
	for row := 4; row <= 100; row++ {
		for column := 1; column <= 16; column++ {
			cell, _ := excelize.CoordinatesToCellName(column, row)
			if err := file.SetCellValue(contract.name, cell, nil); err != nil {
				return err
			}
		}
	}
	for index, header := range contract.headers {
		cell, _ := excelize.CoordinatesToCellName(index+1, 4)
		if err := file.SetCellValue(contract.name, cell, header); err != nil {
			return err
		}
		if err := file.SetCellStyle(contract.name, cell, cell, headerStyle); err != nil {
			return err
		}
		dataCell, _ := excelize.CoordinatesToCellName(index+1, 5)
		if err := file.SetCellStyle(contract.name, dataCell, dataCell, rowStyle); err != nil {
			return err
		}
	}
	end, _ := excelize.CoordinatesToCellName(len(contract.headers), 5)
	return updateTableDefinition(file, contract.tableName, "A4:"+end, contract.headers)
}

func updateTableDefinition(file *excelize.File, tableName, cellRange string, headers []string) error {
	found := false
	file.Pkg.Range(func(key, value any) bool {
		path, pathOK := key.(string)
		content, contentOK := value.([]byte)
		if !pathOK || !contentOK || !strings.HasPrefix(path, "xl/tables/table") || !bytes.Contains(content, []byte(`name="`+tableName+`"`)) {
			return true
		}
		content = replaceAttribute(content, "ref", cellRange)
		start := bytes.Index(content, []byte("<x:tableColumns"))
		end := bytes.Index(content, []byte("</x:tableColumns>"))
		if start < 0 || end < 0 {
			return true
		}
		end += len("</x:tableColumns>")
		var columns strings.Builder
		columns.WriteString(`<x:tableColumns count="` + strconv.Itoa(len(headers)) + `">`)
		for index, header := range headers {
			columns.WriteString(`<x:tableColumn id="` + strconv.Itoa(index+1) + `" name="` + header + `" />`)
		}
		columns.WriteString(`</x:tableColumns>`)
		updated := append([]byte{}, content[:start]...)
		updated = append(updated, []byte(columns.String())...)
		updated = append(updated, content[end:]...)
		file.Pkg.Store(path, updated)
		found = true
		return false
	})
	if !found {
		return fmt.Errorf("table %s tidak ditemukan", tableName)
	}
	return nil
}

func replaceAttribute(content []byte, name, value string) []byte {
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
