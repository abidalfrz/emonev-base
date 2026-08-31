import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { PreviewSessionProvider, usePreviewSession } from "./preview-session";

function wrapper({ children }: { children: ReactNode }) { return <PreviewSessionProvider>{children}</PreviewSessionProvider>; }

describe("mock authentication session", () => {
  beforeEach(() => window.localStorage.clear());

  it("menolak kredensial yang tidak valid dengan pesan generik", async () => {
    const { result } = renderHook(() => usePreviewSession(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("ANONYMOUS"));
    const loginResult = await act(() => result.current.login({ identifier: "unknown", password: "wrong" }));
    expect(loginResult).toEqual({ ok: false, message: "Email/username atau password tidak sesuai." });
  });

  it("menentukan role dari akun dan menghapus sesi saat logout", async () => {
    const { result } = renderHook(() => usePreviewSession(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("ANONYMOUS"));
    await act(() => result.current.login({ identifier: "pimpinan@emonev.local", password: "Demo123!" }));
    expect(result.current.role).toBe("PIMPINAN");
    expect(window.localStorage.getItem("emonev.mock.session.v1")).toBe("PIMPINAN");
    act(() => result.current.logout());
    expect(result.current.status).toBe("ANONYMOUS");
    expect(window.localStorage.getItem("emonev.mock.session.v1")).toBeNull();
  });
});
