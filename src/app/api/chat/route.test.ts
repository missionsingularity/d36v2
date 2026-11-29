import { afterEach, describe, expect, it, vi } from "vitest";
import { backlogRequestArguments, isRetryableGeminiError, mergeCitations, POST } from "./route";

afterEach(() => vi.unstubAllEnvs());

describe("chat reliability helpers", () => {
  it("keeps distinct passages and record references while dropping exact duplicate citations", () => {
    const first = { document_id: "DOC-1", source_type: "document" as const, title: "Service Book", version: 1, section: "Page 2", passage: "Appointment on 1 December." };
    const second = { ...first, section: "Page 4", passage: "Leave recorded in 2004." };
    const caseReference = { ...first, document_id: "CASE-1", source_type: "pension_case" as const, title: "Pension case CASE-1", route: "/cases/CASE-1" };
    const merged = mergeCitations([first], [first, second, caseReference]);

    expect(merged).toHaveLength(3);
    expect(merged.map((citation) => citation.section)).toEqual(["Page 2", "Page 4", "Page 2"]);
  });

  it("limits an ordinary backlog answer while preserving district scope", () => {
    expect(backlogRequestArguments("How many unresolved pension cases are in Nalbari district?")).toEqual({
      district: "Nalbari", unresolved_only: true, page: 1, page_size: 30,
    });
  });

  it("allows a bounded full record list when requested", () => {
    expect(backlogRequestArguments("List all unresolved pension cases")).toEqual({
      unresolved_only: true, page: 1, page_size: 100,
    });
  });

  it("retries transient capacity failures, not permanent request failures", () => {
    expect(isRetryableGeminiError(new Error("503 UNAVAILABLE: high demand"))).toBe(true);
    expect(isRetryableGeminiError(new Error("400 INVALID_ARGUMENT"))).toBe(false);
  });

  it("returns cited synthetic record search when Gemini is not configured", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    const response = await POST(new Request("http://localhost/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: "Why has Pranab Kumar Deka not received his pension?" }),
    }));
    const stream = await response.text();
    const event = stream.split("event: response\ndata: ").at(-1)?.trim();
    const message = JSON.parse(event ?? "{}") as { body?: { answer?: string; service?: string; citations?: Array<{ source_url?: string }>; operational_execution?: boolean; data_sources?: string[] } };

    expect(response.headers.get("content-type")).toContain("text/event-stream");
    expect(message.body?.answer).toContain("388 months");
    expect(message.body?.answer).toContain("382 months");
    expect(message.body?.citations?.length).toBeGreaterThan(0);
    expect(message.body?.service).toBe("offline-search");
    expect(message.body?.data_sources).toContain("synthetic training records");
    expect(message.body?.data_sources).toContain("official Government of Assam reference pages");
    expect(message.body?.citations?.some((citation) => citation.source_url?.includes("ppg.assam.gov.in"))).toBe(true);
    expect(message.body?.operational_execution).toBe(false);
  });
});
