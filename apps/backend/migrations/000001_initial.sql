-- +goose Up
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE user_role AS ENUM ('SATKER', 'PIMPINAN', 'ADMIN');
CREATE TYPE submission_status AS ENUM ('DRAFT','SUBMITTED','IN_REVIEW','REVISION_REQUESTED','RESUBMITTED','VERIFIED');

CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid REFERENCES organizations(id),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','INACTIVE')),
  row_version bigint NOT NULL DEFAULT 1
);

CREATE TABLE fiscal_years (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  year smallint NOT NULL UNIQUE,
  start_date date NOT NULL,
  end_date date NOT NULL CHECK (end_date >= start_date),
  is_active boolean NOT NULL DEFAULT false
);

CREATE TABLE periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fiscal_year_id uuid NOT NULL REFERENCES fiscal_years(id),
  code text NOT NULL,
  name text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  submission_deadline timestamptz NOT NULL,
  state text NOT NULL CHECK (state IN ('OPEN','CLOSED')),
  UNIQUE (fiscal_year_id, code)
);

CREATE TABLE programs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES organizations(id),
  code text NOT NULL, name text NOT NULL, status text NOT NULL DEFAULT 'ACTIVE', row_version bigint NOT NULL DEFAULT 1,
  UNIQUE (organization_id, code)
);
CREATE TABLE activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), program_id uuid NOT NULL REFERENCES programs(id), organization_id uuid NOT NULL REFERENCES organizations(id),
  code text NOT NULL, name text NOT NULL, status text NOT NULL DEFAULT 'ACTIVE', row_version bigint NOT NULL DEFAULT 1,
  UNIQUE (program_id, code)
);
CREATE TABLE subactivities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), activity_id uuid NOT NULL REFERENCES activities(id),
  code text NOT NULL, name text NOT NULL, status text NOT NULL DEFAULT 'ACTIVE', row_version bigint NOT NULL DEFAULT 1,
  UNIQUE (activity_id, code)
);
CREATE TABLE performance_measures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), subactivity_id uuid NOT NULL REFERENCES subactivities(id),
  code text NOT NULL, name text NOT NULL, description text, status text NOT NULL DEFAULT 'ACTIVE', row_version bigint NOT NULL DEFAULT 1,
  UNIQUE (subactivity_id, code)
);
CREATE TABLE indicators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), performance_measure_id uuid REFERENCES performance_measures(id), activity_id uuid NOT NULL REFERENCES activities(id), subactivity_id uuid REFERENCES subactivities(id),
  code text NOT NULL, name text NOT NULL, unit_code text NOT NULL, dimension text NOT NULL CHECK (dimension IN ('PERFORMANCE','FINANCIAL')),
  aggregation_method text NOT NULL, performance_direction text NOT NULL, target_range_min numeric(30,6), target_range_max numeric(30,6), status text NOT NULL DEFAULT 'ACTIVE', row_version bigint NOT NULL DEFAULT 1
);

CREATE TABLE budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES organizations(id), fiscal_year_id uuid NOT NULL REFERENCES fiscal_years(id),
  subactivity_id uuid NOT NULL REFERENCES subactivities(id), active_version_id uuid, status text NOT NULL DEFAULT 'ACTIVE', created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, fiscal_year_id, subactivity_id)
);
CREATE TABLE budget_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), budget_id uuid NOT NULL REFERENCES budgets(id), previous_version_id uuid REFERENCES budget_versions(id),
  version_number integer NOT NULL CHECK (version_number >= 1), amount numeric(24,2) NOT NULL CHECK (amount >= 0), currency char(3) NOT NULL DEFAULT 'IDR',
  funding_source_id uuid, effective_at date NOT NULL, reason text NOT NULL, source text NOT NULL, import_job_id uuid, created_by uuid, created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (budget_id, version_number)
);
ALTER TABLE budgets ADD CONSTRAINT budgets_active_version_fk FOREIGN KEY (active_version_id) REFERENCES budget_versions(id);

