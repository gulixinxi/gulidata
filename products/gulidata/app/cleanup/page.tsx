import { permanentRedirect } from "next/navigation";

export default function CleanupRedirectPage() {
  permanentRedirect("/assets/duplicates");
}
