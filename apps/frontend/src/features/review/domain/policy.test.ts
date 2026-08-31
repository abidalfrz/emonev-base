import { describe, expect, it } from "vitest";

import { reviewFixtures } from "../data/mock-review";
import { applyPimpinanTransition, assertPimpinanTransition, getDeviation, getReviewActions, isInPimpinanScope } from "./policy";

const fixture = (index: number) => structuredClone(reviewFixtures[index]);

describe("Pimpinan review policy", () => {
  it("memulai review dari Submitted dan Resubmitted", () => {
    expect(applyPimpinanTransition(fixture(0), "START_REVIEW", { expectedVersion: 1 }).status).toBe("IN_REVIEW");
    expect(applyPimpinanTransition(fixture(1), "START_REVIEW", { expectedVersion: 1 }).status).toBe("IN_REVIEW");
  });

  it("menolak transition yang tidak didefinisikan", () => {
    expect(() => assertPimpinanTransition(fixture(0), "VERIFY", { expectedVersion: 1, confirmation: true })).toThrow("tidak diperbolehkan");
  });

  it("mewajibkan alasan pada request revision", () => {
    expect(() => assertPimpinanTransition(fixture(2), "REQUEST_REVISION", { expectedVersion: 1 })).toThrow("Alasan wajib");
    expect(applyPimpinanTransition(fixture(2), "REQUEST_REVISION", { expectedVersion: 1, reason: "Lengkapi evidence." }).status).toBe("REVISION_REQUESTED");
  });

  it("mewajibkan konfirmasi dan membuat revision resmi saat verify", () => {
    const item = fixture(2);
    expect(() => assertPimpinanTransition(item, "VERIFY", { expectedVersion: 1 })).toThrow("Konfirmasi wajib");
    const verified = applyPimpinanTransition(item, "VERIFY", { expectedVersion: 1, confirmation: true });
    expect(verified.status).toBe("VERIFIED");
    expect(verified.officialRevisions).toHaveLength(1);
    expect(verified.verifiedBy).toBe("Arif Pratama");
  });

  it("menolak verify ketika submission belum lengkap", () => {
    const incomplete = { ...fixture(2), completeness: 68 };
    expect(() => assertPimpinanTransition(incomplete, "VERIFY", { expectedVersion: 1, confirmation: true })).toThrow("Submission belum lengkap");
  });

  it("reopen membuat revision baru dan mempertahankan snapshot resmi", () => {
    const item = fixture(3);
    const reopened = applyPimpinanTransition(item, "REOPEN", { expectedVersion: 1, reason: "Koreksi nilai realisasi." });
    expect(reopened.status).toBe("REVISION_REQUESTED");
    expect(reopened.revisionNumber).toBe(item.revisionNumber + 1);
    expect(reopened.officialRevisions).toEqual(item.officialRevisions);
    expect(reopened.verifiedAt).toBeUndefined();
  });

  it("menolak reopen tanpa capability", () => {
    expect(getReviewActions(fixture(6))).toEqual([]);
    expect(() => assertPimpinanTransition(fixture(6), "REOPEN", { expectedVersion: 1, reason: "Koreksi." })).toThrow("tidak memiliki capability");
  });

  it("menolak seluruh mutation ketika Period Closed", () => {
    expect(getReviewActions(fixture(8))).toEqual([]);
    expect(() => assertPimpinanTransition(fixture(8), "START_REVIEW", { expectedVersion: 1 })).toThrow("Periode telah ditutup");
  });

  it("menolak resource di luar Organization Scope", () => {
    const outside = fixture(12);
    expect(isInPimpinanScope(outside)).toBe(false);
    expect(() => assertPimpinanTransition(outside, "START_REVIEW", { expectedVersion: 1 })).toThrow("di luar Organization Scope");
  });

  it("menolak stale version sebagai concurrency conflict", () => {
    expect(() => assertPimpinanTransition(fixture(0), "START_REVIEW", { expectedVersion: 0 })).toThrow("telah diproses pengguna lain");
  });

  it("menilai deviasi berdasarkan performance direction", () => {
    expect(getDeviation(fixture(0)).favorable).toBe(false);
    expect(getDeviation(fixture(3)).favorable).toBe(true);
  });
});
