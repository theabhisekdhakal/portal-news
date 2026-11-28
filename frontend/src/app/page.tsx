import { redirect } from "next/navigation";

// English is the primary edition — Nepali lives at /np (CLAUDE.md pasted-content Phase 2).
export default function RootPage() {
  redirect("/en");
}
