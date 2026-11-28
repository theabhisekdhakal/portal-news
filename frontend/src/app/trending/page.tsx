import { redirect } from "next/navigation";

export default function LegacyTrendingRedirect() {
  redirect("/en/trending");
}
