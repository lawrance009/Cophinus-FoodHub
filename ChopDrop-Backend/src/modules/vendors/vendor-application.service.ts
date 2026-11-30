import { AppError } from "../../shared/errors/app-error";
import {
  requestOtpForPurpose,
  verifyOtpForPurpose,
} from "../auth/auth.service";
import { getDatabasePool } from "../../shared/database/postgres";
import type { VendorApplicationBody } from "./vendor-application.schemas";

export async function submitVendorApplication(
  input: VendorApplicationBody,
): Promise<Awaited<ReturnType<typeof requestOtpForPurpose>>> {
  await getDatabasePool().query(
    `
      insert into vendor_applications (
        email,
        business_name,
        contact_name,
        phone,
        city,
        area,
        application_note
      )
      values ($1, $2, $3, $4, $5, $6, $7)
      on conflict (email) do nothing
    `,
    [
      input.email,
      input.businessName,
      input.contactName,
      input.phone,
      input.city,
      input.area,
      input.note,
    ],
  );

  return requestOtpForPurpose(input.email, "VENDOR_APPLICATION");
}

export async function verifyVendorApplicationEmail(
  email: string,
  otp: string,
): Promise<void> {
  await verifyOtpForPurpose(
    email,
    "VENDOR_APPLICATION",
    otp,
    async (client) => {
      const result = await client.query(
        `
        update vendor_applications
        set email_verified_at = now()
        where email = $1
          and status = 'PENDING'
      `,
        [email],
      );

      if (result.rowCount !== 1) {
        throw new AppError(
          404,
          "VENDOR_APPLICATION_NOT_FOUND",
          "Pending vendor application was not found.",
        );
      }
    },
  );
}
