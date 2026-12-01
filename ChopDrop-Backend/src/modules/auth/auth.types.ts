import type {
  AccountStatus,
  UserRole,
  VendorStatus,
} from "../users/user.types";

export const otpPurposes = [
  "LOGIN",
  "REGISTRATION_VERIFY",
  "VENDOR_APPLICATION",
  /** Staff (vendor, admin, super admin) sign-in. Stored as ADMIN_LOGIN in the database enum. */
  "ADMIN_LOGIN",
] as const;
export type OtpPurpose = (typeof otpPurposes)[number];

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

export type AccessTokenPayload = {
  sub: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  iat: number;
  exp: number;
  iss: "chopdrop-api";
  aud: "chopdrop-web";
};

export type AuthSessionResult = {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: AuthenticatedUser;
};
