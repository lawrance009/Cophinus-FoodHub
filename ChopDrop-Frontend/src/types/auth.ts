export type UserRole = "CUSTOMER" | "VENDOR" | "ADMIN" | "SUPER_ADMIN";
export type AccountStatus = "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
export type VendorStatus = "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";

export type AuthenticatedUser = {
  id: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  emailVerifiedAt: string | null;
  customerProfileId: string | null;
  vendorProfileId: string | null;
  vendorStatus: VendorStatus | null;
  restaurantId: string | null;
};

export type OtpPurpose = "LOGIN" | "REGISTRATION_VERIFY";

export type RequestOtpResult = {
  email: string;
  purpose: OtpPurpose;
  expiresAt: string;
  resendAvailableAt: string;
  delivery: {
    channel: "EMAIL";
    mode: "console" | "smtp";
    sent: boolean;
  };
  developmentOtp?: string;
};

export type RegisterCustomerInput = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
};

export type AuthSessionResult = {
  accessToken: string;
  tokenType: "Bearer";
  accessTokenExpiresAt: string;
  refreshTokenExpiresAt: string;
  user: AuthenticatedUser;
  profileComplete: boolean;
};

export type MeResult = {
  user: AuthenticatedUser;
  profileComplete: boolean;
};
