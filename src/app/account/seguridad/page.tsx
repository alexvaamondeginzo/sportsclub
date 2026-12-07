import { redirect } from "next/navigation";

/** Two-step verification is gone (7 December 2026): old links land on «Mi cuenta». */
export default function SecurityPage() {
  redirect("/account");
}
