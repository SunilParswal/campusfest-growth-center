import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { computeAnalytics } from "@/lib/analytics";

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const db = getDb();
    const latest = db.prepare("SELECT * FROM targets ORDER BY effective_at DESC LIMIT 1").get() as {
      id: number;
      identified_external_people_goal: number;
      registration_goal: number;
      unique_external_visitors_goal: number;
      marketing_budget_inr: number;
      target_version: string;
    };

    const nextPeople = Number(body.identified_external_people_goal ?? latest.identified_external_people_goal);
    const nextReg = Number(body.registration_goal ?? latest.registration_goal);
    const nextVisitors = Number(body.unique_external_visitors_goal ?? latest.unique_external_visitors_goal);
    const nextBudget = Number(body.marketing_budget_inr ?? latest.marketing_budget_inr);
    const nextVersion = String(body.target_version ?? latest.target_version);

    if ([nextPeople, nextReg, nextVisitors, nextBudget].some((n) => !Number.isFinite(n) || n < 0)) {
      return NextResponse.json({ error: "Target values must be valid non-negative numbers." }, { status: 400 });
    }

    db.prepare(
      `UPDATE targets SET identified_external_people_goal = ?, registration_goal = ?, unique_external_visitors_goal = ?, marketing_budget_inr = ?, target_version = ? WHERE id = ?`
    ).run(Math.round(nextPeople), Math.round(nextReg), Math.round(nextVisitors), Math.round(nextBudget), nextVersion, latest.id);

    return NextResponse.json({ ok: true, analytics: computeAnalytics() });
  } catch (err) {
    console.error("PATCH /api/targets error:", err);
    return NextResponse.json({ error: "Failed to update targets." }, { status: 500 });
  }
}
