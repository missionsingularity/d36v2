import { describe, expect, it } from "vitest";
import { demoAuditEvents, demoGrievances, demoOffices, demoPeople, demoPensions, demoSources, primaryCase } from "@/lib/demo/data";
import { officialSourcePages } from "@/lib/knowledge/official-sources";
import { buildOntologyModel, getOntologyNeighborhood } from "@/lib/ontology/model";

const model = buildOntologyModel({ employees: demoPeople, offices: demoOffices, cases: demoPensions, grievances: demoGrievances, documents: demoSources, auditEvents: demoAuditEvents, officialPages: officialSourcePages });

describe("ontology model", () => {
  it("builds entities and relationships only from provided records", () => {
    expect(model.entities.some((entity) => entity.id === `pension-case:${primaryCase.id}`)).toBe(true);
    expect(model.entities.filter((entity) => entity.type === "document")).toHaveLength(demoSources.length);
    expect(model.entities.filter((entity) => entity.classification === "official_public_reference")).toHaveLength(officialSourcePages.length);

  });

  it("links the case to its real owner, office and attached source records", () => {
    const caseNode = model.entities.find((entity) => entity.id === `pension-case:${primaryCase.id}`)!;
    const connected = model.relationships.filter((edge) => edge.source === caseNode.id || edge.target === caseNode.id);
    expect(connected.some((edge) => edge.type === "assigned_to")).toBe(true);
    expect(connected.some((edge) => edge.type === "handled_by_office")).toBe(true);
    expect(connected.some((edge) => edge.type === "supported_by")).toBe(true);
  });

  it("keeps an interactive neighborhood within the requested entity limit", () => {
    const neighborhood = getOntologyNeighborhood(model, `pension-case:${primaryCase.id}`, 8);
    expect(neighborhood.entities.length).toBeLessThanOrEqual(8);
    expect(neighborhood.entities.length).toBeGreaterThan(0);
    expect(neighborhood.entities.some((entity) => entity.id === `pension-case:${primaryCase.id}`)).toBe(true);
    expect(neighborhood.relationships.every((edge) => neighborhood.entities.some((entity) => entity.id === edge.source) && neighborhood.entities.some((entity) => entity.id === edge.target))).toBe(true);
  });
});
