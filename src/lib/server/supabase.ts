import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * OWNER: Person A. Privileged Supabase client — server-only (import "server-only" makes any
 * client-bundle import a build error). Returns null when env is missing so routes can fall back
 * to the Stage Demo snapshot instead of crashing.
 */

export const STORAGE_BUCKET = "user-artifacts";

let cached: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient | null {
  if (cached) return cached;
  const url = process.env.SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return null;
  cached = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cached;
}

