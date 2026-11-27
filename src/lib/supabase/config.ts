export type SupabaseSchema = "public" | "d36_dev";

export function resolveSupabaseSchema(appEnv?: string, dbSchema?: string): SupabaseSchema {
  const schema = dbSchema ?? "public";
  if (appEnv === "development") {
    if (schema !== "d36_dev") {
      throw new Error("Development deployments must set DB_SCHEMA=d36_dev.");
    }
    return "d36_dev";
  }
  if (schema !== "public") {
    throw new Error("Only development deployments may use a non-public database schema.");
  }
  return "public";
}

export function getSupabaseSchema(): SupabaseSchema {
  return resolveSupabaseSchema(
    process.env.NEXT_PUBLIC_APP_ENV ?? process.env.APP_ENV,
    process.env.NEXT_PUBLIC_DB_SCHEMA ?? process.env.DB_SCHEMA,
  );
}

export function getSupabaseConfig() {
  const schema = getSupabaseSchema();
  // The shared project's publishable key can also address production `public`.
  // Until a dedicated, restricted development database connection is provisioned,
  // fail closed instead of reusing those credentials for preview data access.
  if (schema === "d36_dev") return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? { url, key, schema } : null;
}
