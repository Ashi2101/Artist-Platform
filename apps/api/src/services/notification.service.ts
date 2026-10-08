import { prisma } from "../config/prisma";

export class NotificationError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = "NotificationError";
  }
}

export const NotificationErrorCodes = {
  INVALID_INPUT: "INVALID_INPUT",
  NOT_FOUND: "NOT_FOUND",
  FORBIDDEN: "FORBIDDEN",
} as const;

const NOTIFICATION_SELECT = {
  id: true,
  type: true,
  title: true,
  message: true,
  link: true,
  read: true,
  createdAt: true,
} as const;

export interface CreateNotificationInput {
  type: string;
  title: string;
  message?: string;
  link?: string;
}

export async function createNotification(
  userId: string,
  input: CreateNotificationInput,
) {
  if (!userId || !input.title || !input.type) return null;

  const title = input.title.trim().slice(0, 200);
  const message = input.message?.trim().slice(0, 500) || null;
  const link = input.link?.trim().slice(0, 500) || null;

  return prisma.notification.create({
    data: {
      userId,
      type: input.type.slice(0, 50),
      title,
      message,
      link,
    },
    select: NOTIFICATION_SELECT,
  });
}

export async function listNotifications(
  userId: string,
  options: { skip?: number; take?: number; unreadOnly?: boolean } = {},
) {
  const take = Math.min(Math.max(options.take ?? 20, 1), 100);
  const skip = Math.max(options.skip ?? 0, 0);

  const where: Record<string, unknown> = { userId };
  if (options.unreadOnly) where.read = false;

  const [items, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      select: NOTIFICATION_SELECT,
      orderBy: { createdAt: "desc" },
      take,
      skip,
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId, read: false } }),
  ]);

  return { items, total, unreadCount, skip, take };
}

export async function getUnreadCount(userId: string) {
  const count = await prisma.notification.count({
    where: { userId, read: false },
  });
  return { count };
}

export async function markAsRead(userId: string, notificationId: string) {
  const notification = await prisma.notification.findUnique({
    where: { id: notificationId },
    select: { id: true, userId: true },
  });
  if (!notification) {
    throw new NotificationError(
      NotificationErrorCodes.NOT_FOUND,
      "Notification not found",
    );
  }
  if (notification.userId !== userId) {
    throw new NotificationError(
      NotificationErrorCodes.FORBIDDEN,
      "You do not own this notification",
    );
  }
  await prisma.notification.update({
    where: { id: notificationId },
    data: { read: true },
  });
  return { ok: true as const };
}

export async function markAllAsRead(userId: string) {
  const result = await prisma.notification.updateMany({
    where: { userId, read: false },
    data: { read: true },
  });
  return { ok: true as const, count: result.count };
}

export async function deleteNotification(
  userId: string,
  notificationId: string,
) {
  const notification = await prisma.notification.findUnique({
    where: { id: notificationId },
    select: { id: true, userId: true },
  });
  if (!notification) {
    throw new NotificationError(
      NotificationErrorCodes.NOT_FOUND,
      "Notification not found",
    );
  }
  if (notification.userId !== userId) {
    throw new NotificationError(
      NotificationErrorCodes.FORBIDDEN,
      "You do not own this notification",
    );
  }
  await prisma.notification.delete({ where: { id: notificationId } });
  return { ok: true as const };
}