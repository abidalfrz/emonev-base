# DATABASE DESIGN — BASELINE PRODUCT E-MONEV

**Product:** Baseline Web E-Monev  
**Database:** PostgreSQL  
**Version:** 1.0  
**Last Updated:** 29 Agustus 2026  
**Status:** Baseline Logical Database Design  

---

## 1. Tujuan

Dokumen ini mendefinisikan logical schema PostgreSQL untuk memenuhi PRD, Business Rules, Workflow, RBAC, dan OpenAPI.

Desain berfokus pada:

- Satu Institution per deployment.
- Organization hierarchy dan scope.
- Tiga role baseline.
- Target/Actual periodik dan kumulatif.
- Budget Version tanpa overwrite.
- Realization Revision dan workflow final Verified.
- Official Report Snapshot.
- Audit Event append-only.
- Transaction integrity dan traceability.

Dokumen ini bukan migration SQL final. Nama/tipe dapat disesuaikan secara terbatas saat implementasi, tetapi invariant dan relasi tidak boleh berubah tanpa keputusan terdokumentasi.

---

## 2. Database Conventions

### Naming

- Table dan column: `snake_case`.
- Table: plural noun.
- Primary key: `id`.
- Foreign key: `<entity>_id`.
- Timestamp: `<event>_at`.
- Actor: `<event>_by`.
- Boolean: `is_*`.
- Optimistic version: `row_version`.

### Identifier

- Gunakan UUID.
- UUID dibuat aplikasi atau fungsi PostgreSQL yang ditetapkan migration.
- UUID tidak membawa business meaning.
- Business code disimpan terpisah dan diberi unique constraint.

### Date dan Time

- Timestamp: `timestamptz`, disimpan UTC.
- Date administratif: `date`.
- Deployment timezone disimpan di Institution setting, default `Asia/Jakarta`.

### Numeric

- Uang: `numeric(24,2)`.
- Nilai indikator: `numeric(30,6)` sebagai baseline.
- Persentase: `numeric(12,6)`.
- Jangan gunakan `real`, `float4`, atau `float8` untuk nilai resmi.

### Standard Columns

Table mutable umumnya memiliki:

```text
id uuid primary key
created_at timestamptz not null
created_by uuid null
updated_at timestamptz not null
updated_by uuid null
row_version bigint not null default 1
```

Table history/append-only tidak memerlukan `updated_*`.

### Delete Policy

- Domain/master record menggunakan status Active/Inactive.
- Tidak menggunakan cascade delete untuk data historis.
- Audit, workflow, revision, budget version, dan report snapshot tidak dihapus melalui aplikasi normal.

---

## 3. Enum Strategy

Enum yang stabil DAPAT menggunakan PostgreSQL enum atau `text + check constraint`. Baseline merekomendasikan `text + check constraint` agar migration perubahan enum eksplisit namun tidak terikat object enum global.

```text
role_key:
SATKER | PIMPINAN | ADMIN

active_status:
ACTIVE | INACTIVE

period_state:
OPEN | CLOSED

submission_status:
DRAFT | SUBMITTED | IN_REVIEW | REVISION_REQUESTED | RESUBMITTED | VERIFIED

dimension:
PERFORMANCE | FINANCIAL

value_type:
PERIODIC | CUMULATIVE

target_horizon:
ANNUAL | PERIOD

aggregation_method:
SUM | WEIGHTED_AVERAGE | LAST_VALUE | NONE

performance_direction:
HIGHER_IS_BETTER | LOWER_IS_BETTER | TARGET_RANGE

severity:
ON_TRACK | WARNING | CRITICAL
```

---

## 4. High-Level ERD

