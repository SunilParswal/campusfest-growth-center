import { NextRequest, NextResponse } from "next/server";
import { getDb, getTodayIST } from "@/lib/db";
import { computeAnalytics } from "@/lib/analytics";

export const dynamic = "force-dynamic";

export async function GET() {
  const analytics = computeAnalytics();
  return NextResponse.json({ tasks: analytics.tasks, task_summary: analytics.task_summary });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const db = getDb();

    const title = String(body.title || "").trim();
    if (!title) {
      return NextResponse.json({ error: "Task title is required." }, { status: 400 });
    }

    const ownerId = String(body.owner_id || "T03");
    const ownerRow = db.prepare("SELECT owner_name FROM team_members WHERE owner_id = ?").get(ownerId) as { owner_name: string } | undefined;
    const ownerName = ownerRow?.owner_name || String(body.owner_name || "Meera Iyer");
    const campaignId = body.campaign_id ? String(body.campaign_id) : null;

    if (campaignId) {
      const cExists = db.prepare("SELECT campaign_id FROM campaigns WHERE campaign_id = ?").get(campaignId);
      if (!cExists) return NextResponse.json({ error: `Campaign ${campaignId} not found.` }, { status: 404 });
    }

    const taskId = `TSK-${String(Date.now()).slice(-6)}`;
    const nowIso = new Date().toISOString();
    const deadline = String(body.deadline || getTodayIST()).slice(0, 10);

    db.prepare(
      `INSERT INTO tasks (task_id, title, description, campaign_id, owner_id, owner_name, priority, status, deadline, execution_notes, source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      taskId,
      title,
      String(body.description || ""),
      campaignId,
      ownerId,
      ownerName,
      String(body.priority || "medium"),
      String(body.status || "todo"),
      deadline,
      String(body.execution_notes || ""),
      String(body.source || "manual"),
      nowIso,
      nowIso
    );

    const analytics = computeAnalytics();
    return NextResponse.json({ ok: true, task_id: taskId, tasks: analytics.tasks, task_summary: analytics.task_summary }, { status: 201 });
  } catch (err) {
    console.error("POST /api/tasks error:", err);
    return NextResponse.json({ error: "Failed to create task." }, { status: 500 });
  }
}
