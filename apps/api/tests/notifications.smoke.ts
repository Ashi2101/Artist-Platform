import app from "../src/app";
import { prisma } from "../src/config/prisma";
import { createNotification } from "../src/services/notification.service";

const TEST_PORT = 4330;
const BASE = `http://127.0.0.1:${TEST_PORT}`;

async function req(method: string, path: string, body?: unknown, token?: string) {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function main() {
  const server = app.listen(TEST_PORT);
  await new Promise<void>((resolve) => server.once("listening", resolve));

  const checks: Array<[string, boolean]> = [];
  const stamp = Date.now();
  const userEmail = `nt_user_${stamp}@test.local`;
  const otherEmail = `nt_other_${stamp}@test.local`;
  let userId: string | undefined;
  let otherId: string | undefined;

  try {
    const userReg = await req("POST", "/api/auth/register", {
      email: userEmail,
      password: "TestPass123",
      role: "CUSTOMER",
    });
    const userToken = userReg.json?.data?.token as string;
    userId = userReg.json?.data?.user?.id as string;

    const otherReg = await req("POST", "/api/auth/register", {
      email: otherEmail,
      password: "TestPass123",
      role: "CUSTOMER",
    });
    const otherToken = otherReg.json?.data?.token as string;
    otherId = otherReg.json?.data?.user?.id as string;

    // Initial: empty
    const initial = await req("GET", "/api/notifications", undefined, userToken);
    checks.push(["initial list → 200", initial.status === 200]);
    checks.push([
      "initial list empty",
      (initial.json?.data?.items ?? []).length === 0,
    ]);
    checks.push([
      "initial unread is 0",
      initial.json?.data?.unreadCount === 0,
    ]);

    // Unread count
    const initCount = await req(
      "GET",
      "/api/notifications/unread-count",
      undefined,
      userToken,
    );
    checks.push(["unread-count → 200", initCount.status === 200]);
    checks.push(["unread count 0", initCount.json?.data?.count === 0]);

    // Create notifications directly via service
    await createNotification(userId, {
      type: "system",
      title: "Welcome to Jay Watch",
      message: "Thanks for joining!",
      link: "/dashboard",
    });
    await createNotification(userId, {
      type: "credits",
      title: "10 credits added",
      message: "Admin grant",
    });
    await createNotification(userId, {
      type: "review",
      title: "New 5-star review",
      message: "Great work!",
    });

    // List now has 3
    const list = await req("GET", "/api/notifications", undefined, userToken);
    checks.push(["list has 3", (list.json?.data?.items ?? []).length === 3]);
    checks.push(["unreadCount is 3", list.json?.data?.unreadCount === 3]);
    checks.push(["total is 3", list.json?.data?.total === 3]);

    // Unread count endpoint
    const count = await req(
      "GET",
      "/api/notifications/unread-count",
      undefined,
      userToken,
    );
    checks.push(["unread count 3", count.json?.data?.count === 3]);

    // Unread only filter
    const unreadOnly = await req(
      "GET",
      "/api/notifications?unread=true",
      undefined,
      userToken,
    );
    checks.push([
      "unreadOnly returns 3",
      (unreadOnly.json?.data?.items ?? []).length === 3,
    ]);

    // Mark one as read
    const firstId = list.json?.data?.items?.[0]?.id as string;
    const markRead = await req(
      "POST",
      `/api/notifications/${firstId}/read`,
      undefined,
      userToken,
    );
    checks.push(["mark read → 200", markRead.status === 200]);

    const afterRead = await req(
      "GET",
      "/api/notifications",
      undefined,
      userToken,
    );
    checks.push([
      "unreadCount now 2",
      afterRead.json?.data?.unreadCount === 2,
    ]);

    // Mark read again (already read)
    const markAgain = await req(
      "POST",
      `/api/notifications/${firstId}/read`,
      undefined,
      userToken,
    );
    checks.push(["mark again → 200", markAgain.status === 200]);

    // Other user cannot mark
    const forbidden = await req(
      "POST",
      `/api/notifications/${firstId}/read`,
      undefined,
      otherToken,
    );
    checks.push(["other user → 403", forbidden.status === 403]);

    // Other user's list is empty
    const otherList = await req(
      "GET",
      "/api/notifications",
      undefined,
      otherToken,
    );
    checks.push([
      "other user list empty",
      (otherList.json?.data?.items ?? []).length === 0,
    ]);

    // Mark all read
    const markAll = await req(
      "POST",
      "/api/notifications/read-all",
      undefined,
      userToken,
    );
    checks.push(["mark all → 200", markAll.status === 200]);
    checks.push(["mark all count is 2", markAll.json?.data?.count === 2]);

    const afterAll = await req(
      "GET",
      "/api/notifications/unread-count",
      undefined,
      userToken,
    );
    checks.push(["unread now 0", afterAll.json?.data?.count === 0]);

    // Invalid notification
    const notFound = await req(
      "POST",
      "/api/notifications/nonexistent/read",
      undefined,
      userToken,
    );
    checks.push(["not found → 404", notFound.status === 404]);

    // Delete
    const del = await req(
      "DELETE",
      `/api/notifications/${firstId}`,
      undefined,
      userToken,
    );
    checks.push(["delete → 200", del.status === 200]);

    const afterDel = await req("GET", "/api/notifications", undefined, userToken);
    checks.push([
      "list has 2 after delete",
      (afterDel.json?.data?.items ?? []).length === 2,
    ]);

    // Unauthenticated
    const unauth = await req("GET", "/api/notifications");
    checks.push(["unauthenticated → 401", unauth.status === 401]);

    // Pagination
    const paged = await req(
      "GET",
      "/api/notifications?skip=0&take=1",
      undefined,
      userToken,
    );
    checks.push([
      "pagination take=1 → 1 item",
      (paged.json?.data?.items ?? []).length === 1,
    ]);
    checks.push(["pagination total still 2", paged.json?.data?.total === 2]);

    // Cleanup
    await prisma.notification.deleteMany({ where: { userId } });
    if (userId) await prisma.user.deleteMany({ where: { id: userId } });
    if (otherId) await prisma.user.deleteMany({ where: { id: otherId } });
  } finally {
    const emails = [userEmail, otherEmail];
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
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
  try {
    await prisma.$disconnect();
  } catch {
    /* ignore */
  }
  process.exit(1);
});