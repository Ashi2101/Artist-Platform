import { prisma } from "../config/prisma";
import { grantCredits } from "./credit.service";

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
} as const;

export async function listPayments(options: {
  status?: string;
  skip?: number;
  take?: number;
} = {}) {
  const take = Math.min(Math.max(options.take ?? 50, 1), 200);
  const skip = Math.max(options.skip ?? 0, 0);

  const where: Record<string, unknown> = {};
  if (options.status && ["pending", "verified", "rejected"].includes(options.status)) {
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
          select: { id: true, name: true, price: true, credits: true, duration: true },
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
        select: {
          id: true,
          name: true,
          credits: true,
          duration: true,
        },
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
    // Mark payment verified
    const updatedPayment = await tx.paymentSubmission.update({
      where: { id: payment.id },
      data: {
        status: "verified",
        verifiedAt: now,
        notes: `Verified by admin ${adminId}`,
      },
      select: {
        id: true,
        status: true,
        verifiedAt: true,
      },
    });

    // Activate subscription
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

  // Grant credits (uses own idempotent guard via reference)
  await grantCredits(
    payment.userId,
    payment.plan.credits,
    `payment:${payment.id}`,
    `Credits from verified payment for ${payment.plan.name}`,
  );

  return result;
}

export async function rejectPayment(
  adminId: string,
  paymentId: string,
  reason?: string,
) {
  const payment = await prisma.paymentSubmission.findUnique({
    where: { id: paymentId },
    select: {
      id: true,
      userId: true,
      planId: true,
      status: true,
    },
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

  return prisma.$transaction(async (tx) => {
    const updatedPayment = await tx.paymentSubmission.update({
      where: { id: payment.id },
      data: {
        status: "rejected",
        rejectedAt: now,
        notes: trimmedReason
          ? `Rejected by admin ${adminId}: ${trimmedReason}`
          : `Rejected by admin ${adminId}`,
      },
      select: {
        id: true,
        status: true,
        rejectedAt: true,
      },
    });

    // Cancel the pending subscription if exists
    const sub = await tx.userSubscription.findFirst({
      where: { userId: payment.userId, planId: payment.planId, status: "pending" },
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
}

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