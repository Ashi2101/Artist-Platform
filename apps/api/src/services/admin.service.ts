import { createNotification } from "./notification.service";
import { randomUUID } from "node:crypto";
import { prisma } from "../config/prisma";
import { grantCredits } from "./credit.service";
import { hashPassword } from "../utils/password";
import { UserRole } from "../generated/prisma/client";
export class AdminError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "AdminError";
  }
}

export const AdminErrorCodes = {
  INVALID_INPUT: "INVALID_INPUT",
  NOT_FOUND: "NOT_FOUND",
  INVALID_STATE: "INVALID_STATE",
  ALREADY_EXISTS: "ALREADY_EXISTS",
  FORBIDDEN: "FORBIDDEN",
} as const;

// ============== PAYMENTS ==============

export async function listPayments(
  options: { status?: string; skip?: number; take?: number } = {},
) {
  const take = Math.min(Math.max(options.take ?? 50, 1), 200);
  const skip = Math.max(options.skip ?? 0, 0);

  const where: Record<string, unknown> = {};
  if (
    options.status &&
    ["pending", "verified", "rejected"].includes(options.status)
  ) {
    where.status = options.status;
  }

  const [items, total] = await Promise.all([
    prisma.paymentSubmission.findMany({
      where,
      select: {
        id: true,
        status: true,
        amount: true,
        paymentReference: true,
        notes: true,
        verifiedAt: true,
        rejectedAt: true,
        createdAt: true,
        user: {
          select: { id: true, email: true, name: true, role: true },
        },
        plan: {
          select: {
            id: true,
            name: true,
            price: true,
            credits: true,
            duration: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take,
      skip,
    }),
    prisma.paymentSubmission.count({ where }),
  ]);

  return { items, total, skip, take };
}

async function calcExpiry(duration: string | null): Promise<Date> {
  const now = new Date();
  const expiry = new Date(now);
  const match = /^(\d+)\s+(day|month|year)s?$/i.exec(duration ?? "");
  if (!match) {
    expiry.setMonth(expiry.getMonth() + 1);
    return expiry;
  }
  const n = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  if (unit === "day") expiry.setDate(expiry.getDate() + n);
  else if (unit === "month") expiry.setMonth(expiry.getMonth() + n);
  else if (unit === "year") expiry.setFullYear(expiry.getFullYear() + n);
  return expiry;
}

export async function verifyPayment(adminId: string, paymentId: string) {
  const payment = await prisma.paymentSubmission.findUnique({
    where: { id: paymentId },
    select: {
      id: true,
      userId: true,
      planId: true,
      status: true,
      plan: {
        select: { id: true, name: true, credits: true, duration: true },
      },
    },
  });

  if (!payment) {
    throw new AdminError(AdminErrorCodes.NOT_FOUND, "Payment not found");
  }
  if (payment.status !== "pending") {
    throw new AdminError(
      AdminErrorCodes.INVALID_STATE,
      `Cannot verify a payment in "${payment.status}" state`,
    );
  }

  const now = new Date();
  const expiry = await calcExpiry(payment.plan.duration);

  const result = await prisma.$transaction(async (tx) => {
    const updatedPayment = await tx.paymentSubmission.update({
      where: { id: payment.id },
      data: {
        status: "verified",
        verifiedAt: now,
        notes: `Verified by admin ${adminId}`,
      },
      select: { id: true, status: true, verifiedAt: true },
    });

    const existingSub = await tx.userSubscription.findFirst({
      where: { userId: payment.userId, planId: payment.planId },
      select: { id: true },
    });

    let subscription;
    if (existingSub) {
      subscription = await tx.userSubscription.update({
        where: { id: existingSub.id },
        data: {
          status: "active",
          startDate: now,
          expiryDate: expiry,
          verifiedAt: now,
        },
        select: {
          id: true,
          status: true,
          startDate: true,
          expiryDate: true,
        },
      });
    } else {
      subscription = await tx.userSubscription.create({
        data: {
          userId: payment.userId,
          planId: payment.planId,
          status: "active",
          startDate: now,
          expiryDate: expiry,
          verifiedAt: now,
        },
        select: {
          id: true,
          status: true,
          startDate: true,
          expiryDate: true,
        },
      });
    }

    return { payment: updatedPayment, subscription };
  });

  await grantCredits(
    payment.userId,
    payment.plan.credits,
    `payment:${payment.id}`,
    `Credits from verified payment for ${payment.plan.name}`,
  );
    void createNotification(payment.userId, {
    type: "payment_verified",
    title: "Payment verified ✓",
    message: `Your payment for ${payment.plan.name} plan has been verified. ${payment.plan.credits} credits added.`,
    link: `/credits`,
  }).catch(() => {
    /* best-effort */
  });
  return result;
}

export async function rejectPayment(
  adminId: string,
  paymentId: string,
  reason?: string,
) {
  const payment = await prisma.paymentSubmission.findUnique({
    where: { id: paymentId },
    select: { id: true, userId: true, planId: true, status: true },
  });

  if (!payment) {
    throw new AdminError(AdminErrorCodes.NOT_FOUND, "Payment not found");
  }
  if (payment.status !== "pending") {
    throw new AdminError(
      AdminErrorCodes.INVALID_STATE,
      `Cannot reject a payment in "${payment.status}" state`,
    );
  }

  const now = new Date();
  const trimmedReason = reason?.trim() || null;

  const result = await prisma.$transaction(async (tx) => {
    const updatedPayment = await tx.paymentSubmission.update({
      where: { id: payment.id },
      data: {
        status: "rejected",
        rejectedAt: now,
        notes: trimmedReason
          ? `Rejected by admin ${adminId}: ${trimmedReason}`
          : `Rejected by admin ${adminId}`,
      },
      select: { id: true, status: true, rejectedAt: true },
    });

    const sub = await tx.userSubscription.findFirst({
      where: {
        userId: payment.userId,
        planId: payment.planId,
        status: "pending",
      },
      select: { id: true },
    });

    if (sub) {
      await tx.userSubscription.update({
        where: { id: sub.id },
        data: { status: "cancelled" },
      });
    }

    return updatedPayment;
  });

  void createNotification(payment.userId, {
    type: "payment_rejected",
    title: "Payment rejected",
    message: trimmedReason
      ? `Your payment was rejected: ${trimmedReason}`
      : "Your payment submission was rejected. Contact support if this was a mistake.",
    link: `/pricing`,
  }).catch(() => {
    /* best-effort */
  });

  return result;
}

// ============== STATS ==============

export async function getAdminStats() {
  const [pendingPayments, totalUsers, totalProfiles, activeSubscriptions] =
    await Promise.all([
      prisma.paymentSubmission.count({ where: { status: "pending" } }),
      prisma.user.count(),
      prisma.profile.count({ where: { status: "active" } }),
      prisma.userSubscription.count({ where: { status: "active" } }),
    ]);

  return {
    pendingPayments,
    totalUsers,
    totalProfiles,
    activeSubscriptions,
  };
}

// ============== USERS LIST ==============

export async function listUsers(
  options: { q?: string; role?: string; skip?: number; take?: number } = {},
) {
  const take = Math.min(Math.max(options.take ?? 50, 1), 200);
  const skip = Math.max(options.skip ?? 0, 0);
  const where: Record<string, unknown> = {};

  if (options.q && options.q.trim()) {
    const q = options.q.trim();
    where.OR = [{ email: { contains: q } }, { name: { contains: q } }];
  }

  if (
    options.role &&
    ["ADMIN", "PROFILE_OWNER", "CUSTOMER"].includes(options.role)
  ) {
    where.role = options.role;
  }

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        status: true,
        createdAt: true,
        _count: {
          select: { subscriptions: true, profileAccesses: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take,
      skip,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    items: items.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      status: u.status,
      createdAt: u.createdAt,
      subscriptionCount: u._count.subscriptions,
      unlockCount: u._count.profileAccesses,
    })),
    total,
    skip,
    take,
  };
}

// ============== USER DETAIL ==============

export async function getUserDetail(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      profile: {
        select: {
          id: true,
          displayName: true,
          slug: true,
          imageUrl: true,
          visibility: true,
          status: true,
          createdAt: true,
        },
      },
      subscriptions: {
        select: {
          id: true,
          status: true,
          startDate: true,
          expiryDate: true,
          verifiedAt: true,
          createdAt: true,
          plan: {
            select: { id: true, name: true, credits: true, price: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      payments: {
        select: {
          id: true,
          status: true,
          amount: true,
          paymentReference: true,
          createdAt: true,
          plan: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      creditLedger: {
        select: {
          id: true,
          type: true,
          amount: true,
          reference: true,
          description: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
        take: 20,
      },
      _count: {
        select: {
          subscriptions: true,
          payments: true,
          creditLedger: true,
          profileAccesses: true,
          blogPosts: true,
        },
      },
    },
  });

  if (!user) {
    throw new AdminError(AdminErrorCodes.NOT_FOUND, "User not found");
  }

  // Compute credit balance
  const creditsSum = user.creditLedger
    .filter((c) => ["CREDIT", "REFUND", "ADJUSTMENT"].includes(c.type))
    .reduce((acc, c) => acc + c.amount, 0);
  const debitsSum = user.creditLedger
    .filter((c) => c.type === "DEBIT")
    .reduce((acc, c) => acc + c.amount, 0);
  const balance = creditsSum - debitsSum;

  return {
    ...user,
    creditBalance: balance,
    counts: user._count,
  };
}

// ============== USER CREATE ==============

interface CreateUserInput {
  email?: string;
  password?: string;
  name?: string;
  role?: string;
  status?: string;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function createUser(input: CreateUserInput) {
  const email = input.email?.trim().toLowerCase() ?? "";
  const password = input.password ?? "";
  const name = input.name?.trim() || null;
  const role = input.role ?? "CUSTOMER";
  const status = input.status ?? "active";

  if (!isValidEmail(email)) {
    throw new AdminError(AdminErrorCodes.INVALID_INPUT, "Invalid email address");
  }
  if (password.length < 8) {
    throw new AdminError(
      AdminErrorCodes.INVALID_INPUT,
      "Password must be at least 8 characters",
    );
  }
  if (!["ADMIN", "PROFILE_OWNER", "CUSTOMER"].includes(role)) {
    throw new AdminError(
      AdminErrorCodes.INVALID_INPUT,
      "Role must be ADMIN, PROFILE_OWNER or CUSTOMER",
    );
  }
  if (!["active", "inactive", "suspended"].includes(status)) {
    throw new AdminError(
      AdminErrorCodes.INVALID_INPUT,
      "Status must be active, inactive or suspended",
    );
  }

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existing) {
    throw new AdminError(
      AdminErrorCodes.ALREADY_EXISTS,
      "A user with this email already exists",
    );
  }

    const passwordHash = await hashPassword(password);

  return prisma.user.create({
    data: {
      email,
      password: passwordHash,
      name,
      role: role as UserRole,
      status,
    },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      status: true,
      createdAt: true,
    },
  });
}

// ============== USER UPDATE ==============

interface UpdateUserInput {
  email?: string;
  name?: string;
  role?: string;
  status?: string;
}

export async function updateUser(userId: string, input: UpdateUserInput) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });
  if (!user) {
    throw new AdminError(AdminErrorCodes.NOT_FOUND, "User not found");
  }

  const data: Record<string, unknown> = {};

  if (input.email !== undefined) {
    const email = input.email.trim().toLowerCase();
    if (!isValidEmail(email)) {
      throw new AdminError(
        AdminErrorCodes.INVALID_INPUT,
        "Invalid email address",
      );
    }
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing && existing.id !== userId) {
      throw new AdminError(
        AdminErrorCodes.ALREADY_EXISTS,
        "Email is already in use",
      );
    }
    data.email = email;
  }

  if (input.name !== undefined) {
    data.name = input.name.trim() || null;
  }

   if (input.role !== undefined) {
    if (!["ADMIN", "PROFILE_OWNER", "CUSTOMER"].includes(input.role)) {
      throw new AdminError(
        AdminErrorCodes.INVALID_INPUT,
        "Role must be ADMIN, PROFILE_OWNER or CUSTOMER",
      );
    }
    data.role = input.role as UserRole;
  }

  if (input.status !== undefined) {
    if (!["active", "inactive", "suspended"].includes(input.status)) {
      throw new AdminError(
        AdminErrorCodes.INVALID_INPUT,
        "Status must be active, inactive or suspended",
      );
    }
    data.status = input.status;
  }

  return prisma.user.update({
    where: { id: userId },
    data,
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      status: true,
      createdAt: true,
    },
  });
}

