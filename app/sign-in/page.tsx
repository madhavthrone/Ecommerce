import type { Metadata } from "next";
import { AuthPage } from "@/components/store/account-pages";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your Morrow customer account.",
};

export default function SignInPage() {
  return <AuthPage mode="sign-in" />;
}
