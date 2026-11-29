import type { DemoAudit, DemoGrievance, DemoPerson, DemoPension, DemoSource } from "@/lib/demo/data";

export type OntologyEntityType = "employee" | "department" | "office" | "district" | "pensioner" | "pension_case" | "grievance_case" | "document" | "official_reference" | "audit_event";

export type OntologyEntity = {
  id: string;
  type: OntologyEntityType;
  label: string;
  description: string;
  classification: "synthetic_training" | "official_public_reference";
  route?: string;
  details: Array<{ label: string; value: string }>;
};

export type OntologyRelationship = {
  id: string;
  source: string;
  target: string;
  type: string;
  label: string;
};

export type OntologyModel = { entities: OntologyEntity[]; relationships: OntologyRelationship[] };

type Office = { id: string; name: string; location: string; parent_id: string | null };
type OfficialPage = { id: string; title: string; source_url: string; issuing_authority: string; page_reviewed_date: string; passages: ReadonlyArray<{ section: string; text: string }> };

export function buildOntologyModel(input: {
  employees: DemoPerson[];
  offices: Office[];
  cases: DemoPension[];
  grievances: DemoGrievance[];
  documents: DemoSource[];
  auditEvents: DemoAudit[];
  officialPages: readonly OfficialPage[];
}): OntologyModel {
  const entities = new Map<string, OntologyEntity>();
  const relationships = new Map<string, OntologyRelationship>();
  const addEntity = (entity: OntologyEntity) => entities.set(entity.id, entity);
  const addRelationship = (source: string, target: string, type: string, label: string) => {
    if (!entities.has(source) || !entities.has(target)) return;
    const id = `${source}|${type}|${target}`;
    relationships.set(id, { id, source, target, type, label });
  };

  for (const office of input.offices) addEntity({
    id: `office:${office.id}`, type: "office", label: office.name, description: office.location,
    classification: "synthetic_training", route: "/people", details: [{ label: "Office ID", value: office.id }, { label: "Location", value: office.location }],
  });
  for (const office of input.offices) if (office.parent_id) addRelationship(`office:${office.id}`, `office:${office.parent_id}`, "reports_to", "reports to");

  for (const employee of input.employees) addEntity({
    id: `employee:${employee.id}`, type: "employee", label: employee.name, description: `${employee.designation} · ${employee.role.replaceAll("_", " ")}`,
    classification: "synthetic_training", route: "/people", details: [{ label: "Employee ID", value: employee.id }, { label: "Designation", value: employee.designation }, { label: "Role", value: employee.role.replaceAll("_", " ") }],
  });
  for (const employee of input.employees) {
    addRelationship(`employee:${employee.id}`, `office:${employee.office_id}`, "works_at", "works at");
    if (employee.manager_id) addRelationship(`employee:${employee.id}`, `employee:${employee.manager_id}`, "reports_to", "reports to");
  }

  const departments = [...new Set(input.cases.map((record) => record.department).filter(Boolean))].sort();
  for (const department of departments) addEntity({
    id: `department:${department}`, type: "department", label: department, description: "Department recorded in synthetic pension case records.",
    classification: "synthetic_training", route: "/cases", details: [{ label: "Recorded department", value: department }],
  });

  const officeById = new Map(input.offices.map((office) => [office.id, office]));
  const casesById = new Map<string, DemoPension>();
  for (const record of input.cases) {
    casesById.set(record.id, record);
    if (record.case_id) casesById.set(record.case_id, record);
    const entityId = `pension-case:${record.id}`;
    const pensionerId = `pensioner:${record.id}`;
    addEntity({
      id: pensionerId, type: "pensioner", label: record.pensioner_name, description: "Pensioner name from a synthetic training record.",
      classification: "synthetic_training", route: `/cases/${encodeURIComponent(record.case_id ?? record.id)}`,
      details: [{ label: "Name", value: record.pensioner_name }, { label: "Case reference", value: record.case_id ?? record.id }],
    });
    addEntity({
      id: entityId, type: "pension_case", label: `Pension case ${record.case_id ?? record.id}`, description: `${record.department} · ${record.district} · ${record.stage.replaceAll("_", " ")}`,
      classification: "synthetic_training", route: `/cases/${encodeURIComponent(record.case_id ?? record.id)}`,
      details: [
        { label: "Case ID", value: record.case_id ?? record.id }, { label: "Stage", value: record.stage.replaceAll("_", " ") },
        { label: "Issue", value: record.issue?.replaceAll("_", " ") ?? "No issue recorded" }, { label: "Case state", value: record.unresolved ? "Unresolved in training record" : "No unresolved flag in training record" },
      ],
    });
    const districtId = `district:${record.district}`;
    addEntity({ id: districtId, type: "district", label: record.district, description: "District recorded in synthetic pension case records.", classification: "synthetic_training", route: "/cases", details: [{ label: "District", value: record.district }] });
    addRelationship(pensionerId, entityId, "has_case", "has pension case");
    addRelationship(entityId, `office:${record.office_id}`, "handled_by_office", "handled by office");
    addRelationship(entityId, districtId, "in_district", "in district");
    addRelationship(entityId, `department:${record.department}`, "under_department", "under department");
    addRelationship(entityId, `employee:${record.owner_id}`, "assigned_to", "assigned to officer");
    const office = officeById.get(record.office_id);
    if (office?.parent_id) addRelationship(`office:${record.office_id}`, `office:${office.parent_id}`, "reports_to", "reports to");
  }

  for (const source of input.documents) addEntity({
    id: `document:${source.id}`, type: "document", label: source.title, description: source.logical_location,
    classification: "synthetic_training", route: `/documents/${encodeURIComponent(source.id)}`,
    details: [{ label: "Source ID", value: source.id }, { label: "Location", value: source.logical_location }, { label: "Version", value: String(source.version) }, { label: "Classification", value: "Synthetic training" }],
  });
  for (const source of input.documents) {
    const caseRecord = source.proposal_id ? casesById.get(source.proposal_id) : undefined;
    if (caseRecord) addRelationship(`pension-case:${caseRecord.id}`, `document:${source.id}`, "supported_by", "supported by");
  }

  for (const grievance of input.grievances) {
    const entityId = `grievance:${grievance.id}`;
    addEntity({
      id: entityId, type: "grievance_case", label: `Grievance ${grievance.id}`, description: `${grievance.status} · received ${grievance.received || "date not recorded"}`,
      classification: "synthetic_training", route: `/grievances/${encodeURIComponent(grievance.id)}`,
      details: [{ label: "Grievance ID", value: grievance.id }, { label: "Status", value: grievance.status }, { label: "Received", value: grievance.received || "Not recorded" }, { label: "Outcome", value: grievance.outcome_verified ? "Verified in record" : "Not verified in record" }],
    });
    const caseRecord = grievance.case_id ? casesById.get(grievance.case_id) : undefined;
    if (caseRecord) addRelationship(entityId, `pension-case:${caseRecord.id}`, "related_to", "related to pension case");
    addRelationship(entityId, `employee:${grievance.owner_id}`, "assigned_to", "assigned to officer");
  }

  for (const page of input.officialPages) {
    addEntity({
      id: `official-reference:${page.id}`, type: "official_reference", label: page.title, description: page.issuing_authority,
      classification: "official_public_reference", route: page.source_url,
      details: [{ label: "Issuing authority", value: page.issuing_authority }, { label: "Page reviewed", value: page.page_reviewed_date }, { label: "Indexed passages", value: String(page.passages.length) }],
    });
  }

  for (const event of input.auditEvents) {
    const entityId = `audit:${event.id}`;
    addEntity({
      id: entityId, type: "audit_event", label: event.action.replaceAll("_", " "), description: `${event.timestamp} · ${event.decision}`,
      classification: "synthetic_training", route: "/logs", details: [{ label: "Event ID", value: event.id }, { label: "Recorded time", value: event.timestamp }, { label: "Decision", value: event.decision }],
    });
    addRelationship(entityId, `employee:${event.actor_id}`, "recorded_by", "recorded by");
    const relatedCase = event.proposal_id ? casesById.get(event.proposal_id) : undefined;
    if (relatedCase) addRelationship(entityId, `pension-case:${relatedCase.id}`, "about_case", "about case");
  }

  return { entities: [...entities.values()], relationships: [...relationships.values()] };
}

export function getOntologyNeighborhood(model: OntologyModel, centerId: string, maxEntities = 32) {
  const center = model.entities.find((entity) => entity.id === centerId) ?? model.entities[0];
  if (!center) return { entities: [], relationships: [] };
  const adjacent = model.relationships.filter((item) => item.source === center.id || item.target === center.id);
  const neighborIds = adjacent.map((item) => item.source === center.id ? item.target : item.source);
  const includedIds = new Set([center.id, ...neighborIds.slice(0, Math.max(0, maxEntities - 1))]);
  return {
    entities: model.entities.filter((entity) => includedIds.has(entity.id)),
    relationships: model.relationships.filter((item) => includedIds.has(item.source) && includedIds.has(item.target)),
  };
}
