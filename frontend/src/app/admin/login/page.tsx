import { AuthShell } from "@/components/accounts/AuthShell";
import { LoginForm } from "@/components/accounts/LoginForm";
import { loginAction } from "@/features/accounts/actions";
import { NOINDEX } from "@/lib/seo";

export const metadata = { title: "Superadmin login", robots: NOINDEX };

// Unprefixed and edition-less on purpose — a superadmin manages both editions
// from one dashboard, so this never goes through /en/login or /np/login
// (CLAUDE.md pasted-content Phase 3).
export default function AdminLoginPage() {
  const boundLogin = loginAction.bind(null, "admin");

  return (
    <AuthShell scope="admin" title="Superadmin login" footer={null}>
      <LoginForm lang="en" action={boundLogin} />
    </AuthShell>
  );
}
