import { redirect } from "next/navigation";

export default async function LegacyCalendarDayRedirect({ params }: { params: Promise<{ bsDate: string }> }) {
  const { bsDate } = await params;
  redirect(`/en/calendar/${bsDate}`);
}
