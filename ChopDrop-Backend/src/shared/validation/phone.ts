export function normalizePhoneNumber(phone: string): string {
  return phone.trim().replace(/[\s().-]/g, "");
}

export function isReasonablePhoneNumber(phone: string): boolean {
  return /^\+?\d{7,15}$/.test(normalizePhoneNumber(phone));
}
