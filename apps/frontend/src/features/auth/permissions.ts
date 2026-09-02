import type { Role } from "./domain";

export type Permission =
  | "dashboard.satker.read"
  | "dashboard.pimpinan.read"
  | "monitoring_item.read"
  | "realization.save_draft"
  | "submission.submit"
  | "submission.resubmit"
  | "submission.start_review"
  | "submission.request_revision"
  | "submission.verify"
  | "submission.reopen"
  | "master_data.manage"
  | "admin.workspace.read"
  | "institution.update_profile"
  | "organization.manage"
  | "user.manage"
  | "planning.manage"
  | "budget.manage"
  | "threshold.manage"
  | "import.manage"
  | "audit.read"
  | "report.preview"
  | "report.official.generate"
  | "report.read";

const permissions: Record<Role, readonly Permission[]> = {
  SATKER: ["dashboard.satker.read", "monitoring_item.read", "realization.save_draft", "submission.submit", "submission.resubmit", "report.preview", "report.read"],
  PIMPINAN: ["dashboard.pimpinan.read", "monitoring_item.read", "submission.start_review", "submission.request_revision", "submission.verify", "submission.reopen", "planning.manage", "budget.manage", "threshold.manage", "report.preview", "report.official.generate", "report.read"],
  ADMIN: ["admin.workspace.read", "master_data.manage", "institution.update_profile", "organization.manage", "user.manage", "import.manage", "audit.read", "report.preview", "report.official.generate", "report.read"],
};

export function hasPermission(role: Role, permission: Permission) { return permissions[role].includes(permission); }
export function canOpenSatkerMonitoring(role: Role) { return hasPermission(role, "dashboard.satker.read"); }
export function canOpenPimpinanWorkspace(role: Role) { return hasPermission(role, "dashboard.pimpinan.read"); }
export function canOpenAdminWorkspace(role: Role) { return hasPermission(role, "admin.workspace.read"); }
export function canOpenReports(role: Role) { return hasPermission(role, "report.read"); }