```mermaid
erDiagram
    INSTITUTIONS ||--o{ ORGANIZATIONS : has
    ORGANIZATIONS ||--o{ ORGANIZATIONS : parent_of
    USERS ||--o{ USER_ORGANIZATION_SCOPES : assigned
    ORGANIZATIONS ||--o{ USER_ORGANIZATION_SCOPES : scopes
    ROLES ||--o{ USERS : grants

    FISCAL_YEARS ||--o{ PERIODS : contains
    PROGRAMS ||--o{ ACTIVITIES : contains
    ORGANIZATIONS ||--o{ ACTIVITIES : owns
    ACTIVITIES ||--o{ SUBACTIVITIES : contains
    ACTIVITIES ||--o{ INDICATORS : measures

    ORGANIZATIONS ||--o{ TARGETS : owns
    INDICATORS ||--o{ TARGETS : targets
    PERIODS ||--o{ TARGETS : schedules

    ORGANIZATIONS ||--o{ BUDGETS : owns
    BUDGETS ||--o{ BUDGET_VERSIONS : versions

    ORGANIZATIONS ||--o{ MONITORING_ITEMS : owns
    INDICATORS ||--o{ MONITORING_ITEMS : monitored_by
    PERIODS ||--o{ MONITORING_ITEMS : reports_in
    MONITORING_ITEMS ||--|| SUBMISSIONS : has
    SUBMISSIONS ||--o{ REALIZATION_REVISIONS : revisions
    REALIZATION_REVISIONS ||--o{ REALIZATION_VALUES : contains
    REALIZATION_REVISIONS ||--o{ CALCULATION_SNAPSHOTS : calculates
    SUBMISSIONS ||--o{ WORKFLOW_EVENTS : transitions
    REALIZATION_REVISIONS ||--o{ EVALUATIONS : evaluated

    REPORT_SNAPSHOTS ||--o{ REPORT_SNAPSHOT_ITEMS : contains
    REALIZATION_REVISIONS ||--o{ REPORT_SNAPSHOT_ITEMS : references
    BUDGET_VERSIONS ||--o{ REPORT_SNAPSHOT_ITEMS : references
```

---

## 5. Institution Tables

### `institutions`

Tepat satu row aktif per deployment.

| Column | Type | Constraint/Meaning |
|---|---|---|
| `id` | uuid | PK |
| `application_name` | varchar(150) | not null |
| `agency_name` | varchar(200) | not null |
| `agency_short_name` | varchar(50) | nullable |
| `organization_label` | varchar(50) | not null default `Organization` |
| `address` | text | nullable |
| `email` | varchar(254) | nullable |
| `phone` | varchar(50) | nullable |
| `website` | text | nullable |
| `helpdesk_contact` | varchar(200) | nullable |
| `timezone` | varchar(100) | not null default `Asia/Jakarta` |
| `footer_text` | text | nullable |
| `report_header` | text | nullable |
| `report_footer` | text | nullable |
| `status` | text | check Active/Inactive |
| `row_version` | bigint | optimistic lock |

Constraint deployment/bootstrap memastikan tidak ada Institution aktif kedua.

### `institution_assets`

| Column | Type | Meaning |
|---|---|---|
| `id` | uuid | PK |
| `institution_id` | uuid | FK |
| `asset_type` | text | PRIMARY_LOGO, SECONDARY_LOGO, FAVICON, LOGIN_VISUAL |
| `storage_key` | text | Object storage key |
| `content_type` | varchar(100) | Validated MIME |
| `checksum` | varchar(128) | Integrity |
| `is_active` | boolean | Active asset version |
| `created_at/by` | timestamp/uuid | History |

Asset lama dapat dipertahankan agar Report Snapshot dapat merujuk branding sebelumnya.

### `institution_settings`

Untuk setting configurable yang tidak layak menjadi column tetap.

| Column | Type | Constraint |
|---|---|---|
| `institution_id` | uuid | FK |
| `setting_key` | varchar(150) | unique per Institution |
| `setting_value` | jsonb | validated by application |
| `row_version` | bigint | concurrency |

Setting security-critical tetap memiliki typed validation dan tidak boleh menerima arbitrary executable content.

---

## 6. Organization Tables

### `organization_types`

| Column | Type | Constraint |
|---|---|---|
| `id` | uuid | PK |
| `code` | varchar(100) | unique |
| `name` | varchar(150) | not null |
| `status` | text | Active/Inactive |

### `organizations`

| Column | Type | Constraint/Meaning |
|---|---|---|
| `id` | uuid | PK |
| `institution_id` | uuid | FK not null |
| `parent_id` | uuid | self FK nullable |
| `organization_type_id` | uuid | FK not null |
| `code` | varchar(100) | not null |
| `name` | varchar(250) | not null |
| `short_name` | varchar(100) | nullable |
| `responsible_officer` | varchar(200) | nullable |
| `status` | text | Active/Inactive |
| standard columns | | |

