import { afterEach, describe, expect, it, vi } from "vitest";
import { getSupabaseConfig, resolveSupabaseSchema } from "./config";

afterEach(() => vi.unstubAllEnvs());

describe("Supabase environment isolation", () => {
  it("requires the development schema in development mode", () => {
    expect(() => resolveSupabaseSchema("development", undefined)).toThrow("DB_SCHEMA=d36_dev");
    expect(resolveSupabaseSchema("development", "d36_dev")).toBe("d36_dev");
  });

  it("rejects non-development use of the development schema", () => {
    expect(() => resolveSupabaseSchema("production", "d36_dev")).toThrow("Only development deployments");
    expect(() => resolveSupabaseSchema("preview", "d36_dev")).toThrow("Only development deployments");
  });

  it("does not reuse shared production publishable credentials in development", () => {
    vi.stubEnv("APP_ENV", "development");
    vi.stubEnv("DB_SCHEMA", "d36_dev");
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_DB_SCHEMA", "d36_dev");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://production.example.invalid");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "production-publishable-key");

    expect(getSupabaseConfig()).toBeNull();
  });

  it("keeps existing production deployments on public", () => {
    vi.stubEnv("APP_ENV", "production");
    vi.stubEnv("DB_SCHEMA", "public");
    vi.stubEnv("NEXT_PUBLIC_APP_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_DB_SCHEMA", "public");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://production.example.invalid");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "production-publishable-key");

    expect(getSupabaseConfig()).toEqual({
      url: "https://production.example.invalid",
      key: "production-publishable-key",
      schema: "public",
    });
  });
});
