import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata = { title: "Choose a new password", referrer: "no-referrer" as const };

export default function Page() {
  return <ResetPasswordForm />;
}
