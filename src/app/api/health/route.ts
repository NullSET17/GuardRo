import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/health — readiness probe. Reports only booleans; never echoes secret values.
 */
export function GET() {
  const aiKeyPresent = Boolean(process.env.GEMINI_API_KEY?.trim());
  const supabasePresent = Boolean(
    process.env.SUPABASE_URL?.trim() && process.env.SUPABASE_ANON_KEY?.trim(),
  );

  return NextResponse.json(
    {
      status: "ok",
      timestamp: new Date().toISOString(),
      readiness: { aiKeyPresent, supabasePresent },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

