import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";

export class AccountDeletionError extends Error {
  readonly status: number;

  constructor(
    message: string,
    status: number,
  ) {
    super(message);
    this.status = status;
  }
}

export async function ensureNotLastActiveAdmin(
  tx: Prisma.TransactionClient,
  userId: string,
) {
  const actor = await tx.user.findUnique({
    where: { id: userId },
    select: { role: true, isDisabled: true, isDeleted: true },
  });
  if (!actor || actor.role !== "admin") return;

  const activeAdmins = await tx.user.findMany({
    where: { role: "admin", isDisabled: false, isDeleted: false },
    orderBy: { id: "asc" },
    select: { id: true },
  });
  if (
    actor.isDisabled ||
    actor.isDeleted ||
    !activeAdmins.some((admin) => admin.id === userId) ||
    activeAdmins.length <= 1
  ) {
    throw new AccountDeletionError(
      "The last active administrator cannot be deleted. Promote another active administrator first.",
      409,
    );
  }
}

export function getAccountDeletionMode(orderCount: number) {
  if (!Number.isInteger(orderCount) || orderCount < 0) {
    throw new Error("Order count must be a non-negative integer.");
  }
  return orderCount > 0 ? "anonymized" : "deleted";
}

export async function deleteOrAnonymizeAccount(
  tx: Prisma.TransactionClient,
  userId: string,
) {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      _count: { select: { orders: true } },
    },
  });
  if (!user) throw new AccountDeletionError("User account not found.", 404);

  const orderCount = user._count.orders;
  const mode = getAccountDeletionMode(orderCount);
  const verificationIdentifiers = [
    user.email,
    `email-verification-otp-${user.email}`,
    `sign-in-otp-${user.email}`,
    `forget-password-otp-${user.email}`,
    `change-email-otp-${user.email}`,
  ];

  await Promise.all([
    tx.session.deleteMany({ where: { userId } }),
    tx.account.deleteMany({ where: { userId } }),
    tx.address.deleteMany({ where: { userId } }),
    tx.wishlistItem.deleteMany({ where: { userId } }),
    tx.productReview.deleteMany({ where: { userId } }),
    tx.verification.deleteMany({
      where: { identifier: { in: verificationIdentifiers } },
    }),
  ]);

  if (mode === "deleted") {
    await tx.orderServiceRequest.deleteMany({ where: { userId } });
    await tx.user.delete({ where: { id: userId } });
    return { mode, orderCount };
  }

  await tx.order.updateMany({
    where: { userId },
    data: {
      customerName: "Deleted customer",
      customerEmail: "deleted@accounts.invalid",
      customerPhone: "",
      addressLine1: "",
      addressLine2: "",
      city: "",
      region: "",
      postalCode: "",
      country: "",
    },
  });
  await tx.orderServiceRequest.updateMany({
    where: { userId },
    data: { reason: "Account deleted", message: "" },
  });
  await tx.user.update({
    where: { id: userId },
    data: {
      name: "Deleted customer",
      email: `deleted-${randomUUID()}@accounts.invalid`,
      emailVerified: false,
      image: null,
      role: "customer",
      isDisabled: true,
      isDeleted: true,
    },
  });

  return { mode, orderCount };
}
