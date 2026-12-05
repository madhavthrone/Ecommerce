import "server-only";

import { prisma } from "@/lib/prisma";

export async function isAccountAvailable(userId: string) {
  const users = await prisma.$queryRaw<
    Array<{ isDisabled: boolean; isDeleted: boolean }>
  >`
    SELECT "isDisabled", "isDeleted"
    FROM "user"
    WHERE "id" = ${userId}
    LIMIT 1
  `;
  const user = users[0];
  return Boolean(user && !user.isDisabled && !user.isDeleted);
}