Constraints:

- Unique `(institution_id, code)`.
- `id <> parent_id`.
- Parent berada pada Institution sama, divalidasi transaction/service.
- Cycle dicegah application service; dapat ditambah deferred trigger.

Index:

- `(institution_id, parent_id)`.
- `(institution_id, status)`.
- Search index untuk `code/name` jika volume memerlukan.

Hierarchy awal menggunakan recursive CTE. Closure table ditambahkan hanya jika profiling menunjukkan kebutuhan.

---

## 7. Identity dan Access Tables

### `roles`

Seed immutable baseline:

| `key` | `name` |
|---|---|
| SATKER | Satker/OPD |
| PIMPINAN | Pimpinan |
| ADMIN | Admin |

Column: `id`, `key unique`, `name`, `is_system`.

### `permissions`

| Column | Type |
|---|---|
| `id` | uuid |
| `key` | varchar(150) unique |
| `description` | text |

### `role_permissions`

Composite unique `(role_id, permission_id)`. Diisi seed/migration; baseline tidak menyediakan UI membuat role baru.

### `users`

| Column | Type | Constraint/Meaning |
|---|---|---|
| `id` | uuid | PK |
| `role_id` | uuid | FK not null |
| `name` | varchar(200) | not null |
| `username` | varchar(100) | unique case-insensitive |
| `email` | varchar(254) | unique nullable, normalized |
| `password_hash` | text | not null |
| `status` | text | Active/Inactive |
| `last_login_at` | timestamptz | nullable |
| `password_changed_at` | timestamptz | nullable |
| standard columns | | |

Pertimbangkan `citext` atau normalized columns untuk uniqueness username/email.

### `user_organization_scopes`

| Column | Type | Constraint |
|---|---|---|
| `id` | uuid | PK |
| `user_id` | uuid | FK not null |
| `organization_id` | uuid | FK not null |
| `scope_mode` | text | SELF atau SELF_AND_DESCENDANTS |
| `created_at/by` | | audit metadata |

Unique `(user_id, organization_id, scope_mode)`.

Application service wajib menjaga invariant berikut dalam transaksi perubahan role:

- `SATKER`: tepat satu row untuk OPD aktif dengan `scope_mode = SELF`.
- `PIMPINAN` dan `ADMIN`: tepat satu row untuk root Institution deployment dengan
  `scope_mode = SELF_AND_DESCENDANTS`; row ini dibuat otomatis, bukan dipilih Admin.

### `sessions`

| Column | Type | Meaning |
|---|---|---|
| `id` | uuid | Internal ID |
| `session_token_hash` | varchar(128) | Unique; raw token tidak disimpan |
| `user_id` | uuid | FK |
| `created_at` | timestamptz | |
| `last_seen_at` | timestamptz | |
| `idle_expires_at` | timestamptz | |
| `absolute_expires_at` | timestamptz | |
| `revoked_at` | timestamptz | nullable |
| `ip_hash` | text | optional/privacy controlled |
| `user_agent` | text | optional |

Index pada token hash dan expiry.

### `password_reset_tokens`

Simpan token hash, user, expiry, used/revoked timestamp. Raw token tidak disimpan.

---

## 8. Fiscal Year dan Period Tables

### `fiscal_years`

| Column | Type | Constraint |
|---|---|---|
| `id` | uuid | PK |
| `year` | smallint | unique |
| `start_date` | date | not null |
| `end_date` | date | not null; end >= start |
| `is_active` | boolean | one active via partial unique index |
| standard columns | | |

### `periods`

| Column | Type | Constraint |
|---|---|---|
| `id` | uuid | PK |
| `fiscal_year_id` | uuid | FK not null |
| `name` | varchar(100) | not null |
| `cycle` | text | Monthly/Quarterly/Semester |
| `sequence_number` | smallint | ordering |
| `start_date` | date | not null |
| `end_date` | date | not null |
| `submission_deadline` | timestamptz | not null |
| `state` | text | Open/Closed |
| standard columns | | |

Constraints:

- Unique `(fiscal_year_id, name)`.
- Unique `(fiscal_year_id, sequence_number)`.
- Date range valid dan berada dalam Fiscal Year, enforced service/trigger.

### `period_events`

