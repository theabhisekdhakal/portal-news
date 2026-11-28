import { redirect } from "next/navigation";

export default async function LegacyRashifalSignRedirect({ params }: { params: Promise<{ sign: string }> }) {
  const { sign } = await params;
  redirect(`/en/rashifal/${sign}`);
}
