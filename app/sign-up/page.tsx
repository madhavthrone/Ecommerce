import type { Metadata } from "next";
import { AuthPage } from "@/components/store/account-pages";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Create a Tulsimalas customer account.",
};

export default function SignUpPage() {
  return <AuthPage mode="sign-up" />;
}
