import Link from "next/link";
import { CasesRegistry } from "@/components/cases-registry";
import { OntologyWorkspace } from "@/components/ontology-workspace";
import { demoAuditEvents, demoGrievances, demoOffices, demoPeople, demoPensions, demoSources, primaryCase } from "@/lib/demo/data";
import { officialSourcePages } from "@/lib/knowledge/official-sources";
import { buildOntologyModel } from "@/lib/ontology/model";

export default async function CasesPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams;
  const showOntology = view === "ontology";
  const model = showOntology ? buildOntologyModel({
    employees: demoPeople,
    offices: demoOffices,
    cases: demoPensions,
    grievances: demoGrievances,
    documents: demoSources,
    auditEvents: demoAuditEvents,
    officialPages: officialSourcePages,
  }) : null;

  return <section className="content">
    <div className="page-heading"><div><div className="eyebrow">Pension & Public Grievances</div><h1>Cases</h1><p className="mt-2 text-sm text-secondary">Review pension records and the connected knowledge model.</p></div><span className="pill">{demoPensions.length} synthetic records</span></div>
    <nav className="case-area-tabs" aria-label="Cases sections">
      <Link href="/cases" aria-current={!showOntology ? "page" : undefined} className={!showOntology ? "selected" : ""}>Case records</Link>
      <Link href="/cases?view=ontology" aria-current={showOntology ? "page" : undefined} className={showOntology ? "selected" : ""}>Ontology</Link>
    </nav>
    {showOntology && model
      ? <OntologyWorkspace model={model} initialEntityId={`pension-case:${primaryCase.id}`}/>
      : <CasesRegistry records={demoPensions}/>}
  </section>;
}
