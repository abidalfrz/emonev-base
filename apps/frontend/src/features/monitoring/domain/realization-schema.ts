import { z } from "zod";

const baseRealizationSchema = z
  .object({
    periodicActual: z.coerce.number({ invalid_type_error: "Realisasi periodik wajib diisi" }).min(0, "Nilai tidak boleh negatif"),
    cumulativeActual: z.coerce.number({ invalid_type_error: "Realisasi kumulatif wajib diisi" }).min(0, "Nilai tidak boleh negatif"),
    budgetRealization: z.coerce.number({ invalid_type_error: "Realisasi anggaran wajib diisi" }).min(0, "Nilai tidak boleh negatif"),
    narrative: z.string().trim().min(20, "Narasi minimal 20 karakter").max(5000, "Narasi maksimal 5.000 karakter"),
    cause: z.string().trim().max(5000, "Penyebab maksimal 5.000 karakter"),
    followUp: z.string().trim().max(5000, "Tindak lanjut maksimal 5.000 karakter"),
  })
  .refine((data) => data.cumulativeActual >= data.periodicActual, {
    path: ["cumulativeActual"],
    message: "Realisasi kumulatif harus sama dengan atau lebih besar dari realisasi periodik",
  });

export const createRealizationSchema = (availableBudget: number) => baseRealizationSchema.superRefine((data, context) => {
  if (data.budgetRealization > availableBudget) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["budgetRealization"], message: "Realisasi tidak boleh melebihi Pagu yang tersedia" });
  }
});

export const realizationSchema = createRealizationSchema(Number.MAX_SAFE_INTEGER);

export type RealizationFormValues = z.infer<typeof realizationSchema>;
