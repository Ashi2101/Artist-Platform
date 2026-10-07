import { prisma } from "../config/prisma";

export class PaymentError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "PaymentError";
  }
}

export const PaymentErrorCodes = {
  INVALID_INPUT: "INVALID_INPUT",
  NOT_FOUND: "NOT_FOUND",
  FORBIDDEN: "FORBIDDEN",
  ALREADY_EXISTS: "ALREADY_EXISTS",
  INVALID_STATE: "INVALID_STATE",
} as const;

export interface SubmitPaymentInput {
  planId: string;
  paymentReference?: string;
  notes?: string;
}

export async function submitPayment(userId: string, input: SubmitPaymentInput) {
  if (!input.planId || typeof input.planId !== "string") {
    throw new PaymentError(
      PaymentErrorCodes.INVALID_INPUT,
      "planId is required",
    );
  }

  const plan = await prisma.subscriptionPlan.findUnique({
    where: { id: input.planId },
    select: {
      id: true,
      name: true,
      price: true,
      credits: true,
      status: true,
    },
  });
  if (!plan || plan.status !== "active") {
    throw new PaymentError(
      PaymentErrorCodes.NOT_FOUND,
      "Plan not found or inactive",
    );
  }

  if (!plan.price || plan.price === "0") {
    throw new PaymentError(
      PaymentErrorCodes.INVALID_INPUT,
      "Free plans do not require payment. Subscribe directly to a free plan instead.",
    );
  }

  const activeSub = await prisma.userSubscription.findFirst({
    where: { userId, planId: plan.id, status: "active" },
    select: { id: true },
  });
  if (activeSub) {
    throw new PaymentError(
      PaymentErrorCodes.ALREADY_EXISTS,
      "You already have an active subscription to this plan",
    );
  }

  const pendingPayment = await prisma.paymentSubmission.findFirst({
    where: { userId, planId: plan.id, status: "pending" },
    select: { id: true },
  });
  if (pendingPayment) {
    throw new PaymentError(
      PaymentErrorCodes.ALREADY_EXISTS,
      "You already have a pending payment for this plan. Wait for admin verification.",
    );
  }

  const reference = input.paymentReference?.trim() || null;
  const notes = input.notes?.trim() || null;

  if (reference && reference.length > 200) {
    throw new PaymentError(
      PaymentErrorCodes.INVALID_INPUT,
      "Payment reference must be at most 200 characters",
    );
  }
  if (notes && notes.length > 1000) {
    throw new PaymentError(
      PaymentErrorCodes.INVALID_INPUT,
      "Notes must be at most 1000 characters",
    );
  }

  const result = await prisma.$transaction(async (tx) => {
    // Find existing subscription (any status)
    const existingSub = await tx.userSubscription.findFirst({
      where: { userId, planId: plan.id },
      select: { id: true },
    });

    let subscription;
    if (existingSub) {
      subscription = await tx.userSubscription.update({
        where: { id: existingSub.id },
        data: {
          status: "pending",
          paymentReference: reference,
          notes,
          verifiedAt: null,
        },
        select: {
          id: true,
          status: true,
          startDate: true,
          expiryDate: true,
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
      });
    } else {
      const now = new Date();
      const expiry = new Date(now);
      expiry.setMonth(expiry.getMonth() + 1); // placeholder; recalculated on verify

      subscription = await tx.userSubscription.create({
        data: {
          userId,
          planId: plan.id,
          status: "pending",
          startDate: now,
          expiryDate: expiry,
          paymentReference: reference,
          notes,
        },
        select: {
          id: true,
          status: true,
          startDate: true,
          expiryDate: true,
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
      });
    }

    const submission = await tx.paymentSubmission.create({
      data: {
        userId,
        planId: plan.id,
        amount: plan.price ?? "0",
        paymentReference: reference,
        notes,
        status: "pending",
      },
      select: {
        id: true,
        status: true,
        amount: true,
        paymentReference: true,
        notes: true,
        createdAt: true,
      },
    });

    return { subscription, submission };
  });

  return result;
}

export async function listMyPayments(userId: string) {
  return prisma.paymentSubmission.findMany({
    where: { userId },
    select: {
      id: true,
      status: true,
      amount: true,
      paymentReference: true,
      notes: true,
      verifiedAt: true,
      rejectedAt: true,
      createdAt: true,
      plan: {
        select: { id: true, name: true, price: true, credits: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}