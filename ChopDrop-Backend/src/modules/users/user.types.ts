export const userRoles = ["CUSTOMER", "VENDOR", "ADMIN", "SUPER_ADMIN"] as const;
export type UserRole = (typeof userRoles)[number];

export const accountStatuses = ["ACTIVE", "SUSPENDED", "DEACTIVATED"] as const;
export type AccountStatus = (typeof accountStatuses)[number];

export const vendorStatuses = ["PENDING", "APPROVED", "REJECTED", "SUSPENDED"] as const;
export type VendorStatus = (typeof vendorStatuses)[number];
