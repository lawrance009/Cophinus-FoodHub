import { Router } from "express";

import { authenticateRequest } from "../../shared/middleware/authenticate";
import { validateRequest } from "../../shared/validation/validate";
import {
  logoutController,
  meController,
  refreshSessionController,
  registerCustomerController,
  requestLoginOtpController,
  requestOtpController,
  verifyCustomerRegistrationController,
  verifyLoginOtpController,
  verifyOtpController
} from "./auth.controller";
import {
  loginOtpRequestBodySchema,
  loginOtpVerifyBodySchema,
  registerBodySchema,
  registerVerifyBodySchema,
  requestOtpBodySchema,
  verifyOtpBodySchema
} from "./auth.schemas";

export const authRouter = Router();

authRouter.post("/register", validateRequest({ body: registerBodySchema }), registerCustomerController);
authRouter.post("/register/verify", validateRequest({ body: registerVerifyBodySchema }), verifyCustomerRegistrationController);
authRouter.post("/login/otp/request", validateRequest({ body: loginOtpRequestBodySchema }), requestLoginOtpController);
authRouter.post("/login/otp/verify", validateRequest({ body: loginOtpVerifyBodySchema }), verifyLoginOtpController);
authRouter.post("/request-otp", validateRequest({ body: requestOtpBodySchema }), requestOtpController);
authRouter.post("/verify-otp", validateRequest({ body: verifyOtpBodySchema }), verifyOtpController);
authRouter.post("/refresh", refreshSessionController);
authRouter.get("/me", authenticateRequest, meController);
authRouter.post("/logout", logoutController);
