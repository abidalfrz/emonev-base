export const roles = ["SATKER", "PIMPINAN", "ADMIN"] as const;

export type Role = (typeof roles)[number];

export interface PreviewUser {
  id: string;
  name: string;
  initials: string;
  role: Role;
  organization: string;
  scopeLabel: string;
}

export const previewUsers: Record<Role, PreviewUser> = {
  SATKER: {
    id: "usr-satker-001",
    name: "Dewi Anggraini",
    initials: "DA",
    role: "SATKER",
    organization: "Dinas Kesehatan",
    scopeLabel: "Dinas Kesehatan",
  },
  PIMPINAN: {
    id: "usr-pimpinan-001",
    name: "Arif Pratama",
    initials: "AP",
    role: "PIMPINAN",
    organization: "Pemerintah Kota Nusantara",
    scopeLabel: "Seluruh OPD",
  },
  ADMIN: {
    id: "usr-admin-001",
    name: "Rina Wulandari",
    initials: "RW",
    role: "ADMIN",
    organization: "Bappeda",
    scopeLabel: "Administrasi Instansi",
  },
};

export const roleLabels: Record<Role, string> = { SATKER: "Satker", PIMPINAN: "Pimpinan", ADMIN: "Admin" };

export function homeForRole(role: Role) {
  if (role === "SATKER") return "/satker";
  if (role === "PIMPINAN") return "/pimpinan";
  return "/admin";
}
