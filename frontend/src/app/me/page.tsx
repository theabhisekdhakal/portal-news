import { redirect } from "next/navigation";

export default function LegacyMeRedirect() {
  redirect("/en/me");
}
