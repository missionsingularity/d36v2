import { OntologyWorkspace } from "@/components/ontology-workspace";
import { demoAuditEvents, demoGrievances, demoOffices, demoPeople, demoPensions, demoSources, primaryCase } from "@/lib/demo/data";
import { officialSourcePages } from "@/lib/knowledge/official-sources";
import { buildOntologyModel } from "@/lib/ontology/model";

export default function OntologyPage() {
  const model = buildOntologyModel({
    employees: demoPeople,
    offices: demoOffices,
    cases: demoPensions,
    grievances: demoGrievances,
    documents: demoSources,
    auditEvents: demoAuditEvents,
    officialPages: officialSourcePages,
  });
  return <section className="content"><OntologyWorkspace model={model} initialEntityId={`pension-case:${primaryCase.id}`}/></section>;
}