Append-only history open/close/reopen:

```text
id, period_id, action, from_state, to_state,
actor_id, reason, occurred_at, request_id
```

---

## 9. Master Planning Tables

### `programs`

```text
id, organization_id, code, name, description, status,
created_at/by, updated_at/by, row_version
```

`organization_id` adalah FK wajib ke OPD pemilik. Unique
`(organization_id, code)` pada deployment baseline.

### `activities`

```text
id, program_id, organization_id,
code, name, description, status,
created_at/by, updated_at/by, row_version
```

Unique `(program_id, organization_id, code)`.

### `subactivities`

```text
id, activity_id, code, name, description, status,
created_at/by, updated_at/by, row_version
```

Unique `(activity_id, code)`.

### `units_of_measure`

```text
id, code, name, decimal_scale, status,
created_at/by, updated_at/by, row_version
```

### `measures`

```text
id, subactivity_id, code, name, description, status,
created_at/by, updated_at/by, row_version
```

Tolok Ukur adalah parent konseptual Indikator. Unique `(subactivity_id, code)`.

### `funding_sources`

```text
id, code, name, status,
created_at/by, updated_at/by, row_version
```

### `indicators`

| Column | Type | Meaning |
|---|---|---|
| `id` | uuid | PK |
| `measure_id` | uuid | FK not null |
| `activity_id` | uuid | FK not null |
| `subactivity_id` | uuid | FK nullable |
| `unit_of_measure_id` | uuid | FK not null |
| `code` | varchar(100) | business code |
| `name` | varchar(500) | not null |
| `dimension` | text | Performance/Financial |
| `aggregation_method` | text | explicit |
| `performance_direction` | text | explicit |
| `target_range_min` | numeric(30,6) | nullable |
| `target_range_max` | numeric(30,6) | nullable |
| `status` | text | Active/Inactive |
| standard columns | | |

Constraints:

- Unique pada planning node dan code.
- Subactivity jika ada harus berada di Activity yang sama.
- TARGET_RANGE membutuhkan min/max dan min <= max.

---

## 10. Target Tables

Authorization invariant: mutation pada Target hanya dilakukan role `PIMPINAN` dan
harus lolos Organization Scope. Admin dapat membaca untuk audit tetapi tidak
memiliki jalur create/update.

### `targets`

| Column | Type | Constraint |
|---|---|---|
| `id` | uuid | PK |
| `organization_id` | uuid | FK not null |
| `indicator_id` | uuid | FK not null |
| `fiscal_year_id` | uuid | FK not null |
| `target_horizon` | text | Annual/Period |
| `period_id` | uuid | FK nullable; wajib untuk Period |
| `dimension` | text | not null |
| `value_type` | text | nullable; Periodic/Cumulative untuk Period |
| `value` | numeric(30,6) | not null |
| `status` | text | Active/Inactive |
| standard columns | | |

Unique active keys:

```text
Annual:
(organization_id, indicator_id, fiscal_year_id, dimension)
WHERE target_horizon = 'ANNUAL'

Period:
(organization_id, indicator_id, fiscal_year_id, period_id, dimension, value_type)
WHERE target_horizon = 'PERIOD'
```

Constraints:

- Annual: `period_id IS NULL` dan `value_type IS NULL`.
- Period: `period_id IS NOT NULL` dan `value_type IS NOT NULL`.
- Dimension target harus sesuai dengan Indicator/Monitoring Item configuration.

Jika versioning target diputuskan penuh, pecah menjadi `targets` dan `target_versions` sebelum implementation phase Target selesai.

---

## 11. Budget Tables

Authorization invariant: pembuatan pagu serta seluruh Budget Revision hanya
dilakukan role `PIMPINAN` dalam Organization Scope. `created_by` pada setiap versi
menjadi actor keputusan anggaran dan bukan akun Admin teknis.

### `budgets`

Logical identity pagu:

| Column | Type |
|---|---|
| `id` | uuid |
| `organization_id` | uuid |
| `fiscal_year_id` | uuid |
| `activity_id` | uuid |
| `subactivity_id` | uuid nullable |
| `active_version_id` | uuid nullable, set setelah version dibuat |
| `status` | text |
| `created_at/by` | |

Unique logical identity sesuai combination di atas.

### `budget_versions`

