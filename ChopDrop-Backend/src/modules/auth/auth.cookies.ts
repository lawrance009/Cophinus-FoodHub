import type { CookieOptions, Response } from "express";

import { config } from "../../shared/config/env";

const refreshCookiePath = `/api/${config.apiVersion}/auth`;

export function setRefreshCookie(response: Response, refreshToken: string, expiresAt: string): void {
  response.cookie(config.authRefreshCookieName, refreshToken, {
    ...refreshCookieOptions(),
    expires: new Date(expiresAt)
  });
}

export function clearRefreshCookie(response: Response): void {
  response.clearCookie(config.authRefreshCookieName, refreshCookieOptions());
}

export function readRefreshCookie(cookieHeader: string | undefined): string | null {
  return readCookie(cookieHeader, config.authRefreshCookieName);
}

function refreshCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: "strict",
    path: refreshCookiePath
  };
}

function readCookie(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) {
    return null;
  }

  const cookies = cookieHeader.split(";");

  for (const cookie of cookies) {
    const [rawName, ...rawValueParts] = cookie.trim().split("=");

    if (rawName === name) {
      return decodeURIComponent(rawValueParts.join("="));
    }
  }

  return null;
}
