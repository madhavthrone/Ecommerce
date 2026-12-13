import "server-only";

import { prisma } from "@/lib/prisma";

export async function isAccountAvailable(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isDisabled: true, isDeleted: true },
  });
  return Boolean(user && !user.isDisabled && !user.isDeleted);
}

export async function getAccountAccess(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      isDisabled: true,
      isDeleted: true,
      email: true,
    },
  });
}