| Column | Type | Constraint |
|---|---|---|
| `id` | uuid | PK |
| `budget_id` | uuid | FK not null |
| `previous_version_id` | uuid | self FK nullable |
| `version_number` | integer | >= 1 |
| `amount` | numeric(24,2) | >= 0 |
| `currency` | char(3) | baseline IDR |
| `funding_source_id` | uuid | nullable |
| `effective_at` | date | not null |
| `reason` | text | not null |
| `created_at/by` | | immutable metadata |

Constraints:

- Unique `(budget_id, version_number)`.
- Previous version berasal dari budget sama.
- Update/delete ditolak oleh application/database privilege.

Pembuatan budget dan V1 dilakukan dalam satu transaction. Revision baru dan update `active_version_id` juga satu transaction.

---

## 12. Severity Configuration

Authorization invariant: konfigurasi severity dikelola role `PIMPINAN` dalam
scope kebijakannya. Admin read-only untuk audit. Perubahan tidak mengubah snapshot
perhitungan atau laporan yang sudah terbentuk.

### `severity_configurations`

| Column | Type | Meaning |
|---|---|---|
| `id` | uuid | PK |
| `institution_id` | uuid | FK |
| `dimension` | text nullable | dimension override |
| `indicator_id` | uuid nullable | most specific override |
| `warning_min` | numeric(12,6) | default -10 |
| `on_track_min` | numeric(12,6) | default 0 |
| `effective_from` | date | not null |
| `effective_to` | date nullable | history |
| standard columns | | |

Constraint hanya satu config aktif untuk specificity/effective range yang sama.

---

## 13. Monitoring dan Workflow Tables

### `monitoring_items`

| Column | Type | Constraint |
|---|---|---|
| `id` | uuid | PK |
| `organization_id` | uuid | FK not null |
| `program_id` | uuid | FK not null |
| `activity_id` | uuid | FK not null |
| `subactivity_id` | uuid | FK nullable |
| `indicator_id` | uuid | FK not null |
| `fiscal_year_id` | uuid | FK not null |
| `period_id` | uuid | FK not null |
| `is_required` | boolean | denominator completeness |
| `status` | text | Active/Inactive |
| `pic_name` | varchar(200) | nullable baseline |
| standard columns | | |

Unique active identity:

```text
(organization_id, indicator_id, fiscal_year_id, period_id)
```

Planning relations harus konsisten; Indicator harus berada pada Activity/Subactivity yang sama.

### `submissions`

Satu logical workflow per Monitoring Item.

| Column | Type | Meaning |
|---|---|---|
| `id` | uuid | PK |
| `monitoring_item_id` | uuid | unique FK |
| `current_revision_id` | uuid | current editable/review revision |
| `latest_verified_revision_id` | uuid | latest official revision nullable |
| `status` | text | six-state workflow |
| `submitted_by/at` | uuid/timestamptz | latest submit metadata |
| `verified_by/at` | uuid/timestamptz | latest verify metadata |
| `row_version` | bigint | concurrency |
| `created_at`, `updated_at` | | |

Status update hanya melalui workflow service.

### `realization_revisions`

| Column | Type | Meaning |
|---|---|---|
| `id` | uuid | PK |
| `submission_id` | uuid | FK not null |
| `revision_number` | integer | sequence |
| `based_on_revision_id` | uuid | self FK nullable |
| `revision_state` | text | WORKING, VERIFIED, SUPERSEDED |
| `notes` | text | nullable |
| `cause` | text | nullable |
| `follow_up_plan` | text | nullable |
| `created_at/by` | | |
| `verified_at/by` | | nullable |
| `row_version` | bigint | only while WORKING |

Unique `(submission_id, revision_number)`.

Verified revision immutable. `SUPERSEDED` tidak berarti dihapus; Report Snapshot tetap dapat menunjuknya.

### `realization_values`

| Column | Type | Constraint |
|---|---|---|
| `id` | uuid | PK |
| `realization_revision_id` | uuid | FK |
| `dimension` | text | not null |
| `value_type` | text | not null |
| `actual_value` | numeric(30,6) | not null |

Unique `(realization_revision_id, dimension, value_type)`.

### `calculation_snapshots`

Menyimpan hasil resmi pada revision untuk traceability.

