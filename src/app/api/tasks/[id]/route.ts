import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { computeAnalytics } from "@/lib/analytics";

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const db = getDb();

    const existing = db.prepare("SELECT * FROM tasks WHERE task_id = ?").get(id) as Record<string, unknown> | undefined;
    if (!existing) {
      return NextResponse.json({ error: `Task ${id} not found.` }, { status: 404 });
    }

    const ownerId = String(body.owner_id ?? existing.owner_id);
    const ownerRow = db.prepare("SELECT owner_name FROM team_members WHERE owner_id = ?").get(ownerId) as { owner_name: string } | undefined;
    const ownerName = ownerRow?.owner_name || String(body.owner_name ?? existing.owner_name);

    const campaignId = body.campaign_id === undefined ? (existing.campaign_id as string | null) : body.campaign_id ? String(body.campaign_id) : null;

    db.prepare(
      `UPDATE tasks
       SET title = ?, description = ?, campaign_id = ?, owner_id = ?, owner_name = ?,
           priority = ?, status = ?, deadline = ?, execution_notes = ?, updated_at = ?
       WHERE task_id = ?`
    ).run(
      String(body.title ?? existing.title),
      String(body.description ?? existing.description),
      campaignId,
      ownerId,
      ownerName,
      String(body.priority ?? existing.priority),
      String(body.status ?? existing.status),
      String(body.deadline ?? existing.deadline).slice(0, 10),
      String(body.execution_notes ?? existing.execution_notes),
      new Date().toISOString(),
      id
    );

    const analytics = computeAnalytics();
    return NextResponse.json({ ok: true, tasks: analytics.tasks, task_summary: analytics.task_summary });
  } catch (err) {
    console.error("PATCH /api/tasks/[id] error:", err);
    return NextResponse.json({ error: "Failed to update task." }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const existing = db.prepare("SELECT task_id FROM tasks WHERE task_id = ?").get(id);
    if (!existing) {
      return NextResponse.json({ error: `Task ${id} not found.` }, { status: 404 });
    }
    db.prepare("DELETE FROM tasks WHERE task_id = ?").run(id);
    const analytics = computeAnalytics();
    return NextResponse.json({ ok: true, tasks: analytics.tasks, task_summary: analytics.task_summary });
  } catch (err) {
    console.error("DELETE /api/tasks/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete task." }, { status: 500 });
  }
}
