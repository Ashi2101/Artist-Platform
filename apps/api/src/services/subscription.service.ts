import { prisma } from "../config/prisma";
import { grantCredits } from "./credit.service";

export class SubscriptionError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "SubscriptionError";
  }
}

export const SubscriptionErrorCodes = {
  INVALID_INPUT: "INVALID_INPUT",
  NOT_FOUND: "NOT_FOUND",
  FORBIDDEN: "FORBIDDEN",
  ALREADY_ACTIVE: "ALREADY_ACTIVE",
} as const;

export async function listActivePlans() {
  return prisma.subscriptionPlan.findMany({
    where: { status: "active" },
    select: {
      id: true,
      name: true,
      description: true,
      credits: true,
      price: true,
      duration: true,
      status: true,
    },
    orderBy: { credits: "asc" },
  });
}

export async function getMySubscriptions(userId: string) {
  const subs = await prisma.userSubscription.findMany({
    where: { userId },
    select: {
      id: true,
      status: true,
      startDate: true,
      expiryDate: true,
      paymentReference: true,
      verifiedAt: true,
      notes: true,
      createdAt: true,
      plan: {
        select: {
          id: true,
          name: true,
          credits: true,
          price: true,
          duration: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const now = new Date();
  return subs.map((s) => ({
    ...s,
    isExpired: s.expiryDate < now || s.status === "expired",
  }));
}

export async function subscribeToPlan(userId: string, planId: string) {
  const plan = await prisma.subscriptionPlan.findUnique({
    where: { id: planId },
    select: {
      id: true,
      name: true,
      credits: true,
      price: true,
      duration: true,
      status: true,
    },
  });
  if (!plan || plan.status !== "active") {
    throw new SubscriptionError(
      SubscriptionErrorCodes.NOT_FOUND,
      "Plan not found or inactive",
    );
  }

  const existing = await prisma.userSubscription.findFirst({
    where: { userId, planId },
    select: { id: true, status: true },
  });
  if (existing && existing.status === "active") {
    throw new SubscriptionError(
      SubscriptionErrorCodes.ALREADY_ACTIVE,
      "You already have an active subscription to this plan",
    );
  }

  const isFree = plan.price === "0" || !plan.price;
  const now = new Date();
  const expiry = new Date(now);
  if (isFree) {
    expiry.setFullYear(expiry.getFullYear() + 100);
  } else {
    const match = /^(\d+)\s+(day|month|year)s?$/i.exec(plan.duration ?? "");
    if (!match) {
      expiry.setMonth(expiry.getMonth() + 1);
    } else {
      const n = parseInt(match[1], 10);
      const unit = match[2].toLowerCase();
      if (unit === "day") expiry.setDate(expiry.getDate() + n);
      else if (unit === "month") expiry.setMonth(expiry.getMonth() + n);
      else if (unit === "year") expiry.setFullYear(expiry.getFullYear() + n);
    }
  }

  const subStatus = isFree ? "active" : "pending";

  let subscription;
  if (existing) {
    subscription = await prisma.userSubscription.update({
      where: { id: existing.id },
      data: {
        status: subStatus,
        startDate: now,
        expiryDate: expiry,
        verifiedAt: isFree ? now : null,
      },
      select: {
        id: true,
        status: true,
        startDate: true,
        expiryDate: true,
        verifiedAt: true,
        plan: {
          select: {
            id: true,
            name: true,
            credits: true,
            price: true,
            duration: true,
          },
        },
      },
    });
  } else {
    subscription = await prisma.userSubscription.create({
      data: {
        userId,
        planId,
        status: subStatus,
        startDate: now,
        expiryDate: expiry,
        verifiedAt: isFree ? now : null,
      },
      select: {
        id: true,
        status: true,
        startDate: true,
        expiryDate: true,
        verifiedAt: true,
        plan: {
          select: {
            id: true,
            name: true,
            credits: true,
            price: true,
            duration: true,
          },
        },
      },
    });
  }

  // Grant credits only when subscription becomes active
  if (subStatus === "active") {
    await grantCredits(
      userId,
      plan.credits,
      `subscription:${subscription.id}`,
      `Credits from ${plan.name} plan`,
    );
  }

  return subscription;
}

export async function cancelSubscription(
  userId: string,
  subscriptionId: string,
) {
  const sub = await prisma.userSubscription.findUnique({
    where: { id: subscriptionId },
    select: { id: true, userId: true, status: true },
  });
  if (!sub) {
    throw new SubscriptionError(
      SubscriptionErrorCodes.NOT_FOUND,
      "Subscription not found",
    );
  }
  if (sub.userId !== userId) {
    throw new SubscriptionError(
      SubscriptionErrorCodes.FORBIDDEN,
      "You do not own this subscription",
    );
  }
  if (sub.status !== "active") {
    throw new SubscriptionError(
      SubscriptionErrorCodes.INVALID_INPUT,
      "Only active subscriptions can be cancelled",
    );
  }

  return prisma.userSubscription.update({
    where: { id: subscriptionId },
    data: { status: "cancelled" },
    select: { id: true, status: true },
  });
}