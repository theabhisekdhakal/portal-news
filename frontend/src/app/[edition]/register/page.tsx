import Link from "next/link";
import { AuthShell } from "@/components/accounts/AuthShell";
import { RegisterForm } from "@/components/accounts/RegisterForm";
import { googleLoginAction, registerAction } from "@/features/accounts/actions";
import { googleClientId } from "@/lib/config";
import { pickBilingual } from "@/lib/format";
import { editionHref, type Edition } from "@/lib/edition";
import { getSession } from "@/lib/session";
import { NOINDEX } from "@/lib/seo";

export const metadata = { title: "Create account", robots: NOINDEX };

export default async function RegisterPage({ params }: { params: Promise<{ edition: Edition }> }) {
  const { edition } = await params;
  const { lang } = await getSession(edition);
  const boundRegister = registerAction.bind(null, edition);
  const clientId = googleClientId();
  const google = clientId ? { clientId, action: googleLoginAction.bind(null, edition) } : undefined;

  return (
    <AuthShell
      scope={edition}
      footer={
        <>
          {pickBilingual('Already have an account?', 'पहिले नै खाता छ?', lang)}{" "}
          <Link href={editionHref(edition, '/login')} className="font-semibold text-brand hover:underline">
            {pickBilingual('Log in', 'लग इन', lang)}
          </Link>
        </>
      }
    >
      <RegisterForm lang={lang} action={boundRegister} google={google} />
    </AuthShell>
  );
}
