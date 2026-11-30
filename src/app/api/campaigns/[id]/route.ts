import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { computeAnalytics } from "@/lib/analytics";

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const db = getDb();

    const existing = db.prepare("SELECT * FROM campaigns WHERE campaign_id = ?").get(id) as Record<string, unknown> | undefined;
    if (!existing) {
      return NextResponse.json({ error: `Campaign ${id} not found.` }, { status: 404 });
    }

    const ownerId = String(body.owner_id ?? existing.owner_id);
    const ownerRow = db.prepare("SELECT owner_name FROM team_members WHERE owner_id = ?").get(ownerId) as { owner_name: string } | undefined;
    const ownerName = ownerRow?.owner_name || String(body.owner_name ?? existing.owner_name);

    const nextName = String(body.campaign_name ?? existing.campaign_name).trim();
    if (!nextName) return NextResponse.json({ error: "campaign_name cannot be empty." }, { status: 400 });

    db.exec("BEGIN");
    try {
      db.prepare(
        `UPDATE campaigns
         SET campaign_name = ?, channel = ?, target_audience = ?, objective = ?, owner_id = ?, owner_name = ?,
             planned_start_at = ?, planned_end_at = ?, budget_inr = ?, target_registrations = ?, target_visitors = ?,
             status = ?, strategy_bet = ?, notes = ?
         WHERE campaign_id = ?`
      ).run(
        nextName,
        String(body.channel ?? existing.channel),
        String(body.target_audience ?? existing.target_audience),
        String(body.objective ?? existing.objective),
        ownerId,
        ownerName,
        String(body.planned_start_at ?? existing.planned_start_at),
        String(body.planned_end_at ?? existing.planned_end_at),
        Math.max(0, Math.round(Number(body.budget_inr ?? existing.budget_inr))),
        Math.max(0, Math.round(Number(body.target_registrations ?? existing.target_registrations))),
        Math.max(0, Math.round(Number(body.target_visitors ?? existing.target_visitors))),
        String(body.status ?? existing.status),
        String(body.strategy_bet ?? existing.strategy_bet),
        String(body.notes ?? existing.notes),
        id
      );

      // Keep denormalized display labels synced in daily_marketing
      db.prepare("UPDATE daily_marketing SET campaign_name = ?, owner_id = ?, owner_name = ? WHERE campaign_id = ?").run(
        nextName,
        ownerId,
        ownerName,
        id
      );
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }

    return NextResponse.json({ ok: true, analytics: computeAnalytics() });
  } catch (err) {
    console.error("PATCH /api/campaigns/[id] error:", err);
    return NextResponse.json({ error: "Failed to update campaign." }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const existing = db.prepare("SELECT campaign_id FROM campaigns WHERE campaign_id = ?").get(id);
    if (!existing) {
      return NextResponse.json({ error: `Campaign ${id} not found.` }, { status: 404 });
    }

    db.exec("BEGIN");
    try {
      // Remove campaign-attributed records cleanly so analytics update immediately without orphan drift
      db.prepare("DELETE FROM checkins WHERE campaign_id = ?").run(id);
      db.prepare("DELETE FROM registration_history WHERE campaign_id = ?").run(id);
      db.prepare("DELETE FROM registrations WHERE campaign_id = ?").run(id);
      db.prepare("DELETE FROM interest_engagement WHERE campaign_id = ?").run(id);
      db.prepare("DELETE FROM people WHERE first_campaign_id = ?").run(id);
      db.prepare("UPDATE tasks SET campaign_id = NULL WHERE campaign_id = ?").run(id);
      db.prepare("DELETE FROM daily_marketing WHERE campaign_id = ?").run(id);
      db.prepare("DELETE FROM campaigns WHERE campaign_id = ?").run(id);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }

    return NextResponse.json({ ok: true, analytics: computeAnalytics() });
  } catch (err) {
    console.error("DELETE /api/campaigns/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete campaign." }, { status: 500 });
  }
}
