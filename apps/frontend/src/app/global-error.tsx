"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <html lang="id"><body><main style={{ minHeight: "100vh", display: "grid", placeItems: "center", fontFamily: "Inter, sans-serif", background: "#f8fafc", color: "#0f172a", padding: 24 }}><section style={{ maxWidth: 440, background: "white", border: "1px solid #e2e8f0", borderRadius: 12, padding: 32, textAlign: "center" }}><p style={{ color: "#b91c1c", fontWeight: 700 }}>Kesalahan aplikasi</p><h1 style={{ fontSize: 22 }}>E-Monev tidak dapat ditampilkan</h1><p style={{ color: "#475569" }}>Muat ulang tampilan. Jika masalah berlanjut, catat waktu kejadian untuk administrator.</p><button type="button" onClick={reset} style={{ minHeight: 44, marginTop: 16, border: 0, borderRadius: 8, padding: "0 18px", background: "#1d4ed8", color: "white", fontWeight: 600, cursor: "pointer" }}>Coba lagi</button></section></main></body></html>;
}
