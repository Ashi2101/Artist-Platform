import fs from "node:fs";
import app from "../src/app";
import { prisma } from "../src/config/prisma";
import { UPLOAD_PATHS } from "../src/config/upload";

const TEST_PORT = 4322;
const BASE = `http://127.0.0.1:${TEST_PORT}`;

async function main() {
  const server = app.listen(TEST_PORT);
  await new Promise<void>((resolve) => server.once("listening", resolve));

  const checks: Array<[string, boolean]> = [];

  try {
    checks.push(["uploads root exists", fs.existsSync(UPLOAD_PATHS.root)]);
    checks.push([
      "profile-images dir exists",
      fs.existsSync(UPLOAD_PATHS.profileImages),
    ]);
    checks.push([
      "media/images dir exists",
      fs.existsSync(UPLOAD_PATHS.mediaImages),
    ]);
    checks.push([
      "media/documents dir exists",
      fs.existsSync(UPLOAD_PATHS.mediaDocuments),
    ]);

    const missing = await fetch(`${BASE}/uploads/nonexistent.png`);
    checks.push(["static serves 404 for missing file", missing.status === 404]);

    const traversal = await fetch(`${BASE}/uploads/..%2Fpackage.json`);
    checks.push(["path traversal is blocked", traversal.status !== 200]);

    const dirList = await fetch(`${BASE}/uploads/profile-images/`);
    checks.push(["directory listing not served as index", dirList.status !== 200]);
  } finally {
    await prisma.$disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  let allPassed = true;
  for (const [name, ok] of checks) {
    console.log(`${name}: ${ok ? "PASS" : "FAIL"}`);
    if (!ok) allPassed = false;
  }
  console.log(allPassed ? "ALL CHECKS PASSED" : "SOME CHECKS FAILED");
  process.exit(allPassed ? 0 : 1);
}

main().catch(async (err) => {
  console.error("SMOKE TEST CRASHED:", err instanceof Error ? err.message : err);
  try { await prisma.$disconnect(); } catch { /* ignore */ }
  process.exit(1);
});