// ============== USER DELETE ==============

export async function deleteUser(adminId: string, userId: string) {
  if (adminId === userId) {
    throw new AdminError(
      AdminErrorCodes.FORBIDDEN,
      "You cannot delete your own admin account",
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, role: true },
  });
  if (!user) {
    throw new AdminError(AdminErrorCodes.NOT_FOUND, "User not found");
  }

  // Deleting in correct order due to FK constraints.
  await prisma.$transaction(async (tx) => {
    // Detach blog posts (preserve posts, remove author)
    await tx.blogPost.updateMany({
      where: { authorId: userId },
      data: { authorId: null },
    });

    // Clear credit transactions linked to profile accesses
    await tx.profileAccess.updateMany({
      where: { viewerId: userId },
      data: { creditTransactionId: null },
    });

    await tx.profileAccess.deleteMany({ where: { viewerId: userId } });

    await tx.creditLedger.updateMany({
      where: { userId },
      data: { relatedProfileId: null },
    });
    await tx.creditLedger.deleteMany({ where: { userId } });

    await tx.paymentSubmission.deleteMany({ where: { userId } });
    await tx.userSubscription.deleteMany({ where: { userId } });

    // Profile delete cascades to its children
    const profile = await tx.profile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (profile) {
      await tx.profile.delete({ where: { id: profile.id } });
    }

    await tx.user.delete({ where: { id: userId } });
  });

  return { ok: true, deletedUserId: userId, email: user.email };
}

