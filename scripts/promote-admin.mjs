import { existsSync } from "node:fs";
import process from "node:process";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";

if (existsSync(".env.local")) {
  process.loadEnvFile(".env.local");
}

if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

const args = process.argv.slice(2);
if (args[0] === "--") {
  args.shift();
}

const emailResult = z.email().safeParse(args[0]?.trim().toLowerCase());

if (!emailResult.success || args.length !== 1) {
  console.error("Usage: pnpm auth:promote-admin -- <verified-account-email>");
  process.exitCode = 1;
} else {
  const prisma = new PrismaClient();

  try {
    const user = await prisma.user.findUnique({
      where: { email: emailResult.data },
      select: { id: true, emailVerified: true },
    });

    if (!user) {
      throw new Error("No account exists for that email address.");
    }

    if (!user.emailVerified) {
      throw new Error("Only an email-verified account can be promoted.");
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { role: "admin" },
    });

    console.info("Verified account promoted to admin.");
  } finally {
    await prisma.$disconnect();
  }
}
