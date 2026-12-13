import type { Metadata } from "next";
import { ResetPasswordView } from "@/components/store/password-reset";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Choose a new Tulsimalas account password.",
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const params = await searchParams;
  const token = Array.isArray(params.token) ? params.token[0] : params.token;
  return <ResetPasswordView token={token ?? ""} />;
}
