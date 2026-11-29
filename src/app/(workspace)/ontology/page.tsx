import { redirect } from "next/navigation";

export default function OntologyRedirect() {
  redirect("/cases?view=ontology");
}
