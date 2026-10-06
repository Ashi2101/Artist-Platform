// Script: auth-utils.smoke.ts
// Standalone smoke test for password hashing and JWT utilities.
// Run: npx tsx tests/auth-utils.smoke.ts

import { hashPassword, verifyPassword } from "../src/utils/password";
import { signAuthToken, verifyAuthToken } from "../src/utils/jwt";

// Config - ensure env vars are available
// dotenv should be loaded by the runtime; fallback values provided below
const bcryptRounds = parseInt(process.env.BCRYPT_ROUNDS || "12", 10);
const jwtSecret = process.env.JWT_SECRET || "8a780169eca5e45e525015e42f172794e984bd4d55dcd60d8f2f8747f3f3db24";
const jwtExpiresIn = process.env.JWT_EXPIRES_IN || "7d";

async function runChecks() {
  let passed = 0;
  let failed = 0;

  function check(name: string, condition: boolean, reason?: string) {
    if (condition) {
      console.log(`${name}: PASS`);
      passed++;
    } else {
      console.log(`${name}: FAIL — ${reason || "unknown error"}`);
      failed++;
    }
  }

  // Check 1 — password hash is a bcrypt hash
  try {
    const h = await hashPassword("hello-world-123", bcryptRounds);
    check("Check 1 — password hash is a bcrypt hash", h.startsWith("$2"), "hash does not start with $2");
  } catch (e) {
    check("Check 1 — password hash is a bcrypt hash", false, (e as Error).message);
  }

  // Check 2 — correct password verifies
  try {
    const h = await hashPassword("hello-world-123", bcryptRounds);
    const ok = await verifyPassword("hello-world-123", h);
    check("Check 2 — correct password verifies", ok === true, `expected true, got ${ok}`);
  } catch (e) {
    check("Check 2 — correct password verifies", false, (e as Error).message);
  }

  // Check 3 — wrong password does not verify
  try {
    const h = await hashPassword("hello-world-123", bcryptRounds);
    const bad = await verifyPassword("wrong-password", h);
    check("Check 3 — wrong password does not verify", bad === false, `expected false, got ${bad}`);
  } catch (e) {
    check("Check 3 — wrong password does not verify", false, (e as Error).message);
  }

  // Check 4 — empty password rejects
  try {
    await hashPassword("", bcryptRounds);
    check("Check 4 — empty password rejects", false, "expected throw, none thrown");
  } catch {
    check("Check 4 — empty password rejects", true, "correctly threw");
  }

  // Check 5 — JWT sign + verify roundtrip
  try {
    const token = signAuthToken({ userId: "u_test_1", role: "CUSTOMER" });
    const isValidToken = typeof token === "string" && token.split(".").length === 3;
    check("Check 5 — JWT sign + verify roundtrip", isValidToken, `token not valid: ${token}`);

    if (isValidToken) {
      const decoded = verifyAuthToken(token, jwtSecret, jwtExpiresIn);
      check(
        "Check 5b — decoded payload matches",
        decoded.userId === "u_test_1" && decoded.role === "CUSTOMER",
        `decoded: ${JSON.stringify(decoded)}`,
      );
    }
  } catch (e) {
    check("Check 5 — JWT sign + verify roundtrip", false, (e as Error).message);
  }

  // Check 6 — tampered token rejects
  try {
    const token = signAuthToken({ userId: "u_test_1", role: "CUSTOMER" });
    let jwtThrew = false;
    try {
      verifyAuthToken(token + "x", jwtSecret, jwtExpiresIn);
    } catch {
      jwtThrew = true;
    }
    check("Check 6 — tampered token rejects", jwtThrew === true, `expected throw, threw: ${!jwtThrew}`);
  } catch (e) {
    check("Check 6 — tampered token rejects", false, (e as Error).message);
  }

  // Final result
  if (failed === 0) {
    console.log("ALL CHECKS PASSED");
    process.exit(0);
  } else {
    console.log("SOME CHECKS FAILED");
    process.exit(1);
  }
}

runChecks();