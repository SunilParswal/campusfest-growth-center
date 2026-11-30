import { NextRequest, NextResponse } from "next/server";
import { getDb, getTodayIST } from "@/lib/db";
import { computeAnalytics } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET() {
  const analytics = computeAnalytics();
  return NextResponse.json({ campaigns: analytics.campaigns, team_members: analytics.meta.team_members });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const db = getDb();

    const campaignName = String(body.campaign_name || "").trim();
    const channel = String(body.channel || "").trim();
    if (!campaignName || !channel) {
      return NextResponse.json({ error: "campaign_name and channel are required." }, { status: 400 });
    }

    const ownerId = String(body.owner_id || "T03");
    const ownerRow = db.prepare("SELECT owner_name FROM team_members WHERE owner_id = ?").get(ownerId) as { owner_name: string } | undefined;
    const ownerName = ownerRow?.owner_name || String(body.owner_name || "Meera Iyer");

    // Generate next clean Cxx id
    const existing = db.prepare("SELECT campaign_id FROM campaigns").all() as Array<{ campaign_id: string }>;
    let maxNum = 7;
    for (const r of existing) {
      const m = r.campaign_id.match(/^C(\d+)$/);
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    }
    const campaignId = `C${String(maxNum + 1).padStart(2, "0")}`;
    const today = getTodayIST();
    const nowIst = `${today}T09:00:00+05:30`;

    db.prepare(
      `INSERT INTO campaigns (campaign_id, campaign_name, channel, target_audience, objective, owner_id, owner_name, created_at, planned_start_at, planned_end_at, budget_inr, target_registrations, target_visitors, status, strategy_bet, notes, is_custom)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    ).run(
      campaignId,
      campaignName,
      channel,
      String(body.target_audience || "Bengaluru college students"),
      String(body.objective || "Drive verified festival registrations and attendance"),
      ownerId,
      ownerName,
      nowIst,
      String(body.planned_start_at || `${today}T09:00:00+05:30`),
      String(body.planned_end_at || `${today}T20:00:00+05:30`),
      Math.max(0, Math.round(Number(body.budget_inr || 0))),
      Math.max(0, Math.round(Number(body.target_registrations || 0))),
      Math.max(0, Math.round(Number(body.target_visitors || 0))),
      String(body.status || "active"),
      String(body.strategy_bet || ""),
      String(body.notes || "")
    );

    const analytics = computeAnalytics();
    return NextResponse.json({ ok: true, campaign_id: campaignId, analytics }, { status: 201 });
  } catch (err) {
    console.error("POST /api/campaigns error:", err);
    return NextResponse.json({ error: "Failed to create campaign." }, { status: 500 });
  }
}
