import { describe, expect, it } from "vitest";
import { searchOfficialSources } from "./official-sources";
import { executeAssistantTool, localSearchAnswer } from "@/lib/agent/tools";

describe("reviewed Government of Assam public sources", () => {
  it("ranks relevant PPG passages and preserves official citation URLs", () => {
    const results = searchOfficialSources("who handles pension policy and retirement benefits", 3);
    expect(results[0]?.document_id).toBe("GOV-ASSAM-PPG-WHAT-WE-DO");
    expect(results[0]?.passage).toContain("nodal department for formulation of policies");
    expect(results[0]?.source_url).toBe("https://ppg.assam.gov.in/about-us/what-we-do");
    expect(results.every((item) => item.document_id.startsWith("GOV-ASSAM-"))).toBe(true);
  });

  it("exposes the public reference search as a validated assistant tool", () => {
    const result = executeAssistantTool("search_official_documents", { query: "citizen grievance redressal" });
    expect(result.ok).toBe(true);
    expect(result.output.data_source).toBe("official_government_pages");
    expect(result.output.ranking).toContain("BM25");
    expect(result.citations[0]?.source_url).toContain("ppg.assam.gov.in");
  });

  it("keeps official public pages separate from synthetic records in offline answers", () => {
    const answer = localSearchAnswer("What is PPG responsible for in pension cases?");
    expect(answer.answer).toContain("Official Government of Assam references");
    expect(answer.citations.some((citation) => citation.source_url?.includes("ppg.assam.gov.in"))).toBe(true);
    expect(answer.answer).toContain("separate from synthetic case data");
  });
});
