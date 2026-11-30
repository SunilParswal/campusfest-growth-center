import { NextRequest, NextResponse } from "next/server";
import { getDb, getTodayIST } from "@/lib/db";
import { computeAnalytics } from "@/lib/analytics";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const db = getDb();

    const camp = db.prepare("SELECT * FROM campaigns WHERE campaign_id = ?").get(id) as {
      campaign_id: string;
      campaign_name: string;
      owner_id: string;
      owner_name: string;
    } | undefined;
    if (!camp) {
      return NextResponse.json({ error: `Campaign ${id} not found.` }, { status: 404 });
    }

    const activityDate = String(body.activity_date || getTodayIST()).slice(0, 10);
    const activityId = `MAN-${id}-${Date.now()}`;
    const spend = Math.round(Number(body.marketing_spend_inr || 0));
    const impressions = Math.max(0, Math.round(Number(body.impressions || 0)));
    const clicks = Math.max(0, Math.round(Number(body.clicks || 0)));
    const reach = Math.max(0, Math.round(Number(body.reported_reach || Math.round(impressions * 0.7))));
    const lp = Math.max(0, Math.round(Number(body.landing_page_sessions || Math.round(clicks * 0.78))));
    const regStarts = Math.max(0, Math.round(Number(body.registration_starts || 0)));
    const incLeads = Math.max(0, Math.round(Number(body.incremental_leads || 0)));
    const incRegs = Math.max(0, Math.round(Number(body.incremental_registrations || 0)));
    const incConf = Math.max(0, Math.round(Number(body.incremental_confirmed ?? incRegs)));
    const incVis = Math.max(0, Math.round(Number(body.incremental_visitors || 0)));

    db.prepare(
      `INSERT INTO daily_marketing (activity_id, campaign_id, campaign_name, owner_id, owner_name, activity_date, impressions, clicks, reported_reach, landing_page_sessions, registration_starts, marketing_spend_inr, platform, incremental_leads, incremental_registrations, incremental_confirmed, incremental_visitors, is_manual_entry)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    ).run(
      activityId,
      camp.campaign_id,
      camp.campaign_name,
      camp.owner_id,
      camp.owner_name,
      activityDate,
      impressions,
      clicks,
      reach,
      lp,
      regStarts,
      spend,
      String(body.platform || "manual_performance_log"),
      incLeads,
      incRegs,
      incConf,
      incVis
    );

    return NextResponse.json({ ok: true, activity_id: activityId, analytics: computeAnalytics() }, { status: 201 });
  } catch (err) {
    console.error("POST /api/campaigns/[id]/metrics error:", err);
    return NextResponse.json({ error: "Failed to record performance metrics." }, { status: 500 });
  }
}
