import { z } from "zod";
import { getDemoStore, maskPhone, withGuardRO } from "@/lib/guardro-middleware";
import { fail, logServerError, ok } from "@/lib/server/security";
import { getSupabaseAdmin } from "@/lib/server/supabase";

export const dynamic = "force-dynamic";

/**
 * OWNER: Person A (Team Lead & Backend Architect).
 * POST /api/actions/marketing
 * Wrapped by drop-in `withGuardRO("marketing_sms", handler)`.
 * Returns 403 + appends BLOCKED_ACTION when consent is withdrawn or user is erased.
 * Never sends any real SMS.
 */

const CampaignSchema = z.object({
  campaignText: z.string().trim().min(1).max(10_000).optional(),
});

export const POST = withGuardRO("marketing_sms", async ({ userId, body }) => {
  const campaignParsed = CampaignSchema.safeParse({ campaignText: body.campaignText });
  if (!campaignParsed.success) {
    return fail(400, "Invalid campaignText.");
  }

  try {
    const db = getSupabaseAdmin();
    let rawPhone: string | null = null;

    if (db) {
      const { data: userRow, error } = await db
        .from("users")
        .select("phone")
        .eq("id", userId)
        .maybeSingle();

      if (error) {
        logServerError("actions-marketing:phone-read", error);
        return fail(500, "Internal error.");
      }
      rawPhone = userRow && typeof userRow.phone === "string" ? userRow.phone : null;
    } else {
      rawPhone = getDemoStore().users.get(userId)?.phone ?? null;
    }

    return ok({
      sent: true,
      recipientPhone: maskPhone(rawPhone) ?? "masked",
    });
  } catch (err) {
    logServerError("actions-marketing", err);
    return fail(500, "Internal error.");
  }
});
