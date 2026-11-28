import Link from "next/link";
import { AuthShell } from "@/components/accounts/AuthShell";
import { LoginForm } from "@/components/accounts/LoginForm";
import { googleLoginAction, loginAction } from "@/features/accounts/actions";
import { googleClientId } from "@/lib/config";
import { pickBilingual } from "@/lib/format";
import { editionHref, type Edition } from "@/lib/edition";
import { getSession } from "@/lib/session";
import { NOINDEX } from "@/lib/seo";

export const metadata = { title: "Log in", robots: NOINDEX };

export default async function LoginPage({ params }: { params: Promise<{ edition: Edition }> }) {
  const { edition } = await params;
  const { lang } = await getSession(edition);
  const boundLogin = loginAction.bind(null, edition);
  const clientId = googleClientId();
  const google = clientId ? { clientId, action: googleLoginAction.bind(null, edition) } : undefined;

  return (
    <AuthShell
      scope={edition}
      title={pickBilingual('Welcome back', 'फेरि स्वागत छ', lang)}
      subtitle={pickBilingual('Log in to continue reading', 'पढ्न जारी राख्न लग इन गर्नुहोस्', lang)}
      footer={
        <>
          {pickBilingual('No account?', 'खाता छैन?', lang)}{" "}
          <Link href={editionHref(edition, '/register')} className="font-semibold text-brand hover:underline">
            {pickBilingual('Register', 'दर्ता गर्नुहोस्', lang)}
          </Link>
        </>
      }
    >
      <LoginForm lang={lang} action={boundLogin} google={google} />
    </AuthShell>
  );
}
