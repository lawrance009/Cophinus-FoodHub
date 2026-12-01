/**
 * Turns an uploaded photo into a safe, small WebP.
 *
 * The file type is decided by decoding the bytes, never by the file name or the
 * Content-Type header. Re-encoding drops everything except the pixels, so
 * camera metadata (including GPS location) and anything hidden in the file
 * never reach customers.
 */
import sharp from "sharp";

import { AppError } from "../errors/app-error";

const allowedFormats = new Set(["jpeg", "png", "webp"]);

/** Refuse "decompression bombs": tiny files that expand to huge images. */
const maxInputPixels = 40_000_000;
const minSide = 200;
const maxSide = 1200;

export type ProcessedImage = { body: Buffer; contentType: "image/webp"; width: number; height: number };

export async function toDishPhoto(input: Buffer): Promise<ProcessedImage> {
  let format: string | undefined;
  let width: number | undefined;
  let height: number | undefined;
  try {
    ({ format, width, height } = await sharp(input, { limitInputPixels: maxInputPixels }).metadata());
  } catch {
    throw unsupported();
  }

  if (!format || !allowedFormats.has(format)) {
    throw unsupported();
  }
  if (!width || !height || width < minSide || height < minSide) {
    throw new AppError(
      422,
      "IMAGE_TOO_SMALL",
      `The photo is too small. Use one at least ${minSide} × ${minSide} pixels.`,
    );
  }

  try {
    const { data, info } = await sharp(input, { limitInputPixels: maxInputPixels, animated: false })
      .rotate() // respect the phone's orientation flag before it is dropped
      .resize({ width: maxSide, height: maxSide, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true });
    return { body: data, contentType: "image/webp", width: info.width, height: info.height };
  } catch {
    throw unsupported();
  }
}

function unsupported(): AppError {
  return new AppError(415, "UNSUPPORTED_IMAGE", "That file is not a JPEG, PNG or WebP photo.");
}
