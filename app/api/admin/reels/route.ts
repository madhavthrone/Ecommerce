import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin, requireSameOrigin } from "@/lib/admin-api";
import { parseInstagramInput } from "@/lib/instagram-input";
import { prisma } from "@/lib/prisma";

function invalidateReelsCache() {
  revalidateTag("store-reels", "max");
  revalidatePath("/");
  revalidatePath("/api/reels");
}

const inputSchema = z.object({
  instagramInput: z.string().min(1).max(2000),
  title: z.string().trim().max(80).optional().transform((v) => v || null),
  caption: z.string().trim().max(160).optional().transform((v) => v || null),
  isActive: z.boolean().default(true),
});

export async function GET(request: Request) {
  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;
  const reels = await prisma.reel.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] });
  return NextResponse.json({ reels }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ message: "Invalid JSON request body." }, { status: 400 }); }
  const parsed = inputSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ message: parsed.error.issues[0]?.message ?? "Check the reel details." }, { status: 400 });
  let instagram;
  try { instagram = parseInstagramInput(parsed.data.instagramInput); }
  catch (error) { return NextResponse.json({ message: error instanceof Error ? error.message : "Invalid Instagram link." }, { status: 400 }); }
  const id = typeof body === "object" && body !== null && "id" in body && typeof body.id === "string" ? body.id : undefined;
  const duplicate = await prisma.reel.findUnique({ where: { shortcode: instagram.shortcode } });
  if (duplicate && duplicate.id !== id) return NextResponse.json({ message: "That Instagram post is already in your reels." }, { status: 409 });
  const fields = { title: parsed.data.title, caption: parsed.data.caption, isActive: parsed.data.isActive };
  if (id) {
    const exists = await prisma.reel.findUnique({ where: { id } });
    if (!exists) return NextResponse.json({ message: "Reel not found." }, { status: 404 });
    const reel = await prisma.reel.update({ where: { id }, data: { ...fields, ...instagram } });
    invalidateReelsCache();
    return NextResponse.json({ reel });
  }
  const sortOrder = await prisma.reel.count();
  const reel = await prisma.reel.create({ data: { ...fields, ...instagram, sortOrder } });
  invalidateReelsCache();
  return NextResponse.json({ reel }, { status: 201 });
}

export async function PATCH(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ message: "Invalid JSON request body." }, { status: 400 }); }
  const schema = z.discriminatedUnion("action", [
    z.object({ action: z.literal("reorder"), ids: z.array(z.string().min(1)).min(1).max(200) }),
    z.object({ action: z.literal("toggle"), id: z.string().min(1), isActive: z.boolean() }),
  ]);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ message: "Choose a valid reel update." }, { status: 400 });
  if (parsed.data.action === "toggle") {
    const result = await prisma.reel.updateMany({ where: { id: parsed.data.id }, data: { isActive: parsed.data.isActive } });
    if (!result.count) return NextResponse.json({ message: "Reel not found." }, { status: 404 });
    invalidateReelsCache();
    return NextResponse.json({ ok: true });
  }
  const all = await prisma.reel.findMany({ select: { id: true } });
  if (all.length !== parsed.data.ids.length || new Set(parsed.data.ids).size !== parsed.data.ids.length || parsed.data.ids.some((id) => !all.some((row) => row.id === id))) {
    return NextResponse.json({ message: "Refresh the list before reordering." }, { status: 409 });
  }
  await prisma.$transaction(parsed.data.ids.map((id, sortOrder) => prisma.reel.update({ where: { id }, data: { sortOrder } })));
  invalidateReelsCache();
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const originError = requireSameOrigin(request);
  if (originError) return originError;
  const admin = await requireAdmin(request.headers);
  if (admin instanceof Response) return admin;
  const parsed = z.object({ id: z.string().min(1) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: "Choose a reel to delete." }, { status: 400 });
  const result = await prisma.reel.deleteMany({ where: { id: parsed.data.id } });
  if (!result.count) return NextResponse.json({ message: "Reel not found." }, { status: 404 });
  invalidateReelsCache();
  return NextResponse.json({ ok: true });
}