```text
id
realization_revision_id
target_id
severity_configuration_id
dimension
value_type
target_value
actual_value
deviation_value
deviation_percentage nullable
performance_gap nullable
severity
calculated_at
calculation_version
```

Unique `(realization_revision_id, dimension, value_type)`.

### `evaluations`

```text
id
submission_id
realization_revision_id
evaluation_type
note
created_by
created_at
```

Evaluation append-oriented. Koreksi catatan membuat record baru atau history yang auditable.

### `workflow_events`

Append-only:

```text
id
submission_id
realization_revision_id
action
from_status nullable
to_status
actor_id
organization_id
reason nullable
occurred_at
request_id
idempotency_key nullable
```

Index `(submission_id, occurred_at)` dan `(organization_id, occurred_at)`.

---

## 14. Report Tables

### `report_snapshots`

| Column | Type | Meaning |
|---|---|---|
| `id` | uuid | PK |
| `report_type` | text | enum contract |
| `format` | text | PDF/EXCEL |
| `is_official` | boolean | official flag |
| `filter_snapshot` | jsonb | validated immutable filters |
| `institution_snapshot` | jsonb | identity used in report |
| `template_version` | varchar(100) | traceability |
| `status` | text | queued/processing/completed/failed |
| `requested_by/at` | uuid/timestamptz | |
| `completed_at` | timestamptz | nullable |
| `failure_code/message` | text | sanitized |

Official snapshot hanya dibuat dari Submission Verified.

### `report_snapshot_items`

```text
id
report_snapshot_id
monitoring_item_id
submission_id
realization_revision_id
budget_version_id nullable
data_snapshot jsonb
```

Foreign key mempertahankan traceability; `data_snapshot` menjaga presentation dataset immutable.

### `report_files`

```text
id
report_snapshot_id
storage_key
content_type
file_size
checksum
created_at
```

---

## 15. Import Tables

### `import_jobs`

```text
id
resource_type
file_name
storage_key
file_checksum
status
preview_version
total_rows
valid_rows
error_rows
duplicate_rows
created_by/at
confirmed_by/at nullable
completed_at nullable
failure_code/message nullable
```

### `import_rows`

```text
id
import_job_id
row_number
raw_values jsonb
normalized_values jsonb
is_valid
errors jsonb
imported_entity_type/id nullable
```

Unique `(import_job_id, row_number)`.

---

## 16. Audit Table

### `audit_events`

Append-only:

| Column | Type |
|---|---|
| `id` | uuid |
| `occurred_at` | timestamptz |
| `actor_type` | text USER/SYSTEM |
| `actor_id` | uuid nullable |
| `action` | varchar(150) |
| `entity_type` | varchar(150) |
| `entity_id` | uuid |
| `institution_id` | uuid |
| `organization_id` | uuid nullable |
| `previous_value` | jsonb nullable |
| `new_value` | jsonb nullable |
| `reason` | text nullable |
| `request_id` | uuid |
| `ip_metadata` | jsonb nullable, privacy controlled |

Security:

- Application tidak memiliki update/delete use case.
- Production DB role SEBAIKNYA tidak diberi UPDATE/DELETE pada table ini.
- Optional trigger menolak update/delete bahkan jika query lolos.
- Sensitive field disensor sebelum insert.

Index:

- `(occurred_at desc)`.
- `(actor_id, occurred_at desc)`.
- `(organization_id, occurred_at desc)`.
- `(action, occurred_at desc)`.
- `(entity_type, entity_id, occurred_at desc)`.

Partitioning berdasarkan waktu dipertimbangkan setelah volume terukur.

---

## 17. Idempotency Table

### `idempotency_records`

```text
id
user_id
operation_key
idempotency_key
request_hash
response_status
response_body jsonb
resource_type/id nullable
created_at
expires_at
```

Unique `(user_id, operation_key, idempotency_key)`.

Payload berbeda dengan key sama ditolak.

---

## 18. Transaction Boundaries

Satu transaction untuk:

### Workflow Transition

```text
Lock/compare submission row
→ validate current status/version
→ update submission
→ update/finalize realization revision
→ insert workflow event
→ insert audit event
→ commit
```

### Budget Revision

```text
Lock budget
→ insert budget version
→ update active_version_id
→ insert audit event
→ commit
```

### Re-open Verified

