import type { Metadata } from "next";
import { LoginScreen } from "@/src/features/auth/login-screen";

export const metadata: Metadata = {
  title: "Sign in — ShelfCare",
  description: "Manage your optional ShelfCare account while your beauty shelf stays on this device.",
};

export default function LoginPage() {
  return <LoginScreen />;
}
