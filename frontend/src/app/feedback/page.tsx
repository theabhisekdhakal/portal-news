import { redirect } from "next/navigation";

export default function LegacyFeedbackRedirect() {
  redirect("/en/feedback");
}
