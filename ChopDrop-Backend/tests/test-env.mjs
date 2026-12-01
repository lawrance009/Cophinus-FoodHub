import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.NODE_ENV = "test";
process.env.EMAIL_DELIVERY_MODE = "console";

// Dish photo tests write to a throwaway folder, never the developer's uploads.
process.env.STORAGE_DRIVER = "local";
process.env.UPLOADS_DIR = mkdtempSync(join(tmpdir(), "cophinus-uploads-"));
process.env.UPLOADS_PUBLIC_BASE_URL = "http://localhost:4000/uploads";