// ============== PASSWORD RESET ==============

export async function resetUserPassword(userId: string, newPassword: string) {
  if (newPassword.length < 8) {
    throw new AdminError(
      AdminErrorCodes.INVALID_INPUT,
      "Password must be at least 8 characters",
    );
  }
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });
  if (!user) {
    throw new AdminError(AdminErrorCodes.NOT_FOUND, "User not found");
  }

  const hash = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: userId },
    data: { password: hash },
  });

  return { ok: true };
}

// ============== CREDIT ADJUSTMENT ==============

interface AdjustCreditsInput {
  amount: number;
  reason?: string;
}

export async function adjustUserCredits(
  adminId: string,
  userId: string,
  input: AdjustCreditsInput,
) {
  const amount = Number(input.amount);
  if (!Number.isFinite(amount) || amount === 0) {
    throw new AdminError(
      AdminErrorCodes.INVALID_INPUT,
      "Amount must be a non-zero number",
    );
  }
  if (Math.abs(amount) > 10000) {
    throw new AdminError(
      AdminErrorCodes.INVALID_INPUT,
      "Amount must be between -10000 and 10000",
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true },
  });
  if (!user) {
    throw new AdminError(AdminErrorCodes.NOT_FOUND, "User not found");
  }

  const reason = input.reason?.trim() || null;
  const reference = `admin:${adminId}:${randomUUID()}`;

  if (amount > 0) {
    const entry = await prisma.creditLedger.create({
      data: {
        userId,
        type: "CREDIT",
        amount,
        reference,
        description: reason
          ? `Admin grant: ${reason}`
          : `Admin grant by ${adminId}`,
      },
      select: {
        id: true,
        type: true,
        amount: true,
        reference: true,
        description: true,
        createdAt: true,
      },
    });

    void createNotification(userId, {
      type: "credits",
      title: `${amount} credits added`,
      message: reason || "An admin added credits to your account.",
      link: `/credits`,
    }).catch(() => {
      /* best-effort */
    });

    return { entry, direction: "grant" as const };
  }

  const entry = await prisma.creditLedger.create({
    data: {
      userId,
      type: "DEBIT",
      amount: Math.abs(amount),
      reference,
      description: reason
        ? `Admin deduction: ${reason}`
        : `Admin deduction by ${adminId}`,
    },
    select: {
      id: true,
      type: true,
      amount: true,
      reference: true,
      description: true,
      createdAt: true,
    },
  });

  void createNotification(userId, {
    type: "credits",
    title: `${Math.abs(amount)} credits deducted`,
    message: reason || "An admin deducted credits from your account.",
    link: `/credits`,
  }).catch(() => {
    /* best-effort */
  });

  return { entry, direction: "deduction" as const };
}

