import { describe, expect, it } from "vitest";

import { realizationSchema } from "./realization-schema";

const validValues = {
  periodicActual: 20,
  cumulativeActual: 48,
  budgetRealization: 620_000_000,
  narrative: "Pelatihan telah berjalan pada sebagian besar puskesmas sasaran.",
  cause: "Jadwal dua angkatan bergeser.",
  followUp: "Pelatihan susulan dijadwalkan pada Juli.",
};

describe("realizationSchema", () => {
  it("menerima realisasi yang valid", () => {
    expect(realizationSchema.safeParse(validValues).success).toBe(true);
  });

  it("menolak kumulatif yang lebih kecil dari periodik", () => {
    const result = realizationSchema.safeParse({ ...validValues, cumulativeActual: 10 });
    expect(result.success).toBe(false);
  });

  it("mewajibkan narasi yang cukup jelas", () => {
    const result = realizationSchema.safeParse({ ...validValues, narrative: "Terlaksana" });
    expect(result.success).toBe(false);
  });
});
