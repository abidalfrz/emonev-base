# E-Monev Frontend

## Deployment Oracle Linux

Panduan clone-to-deploy dengan SQLite, systemd, Nginx, dan HTTPS tersedia di [`docs/DEPLOY_ORACLE_LINUX.md`](docs/DEPLOY_ORACLE_LINUX.md).

Frontend-first preview untuk baseline E-Monev pemerintah daerah.

## Commands 

> Jalankan di apps/frontend

```bash
npm run dev
npm run lint
npm run typecheck
npm run test
npm run build
```

Preview menggunakan mock adapter secara default. Salin `.env.example` menjadi
`.env.local` hanya jika perlu mengganti mode API atau base URL.

## Sources of Truth

- `../../AGENTS.md`
- `../../docs/UI_UX_GUIDELINES.md`
- `../../design-system/e-monev/MASTER.md`
- `../../api/openapi.yaml`

## API Boundary

Page dan component tidak boleh mengakses fixture atau `fetch` secara langsung.
Gunakan feature service/repository agar mock adapter dapat diganti HTTP adapter pada
phase integrasi backend.
