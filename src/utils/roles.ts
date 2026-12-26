export const ROLES: { value: string; label: string }[] = [
  { value: 'SUPER_ADMIN', label: 'Owner' },
  { value: 'MANAGER', label: 'Manager Cabang' },
  { value: 'ADMIN', label: 'Admin' },
  { value: 'APPRAISER', label: 'Penaksir' },
  { value: 'CASHIER', label: 'Kasir' },
];

/** Manager hanya boleh menambah staf di bawahnya. Aturan yang sama dicek ulang di server. */
export const MANAGER_CAN_CREATE = ['ADMIN', 'APPRAISER', 'CASHIER'];

export const roleLabel = (role?: string) => ROLES.find((r) => r.value === role)?.label || role || '-';
