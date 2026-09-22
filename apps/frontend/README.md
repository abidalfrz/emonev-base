# E-Monev Frontend

Frontend-first preview untuk baseline E-Monev pemerintah daerah.

## Commands

```bash
npm run dev
npm run lint
npm run typecheck
npm run test
npm run build
```

Development menggunakan adapter HTTP dan same-origin rewrite ke backend secara
default. Jalankan backend pada `127.0.0.1:8080`, lalu restart Next.js setelah
mengubah `.env.local`. Mode mock tetap tersedia dengan mengatur
`NEXT_PUBLIC_API_MODE=mock` untuk preview terisolasi.

## Sources of Truth

- `../../AGENTS.md`
- `../../docs/UI_UX_GUIDELINES.md`
- `../../design-system/e-monev/MASTER.md`
- `../../api/openapi.yaml`

## API Boundary

Page dan component tidak boleh mengakses fixture atau `fetch` secara langsung.
Gunakan feature service/repository agar mock adapter dapat diganti HTTP adapter pada
phase integrasi backend.