CREATE TABLE monitoring_checklists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE, title text NOT NULL, organization_id uuid NOT NULL REFERENCES organizations(id),
  fiscal_year_id uuid NOT NULL REFERENCES fiscal_years(id), period_id uuid NOT NULL REFERENCES periods(id), due_at timestamptz NOT NULL,
  status text NOT NULL CHECK (status IN ('DRAFT','PUBLISHED','INACTIVE')), row_version bigint NOT NULL DEFAULT 1
);
CREATE TABLE checklist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), checklist_id uuid NOT NULL REFERENCES monitoring_checklists(id), activity_id uuid NOT NULL REFERENCES activities(id), subactivity_id uuid REFERENCES subactivities(id), indicator_id uuid REFERENCES indicators(id),
  is_required boolean NOT NULL DEFAULT true, require_performance boolean NOT NULL DEFAULT true, require_financial boolean NOT NULL DEFAULT true,
  require_hps boolean NOT NULL DEFAULT false, require_offers boolean NOT NULL DEFAULT false, require_evidence boolean NOT NULL DEFAULT false
);
CREATE TABLE monitoring_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), checklist_item_id uuid REFERENCES checklist_items(id), organization_id uuid NOT NULL REFERENCES organizations(id),
  program_id uuid NOT NULL REFERENCES programs(id), activity_id uuid NOT NULL REFERENCES activities(id), subactivity_id uuid NOT NULL REFERENCES subactivities(id), indicator_id uuid NOT NULL REFERENCES indicators(id),
  fiscal_year_id uuid NOT NULL REFERENCES fiscal_years(id), period_id uuid NOT NULL REFERENCES periods(id), budget_version_id uuid NOT NULL REFERENCES budget_versions(id), is_required boolean NOT NULL DEFAULT true, status text NOT NULL DEFAULT 'ACTIVE',
  UNIQUE (organization_id, indicator_id, fiscal_year_id, period_id)
);
CREATE TABLE submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), monitoring_item_id uuid NOT NULL UNIQUE REFERENCES monitoring_items(id), status submission_status NOT NULL DEFAULT 'DRAFT', row_version bigint NOT NULL DEFAULT 1, updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE realization_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), submission_id uuid NOT NULL REFERENCES submissions(id), revision_number integer NOT NULL, budget_version_id uuid NOT NULL REFERENCES budget_versions(id),
  revision_state text NOT NULL, notes text, cause text, follow_up_plan text, source text NOT NULL, import_job_id uuid, row_version bigint NOT NULL DEFAULT 1,
  UNIQUE (submission_id, revision_number)
);
CREATE TABLE realization_values (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), realization_revision_id uuid NOT NULL REFERENCES realization_revisions(id), dimension text NOT NULL, value_type text NOT NULL, actual_value numeric(30,6) NOT NULL,
  UNIQUE (realization_revision_id, dimension, value_type)
);
CREATE TABLE procurement_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), monitoring_item_id uuid NOT NULL REFERENCES monitoring_items(id), code text NOT NULL, name text NOT NULL, hps numeric(24,2) NOT NULL CHECK (hps >= 0), row_version bigint NOT NULL DEFAULT 1,
  UNIQUE (monitoring_item_id, code)
);
CREATE TABLE offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), package_id uuid NOT NULL REFERENCES procurement_packages(id), code text NOT NULL, vendor text NOT NULL, amount numeric(24,2) NOT NULL CHECK (amount >= 0), is_selected boolean NOT NULL DEFAULT false,
  UNIQUE (package_id, code)
);
CREATE UNIQUE INDEX one_selected_offer_per_package ON offers(package_id) WHERE is_selected;
CREATE TABLE evidence_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), realization_revision_id uuid REFERENCES realization_revisions(id), package_id uuid REFERENCES procurement_packages(id), file_name text NOT NULL, storage_key text, content_type text, file_size bigint, status text NOT NULL DEFAULT 'PENDING_UPLOAD', created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE import_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), file_name text NOT NULL, storage_key text, file_checksum text NOT NULL, status text NOT NULL, preview_version text NOT NULL, created_by uuid, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE import_job_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), import_job_id uuid NOT NULL REFERENCES import_jobs(id), name text NOT NULL, owner_role user_role NOT NULL, status text NOT NULL, total_rows integer NOT NULL DEFAULT 0, valid_rows integer NOT NULL DEFAULT 0, warning_rows integer NOT NULL DEFAULT 0, error_rows integer NOT NULL DEFAULT 0,
  UNIQUE (import_job_id, name)
);
CREATE TABLE import_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), import_job_section_id uuid NOT NULL REFERENCES import_job_sections(id), row_number integer NOT NULL, raw_values jsonb NOT NULL, normalized_values jsonb, is_valid boolean NOT NULL, errors jsonb NOT NULL DEFAULT '[]', imported_entity_type text, imported_entity_id uuid,
  UNIQUE (import_job_section_id, row_number)
);
CREATE TABLE import_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), import_job_section_id uuid NOT NULL REFERENCES import_job_sections(id), role user_role NOT NULL, actor_id uuid, decision text NOT NULL, reason text, decided_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE budget_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_budget_id uuid NOT NULL REFERENCES budgets(id), destination_budget_id uuid NOT NULL REFERENCES budgets(id), amount numeric(24,2) NOT NULL CHECK (amount > 0), reason text NOT NULL, preview_snapshot jsonb NOT NULL, created_by uuid, created_at timestamptz NOT NULL DEFAULT now(), CHECK (source_budget_id <> destination_budget_id)
);
CREATE TABLE budget_transfer_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), transfer_id uuid NOT NULL REFERENCES budget_transfers(id), budget_id uuid NOT NULL REFERENCES budgets(id), before_amount numeric(24,2) NOT NULL, delta_amount numeric(24,2) NOT NULL, after_amount numeric(24,2) NOT NULL, budget_version_id uuid NOT NULL REFERENCES budget_versions(id)
);

CREATE TABLE audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), occurred_at timestamptz NOT NULL DEFAULT now(), actor_type text NOT NULL, actor_id uuid, action text NOT NULL, entity_type text NOT NULL, entity_id uuid NOT NULL, organization_id uuid, previous_value jsonb, new_value jsonb, reason text, request_id uuid NOT NULL
);
REVOKE UPDATE, DELETE ON audit_events FROM PUBLIC;

-- +goose Down
DROP TABLE IF EXISTS audit_events, budget_transfer_lines, budget_transfers, import_approvals, import_rows, import_job_sections, import_jobs, evidence_files, offers, procurement_packages, realization_values, realization_revisions, submissions, monitoring_items, checklist_items, monitoring_checklists, budget_versions, budgets, indicators, performance_measures, subactivities, activities, programs, periods, fiscal_years, organizations CASCADE;
DROP TYPE IF EXISTS submission_status;
DROP TYPE IF EXISTS user_role;
