import { permanentRedirect } from "next/navigation";

export default function SimilarImagesRedirectPage() {
  permanentRedirect("/assets/duplicates");
}
