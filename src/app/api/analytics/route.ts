import { NextRequest, NextResponse } from "next/server";
import { computeAnalytics } from "@/lib/analytics";
import { getRuntimeGeminiKey } from "@/lib/db";
import { BENGALURU_MARKET_MODEL } from "@/lib/strategy-data";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const cutoffDate = sp.get("cutoffDate") || "latest";
    const channel = sp.get("channel") || "all";
    const ownerId = sp.get("ownerId") || "all";
    const campaignId = sp.get("campaignId") || "all";

    const data = computeAnalytics({ cutoffDate, channel, ownerId, campaignId });
    return NextResponse.json({
      ...data,
      market_model: BENGALURU_MARKET_MODEL,
      ai_status: {
        has_gemini_key: Boolean(getRuntimeGeminiKey()),
        mode: getRuntimeGeminiKey() ? "gemini_live" : "sql_analyst",
      },
    });
  } catch (err) {
    console.error("GET /api/analytics error:", err);
    return NextResponse.json({ error: "Failed to compute analytics." }, { status: 500 });
  }
}
