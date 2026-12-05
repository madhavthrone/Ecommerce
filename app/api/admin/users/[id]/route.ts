import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, requireSameOrigin } from "@/lib/admin-api";
import { AccountDeletionError, deleteOrAnonymizeAccount } from "@/lib/account-deletion";
import { recordAdminAudit } from "@/lib/audit-log";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/rate-limit";

const idSchema = z.string().min(1).max(64);
const updateSchema = z.object({ isDisabled: z.boolean() }).strict();
const deleteSchema = z.object({ confirmation: z.literal("DELETE") }).strict();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;
  const rate = consumeRateLimit(`admin-user-update:${admin.userId}`, 30, 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ message: "Customer account not found." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid account update." }, { status: 400 });
  }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: "Choose a valid account action." },
      { status: 400 },
    );
  }

  try {
    const user = await prisma.$transaction(async (tx) => {
      const current = await tx.$queryRaw<
        Array<{ id: string; isDisabled: boolean }>
      >`
        SELECT "id", "isDisabled"
        FROM "user"
        WHERE "id" = ${id} AND "role" = 'customer' AND "isDeleted" = false
        FOR UPDATE
      `;
      if (!current[0]) return null;

      const updates = await tx.$queryRaw<
        Array<{ id: string; isDisabled: boolean }>
      >`
        UPDATE "user"
        SET "isDisabled" = ${parsed.data.isDisabled}, "updatedAt" = NOW()
        WHERE "id" = ${id} AND "role" = 'customer' AND "isDeleted" = false
        RETURNING "id", "isDisabled"
      `;
      const updated = updates[0];
      if (!updated) return null;
      if (updated.isDisabled) {
        await tx.session.deleteMany({ where: { userId: id } });
      }
      return updated;
    });

    if (!user) {
      return NextResponse.json({ message: "Customer account not found." }, { status: 404 });
    }

    recordAdminAudit({
      adminUserId: admin.userId,
      action: user.isDisabled ? "disable_customer_account" : "enable_customer_account",
      resourceType: "user",
      resourceId: id,
      metadata: { isDisabled: user.isDisabled },
    });
    return NextResponse.json({ user });
  } catch (error) {
    console.error("Admin customer account update error:", error);
    return NextResponse.json(
      { message: "Could not update this customer account." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;

  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;
  const rate = consumeRateLimit(`admin-user-delete:${admin.userId}`, 10, 60_000);
  if (!rate.allowed) return rateLimitResponse(rate.retryAfterSeconds);

  const { id } = await context.params;
  if (!idSchema.safeParse(id).success) {
    return NextResponse.json({ message: "Customer account not found." }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Confirm the deletion before continuing." },
      { status: 400 },
    );
  }
  if (!deleteSchema.safeParse(body).success) {
    return NextResponse.json(
      { message: "Type DELETE to confirm this irreversible action." },
      { status: 400 },
    );
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const customers = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"
        FROM "user"
        WHERE "id" = ${id} AND "role" = 'customer' AND "isDeleted" = false
        FOR UPDATE
      `;
      if (!customers[0]) {
        throw new AccountDeletionError("Customer account not found.", 404);
      }
      return deleteOrAnonymizeAccount(tx, id);
    });

    recordAdminAudit({
      adminUserId: admin.userId,
      action:
        result.mode === "anonymized"
          ? "anonymize_customer_account"
          : "hard_delete_customer_account",
      resourceType: "user",
      resourceId: id,
      metadata: { outcome: result.mode, orderCount: result.orderCount },
    });
    return NextResponse.json({
      result: result.mode,
      message:
        result.mode === "anonymized"
          ? "Account access and personal details were removed; order records were retained and anonymized."
          : "Customer account and associated profile data were permanently deleted.",
    });
  } catch (error) {
    if (error instanceof AccountDeletionError) {
      return NextResponse.json(
        { message: error.message },
        { status: error.status },
      );
    }
    console.error("Admin customer account deletion error:", error);
    return NextResponse.json(
      { message: "Could not delete this customer account." },
      { status: 500 },
    );
  }
}
