import { prisma } from "../src/config/prisma";
import { hashPassword } from "../src/utils/password";

const ADMIN_EMAIL = "admin@jaywatch.local";
const ADMIN_PASSWORD = "AdminPass123";
const ADMIN_NAME = "Jay Watch Admin";

async function main() {
  console.log("Seeding admin user...");

  const email = ADMIN_EMAIL.trim().toLowerCase();
  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true, role: true },
  });

  if (existing) {
    if (existing.role !== "ADMIN") {
      await prisma.user.update({
        where: { id: existing.id },
        data: { role: "ADMIN" },
      });
      console.log(`Existing user upgraded to ADMIN: ${email}`);
    } else {
      console.log(`Admin already exists: ${email}`);
    }
    await prisma.$disconnect();
    return;
  }

  const passwordHash = await hashPassword(ADMIN_PASSWORD);
  await prisma.user.create({
    data: {
      email,
      password: passwordHash,
      name: ADMIN_NAME,
      role: "ADMIN",
      status: "active",
    },
  });

  console.log(`Admin created: ${email}`);
  console.log(`Password: ${ADMIN_PASSWORD}`);
  console.log("");
  console.log("CHANGE THIS PASSWORD after first login in production.");

  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error("Seed failed:", err);
  await prisma.$disconnect();
  process.exit(1);
});