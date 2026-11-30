import { NextRequest, NextResponse } from "next/server";
import { executeApprovedProposal, rejectProposal } from "@/lib/analyst-tools";
import { computeAnalytics } from "@/lib/analytics";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const decision = String(body.decision || "");

    if (decision === "approve") {
      const result = executeApprovedProposal(id);
      return NextResponse.json({ ok: true, ...result, analytics: computeAnalytics() });
    }
    if (decision === "reject") {
      const result = rejectProposal(id);
      return NextResponse.json({ ok: true, ...result });
    }
    return NextResponse.json({ error: "decision must be 'approve' or 'reject'." }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to resolve proposal.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
