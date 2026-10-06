import { prisma } from "../src/config/prisma";
import {
  registerUser,
  loginUser,
  AuthError,
  AuthErrorCodes,
} from "../src/services/auth.service";
import { verifyAuthToken } from "../src/utils/jwt";

async function expectAuthError(
  expectedCode: string,
  fn: () => Promise<unknown>,
): Promise<boolean> {
  try {
    await fn();
    return false;
  } catch (err) {
    return err instanceof AuthError && err.code === expectedCode;
  }
}

async function main() {
  const checks: Array<[string, boolean]> = [];
  const stamp = Date.now();
  const goodEmail = `smoke_${stamp}@test.local`;
  const secondEmail = `smoke2_${stamp}@test.local`;

  try {
    // --- Register happy path ---
    const reg = await registerUser({
      email: goodEmail,
      password: "TestPass123",
      name: "Smoke User",
      role: "CUSTOMER",
    });

    checks.push(["register returns user id", typeof reg.user.id === "string" && reg.user.id.length > 0]);
    checks.push(["register returns token", typeof reg.token === "string" && reg.token.split(".").length === 3]);
    checks.push(["register user has NO password field", !("password" in reg.user)]);
    checks.push(["register user email is normalized", reg.user.email === goodEmail]);
    checks.push(["register user role is CUSTOMER", reg.user.role === "CUSTOMER"]);
    checks.push(["register user status is active", reg.user.status === "active"]);

    // --- Token from register is valid ---
    const decoded = verifyAuthToken(reg.token);
    checks.push(["register token decodes to correct user", decoded.userId === reg.user.id]);
    checks.push(["register token role matches", decoded.role === "CUSTOMER"]);

    // --- Duplicate email ---
    const dup = await expectAuthError(AuthErrorCodes.EMAIL_TAKEN, () =>
      registerUser({ email: goodEmail, password: "TestPass123" }),
    );
    checks.push(["duplicate email rejected", dup]);

    // --- Email normalization on duplicate check ---
    const dupCase = await expectAuthError(AuthErrorCodes.EMAIL_TAKEN, () =>
      registerUser({ email: goodEmail.toUpperCase(), password: "TestPass123" }),
    );
    checks.push(["duplicate email rejected (case-insensitive)", dupCase]);

    // --- Invalid email ---
    const badEmail = await expectAuthError(AuthErrorCodes.INVALID_INPUT, () =>
      registerUser({ email: "not-an-email", password: "TestPass123" }),
    );
    checks.push(["invalid email rejected", badEmail]);

    // --- Short password ---
    const shortPw = await expectAuthError(AuthErrorCodes.INVALID_INPUT, () =>
      registerUser({ email: secondEmail, password: "short" }),
    );
    checks.push(["short password rejected", shortPw]);

    // --- ADMIN role on register ---
    const adminRole = await expectAuthError(AuthErrorCodes.INVALID_ROLE, () =>
      registerUser({ email: secondEmail, password: "TestPass123", role: "ADMIN" as "CUSTOMER" }),
    );
    checks.push(["ADMIN role on register rejected", adminRole]);

    // --- Login happy path ---
    const login = await loginUser({ email: goodEmail, password: "TestPass123" });
    checks.push(["login returns same user id", login.user.id === reg.user.id]);
    checks.push(["login returns valid token", login.token.split(".").length === 3]);
    checks.push(["login user has NO password field", !("password" in login.user)]);

    // --- Login with wrong password ---
    const wrongPw = await expectAuthError(AuthErrorCodes.INVALID_CREDENTIALS, () =>
      loginUser({ email: goodEmail, password: "WrongPassword123" }),
    );
    checks.push(["login wrong password rejected", wrongPw]);

    // --- Login with non-existent email ---
    const noUser = await expectAuthError(AuthErrorCodes.INVALID_CREDENTIALS, () =>
      loginUser({ email: `nope_${stamp}@test.local`, password: "TestPass123" }),
    );
    checks.push(["login non-existent email rejected", noUser]);

    // --- Login with case-insensitive email ---
    const caseLogin = await loginUser({ email: goodEmail.toUpperCase(), password: "TestPass123" });
    checks.push(["login works with uppercase email", caseLogin.user.id === reg.user.id]);
  } finally {
    // Cleanup: remove any test users created
    await prisma.user.deleteMany({
      where: { email: { in: [goodEmail, secondEmail] } },
    });
    await prisma.$disconnect();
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
  try {
    await prisma.$disconnect();
  } catch {
    /* ignore */
  }
  process.exit(1);
});