import type { Metadata } from "next";
import { ForgotPasswordView } from "@/components/store/password-reset";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Request a Tulsimalas account password reset.",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordView />;
}
