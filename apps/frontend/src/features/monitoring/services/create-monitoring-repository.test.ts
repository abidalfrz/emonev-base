import { afterEach, describe, expect, it, vi } from "vitest";
import { createMonitoringRepository } from "./create-monitoring-repository";
import { HttpMonitoringRepository } from "./http-monitoring-repository";
import { MockMonitoringRepository } from "./mock-monitoring-repository";

describe("monitoring repository selection", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("menggunakan mock secara default", () => { vi.stubEnv("NEXT_PUBLIC_API_MODE", "mock"); expect(createMonitoringRepository()).toBeInstanceOf(MockMonitoringRepository); });
  it("dapat diganti ke HTTP tanpa mengubah component", () => { vi.stubEnv("NEXT_PUBLIC_API_MODE", "http"); expect(createMonitoringRepository()).toBeInstanceOf(HttpMonitoringRepository); });
});