// ============== PROFILES ==============

export async function listAllProfiles(
  options: { q?: string; skip?: number; take?: number } = {},
) {
  const take = Math.min(Math.max(options.take ?? 50, 1), 200);
  const skip = Math.max(options.skip ?? 0, 0);
  const where: Record<string, unknown> = {};

  if (options.q && options.q.trim()) {
    const q = options.q.trim();
    where.OR = [
      { displayName: { contains: q } },
      { slug: { contains: q } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.profile.findMany({
      where,
      select: {
        id: true,
        userId: true,
        displayName: true,
        slug: true,
        imageUrl: true,
        visibility: true,
        status: true,
        createdAt: true,
        user: {
          select: { id: true, email: true, name: true },
        },
        _count: {
          select: {
            services: true,
            expertise: true,
            media: true,
            awards: true,
            achievements: true,
            projects: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take,
      skip,
    }),
    prisma.profile.count({ where }),
  ]);

  return {
    items: items.map((p) => ({
      id: p.id,
      userId: p.userId,
      displayName: p.displayName,
      slug: p.slug,
      imageUrl: p.imageUrl,
      visibility: p.visibility,
      status: p.status,
      createdAt: p.createdAt,
      owner: p.user,
      counts: {
        services: p._count.services,
        expertise: p._count.expertise,
        media: p._count.media,
        awards: p._count.awards,
        achievements: p._count.achievements,
        projects: p._count.projects,
      },
    })),
    total,
    skip,
    take,
  };
}

interface AdminUpdateProfileInput {
  displayName?: string;
  bio?: string;
  visibility?: string;
  status?: string;
}

export async function updateProfileAsAdmin(
  profileId: string,
  input: AdminUpdateProfileInput,
) {
  const profile = await prisma.profile.findUnique({
    where: { id: profileId },
    select: { id: true },
  });
  if (!profile) {
    throw new AdminError(AdminErrorCodes.NOT_FOUND, "Profile not found");
  }

  const data: Record<string, unknown> = {};

  if (input.displayName !== undefined) {
    const dn = input.displayName.trim();
    if (dn.length < 2 || dn.length > 100) {
      throw new AdminError(
        AdminErrorCodes.INVALID_INPUT,
        "Display name must be 2-100 characters",
      );
    }
    data.displayName = dn;
  }

  if (input.bio !== undefined) {
    const bio = input.bio.trim() || null;
    if (bio && bio.length > 2000) {
      throw new AdminError(
        AdminErrorCodes.INVALID_INPUT,
        "Bio must be at most 2000 characters",
      );
    }
    data.bio = bio;
  }

  if (input.visibility !== undefined) {
    if (!["public", "private"].includes(input.visibility)) {
      throw new AdminError(
        AdminErrorCodes.INVALID_INPUT,
        "Visibility must be public or private",
      );
    }
    data.visibility = input.visibility;
  }

  if (input.status !== undefined) {
    if (!["active", "inactive"].includes(input.status)) {
      throw new AdminError(
        AdminErrorCodes.INVALID_INPUT,
        "Status must be active or inactive",
      );
    }
    data.status = input.status;
  }

  return prisma.profile.update({
    where: { id: profileId },
    data,
    select: {
      id: true,
      userId: true,
      displayName: true,
      slug: true,
      bio: true,
      imageUrl: true,
      visibility: true,
      status: true,
      updatedAt: true,
    },
  });
}

export async function deleteProfileAsAdmin(profileId: string) {
  const profile = await prisma.profile.findUnique({
    where: { id: profileId },
    select: { id: true, slug: true, displayName: true },
  });
  if (!profile) {
    throw new AdminError(AdminErrorCodes.NOT_FOUND, "Profile not found");
  }

  // Cascade handles children
  await prisma.profile.delete({ where: { id: profileId } });
  return { ok: true, deletedProfileId: profileId, slug: profile.slug };
}