```text
Validate Period Open
→ lock submission
→ preserve Verified revision
→ create new working revision and copy values
→ set current_revision_id
→ status Revision Requested
→ workflow event
→ audit event
→ commit
```

### Official Report Snapshot

Snapshot selection dan item references dibuat dalam consistent read transaction. File rendering dapat berlangsung asynchronous setelah snapshot commit.

---

## 19. Constraint Summary

Minimum database constraint:

- Satu active Fiscal Year.
- Tiga system role keys.
- Unique username/email normalized.
- Organization code unique per Institution.
- No self-parent.
- Period date/end valid.
- Unique planning codes dalam scope.
- Unique Target identity.
- Unique Budget version number.
- Unique Monitoring Item identity.
- Unique Submission per Monitoring Item.
- Unique Revision number per Submission.
- Unique Realization Value dimension/value type per revision.
- Check Submission Status enum.
- Check Period State enum.
- Non-negative budget.
- Target range min <= max.

Invariant lintas banyak table diterapkan di application service dan integration test; trigger hanya untuk invariant kritis yang tidak aman jika hanya di aplikasi.

---

## 20. Index Strategy

Index awal:

```text
organizations(institution_id, parent_id)
user_organization_scopes(user_id, organization_id)
periods(fiscal_year_id, state)
activities(organization_id, program_id)
targets(organization_id, fiscal_year_id, period_id, indicator_id)
budgets(organization_id, fiscal_year_id, activity_id)
monitoring_items(organization_id, fiscal_year_id, period_id)
submissions(status, updated_at)
workflow_events(submission_id, occurred_at)
report_snapshots(status, requested_at)
audit_events(occurred_at)
```

Tambahkan partial index untuk queue:

```text
submissions(status) WHERE status IN ('SUBMITTED', 'RESUBMITTED')
```

Index harus dibuktikan dengan query plan dan volume; hindari index berlebihan pada table write-heavy.

---

## 21. Read Model dan Dashboard

Fase awal menggunakan query langsung dengan index. Jika profiling menunjukkan kebutuhan, tambahkan:

- Materialized view.
- Summary table per Period/Organization.
- Refresh job setelah workflow transition.

Read model tidak menjadi sumber data resmi. Data resmi tetap berasal dari revision, target, budget version, dan workflow state.

---

## 22. Migration Rules

- Migration bersifat forward-only untuk environment shared/production.
- Nama migration memuat sequence/timestamp dan deskripsi.
- Satu migration mempunyai perubahan terfokus.
- Data migration dipisahkan dari schema migration jika kompleks.
- Migration tidak menghapus column/table historis tanpa retention/migration plan.
- Enum/check change diselaraskan dengan OpenAPI.
- Index besar dibuat dengan strategi yang tidak mengunci production berlebihan.
- Setiap migration diuji dari database kosong dan dari versi sebelumnya.

Suggested path:

```text
apps/backend/migrations/
```

---

## 23. Seed Data

Minimum seed local/test:

- Satu Institution.
- Tiga role dan permission mapping.
- Admin demo.
- Beberapa Organization hierarchy.
- User Satker dan Pimpinan demo.
- Fiscal Year dan Period Open.
- Program/Activity/Subactivity.
- Indicator untuk dua dimension.
- Target periodic/cumulative.
- Budget V1.
- Monitoring Item dan Draft sample.
- Severity default.

Credential demo tidak boleh digunakan production.

---

## 24. Backup dan Restore

- PostgreSQL backup otomatis.
- Object storage backup diselaraskan untuk report/import assets.
- Backup dienkripsi dan memiliki retention.
- Restore diuji berkala.
- Report file mempunyai checksum.
- Restore harus mempertahankan UUID, history, audit, dan object references.

---

## 25. Open Database Decisions

Keputusan sebelum migration terkait dibuat:

- Library migration Go.
- SQL-first/query generator atau ORM.
- UUID generation location.
- `citext` versus normalized username/email columns.
- Target versioning penuh sebelum pelaporan berjalan.
- Closure table untuk Organization hierarchy jika diperlukan.
- Audit partitioning threshold.
- Database-backed job queue versus Redis.

Keputusan dicatat melalui ADR dan tidak boleh mengubah invariant domain tanpa pembaruan dokumentasi.
