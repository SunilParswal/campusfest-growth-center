import { NextRequest, NextResponse } from "next/server";
import { resetDatabaseToBaseline } from "@/lib/db";
import { computeAnalytics } from "@/lib/analytics";

export async function POST(req: NextRequest) {
  try {
    let preserveChats = true;
    try {
      const body = await req.json();
      if (typeof body?.preserveChats === "boolean") preserveChats = body.preserveChats;
    } catch {
      // optional body
    }
    resetDatabaseToBaseline(preserveChats);
    const analytics = computeAnalytics();
    return NextResponse.json({ ok: true, message: "Database restored to untouched CampusFest 2025 baseline.", analytics });
  } catch (err) {
    console.error("POST /api/reset error:", err);
    return NextResponse.json({ error: "Failed to reset database." }, { status: 500 });
  }
}
