import { describe, expect, it } from "vitest";
import { formatDateTime, formatPercentage, formatRupiah } from "./id";

describe("Indonesian formatting", () => {
  it("memformat Rupiah tanpa pecahan", () => { expect(formatRupiah(1_250_000)).toContain("1.250.000"); });
  it("membedakan null dari nol pada persentase", () => { expect(formatPercentage(null)).toBe("N/A"); expect(formatPercentage(0)).toBe("0%"); });
  it("menampilkan waktu dalam zona Asia/Jakarta", () => { expect(formatDateTime("2026-06-18T02:00:00.000Z")).toContain("09.00"); });
});
