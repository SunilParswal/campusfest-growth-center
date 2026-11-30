import { NextRequest, NextResponse } from "next/server";
import { getDb, getRuntimeGeminiKey, setRuntimeGeminiKey } from "@/lib/db";
import { runGeminiAnalyst } from "@/lib/gemini-analyst";
import { runSqlAnalyst } from "@/lib/sql-analyst";

export const dynamic = "force-dynamic";

function ensureDefaultConversation() {
  const db = getDb();
  let conv = db.prepare("SELECT * FROM ai_conversations ORDER BY updated_at DESC LIMIT 1").get() as {
    conversation_id: string;
    title: string;
  } | undefined;

  if (!conv) {
    const nowIso = new Date().toISOString();
    const id = "CONV-DEFAULT";
    db.prepare("INSERT INTO ai_conversations (conversation_id, title, created_at, updated_at) VALUES (?, ?, ?, ?)").run(
      id,
      "Growth Analyst Session",
      nowIso,
      nowIso
    );
    conv = { conversation_id: id, title: "Growth Analyst Session" };
  }
  return conv;
}

export async function GET(req: NextRequest) {
  try {
    const db = getDb();
    const convIdParam = req.nextUrl.searchParams.get("conversationId");
    const conv = convIdParam
      ? (db.prepare("SELECT * FROM ai_conversations WHERE conversation_id = ?").get(convIdParam) as { conversation_id: string; title: string } | undefined) ||
        ensureDefaultConversation()
      : ensureDefaultConversation();

    const messages = db
      .prepare("SELECT * FROM ai_messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC")
      .all(conv.conversation_id) as Array<{
      message_id: string;
      conversation_id: string;
      role: string;
      content: string;
      metadata_json: string | null;
      created_at: string;
    }>;

    const proposals = db
      .prepare("SELECT * FROM ai_action_proposals WHERE conversation_id = ? ORDER BY created_at DESC, rowid DESC")
      .all(conv.conversation_id) as Array<{
      proposal_id: string;
      conversation_id: string;
      action_type: string;
      title: string;
      description: string;
      payload_json: string;
      rationale: string;
      expected_impact: string;
      status: string;
      created_at: string;
      resolved_at: string | null;
    }>;

    return NextResponse.json({
      conversation: conv,
      messages: messages.map((m) => ({ ...m, metadata: m.metadata_json ? JSON.parse(m.metadata_json) : null })),
      proposals: proposals.map((p) => ({ ...p, payload: JSON.parse(p.payload_json) })),
      ai_status: {
        has_gemini_key: Boolean(getRuntimeGeminiKey()),
        mode: getRuntimeGeminiKey() ? "gemini_live" : "sql_analyst",
      },
    });
  } catch (err) {
    console.error("GET /api/chat error:", err);
    return NextResponse.json({ error: "Failed to load chat session." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Securely update optional runtime Gemini API key in server memory
    if (body.action === "set_api_key") {
      setRuntimeGeminiKey(body.apiKey ? String(body.apiKey) : undefined);
      return NextResponse.json({
        ok: true,
        ai_status: {
          has_gemini_key: Boolean(getRuntimeGeminiKey()),
          mode: getRuntimeGeminiKey() ? "gemini_live" : "sql_analyst",
        },
      });
    }

    if (body.action === "new_conversation") {
      const db = getDb();
      const id = `CONV-${Date.now()}`;
      const nowIso = new Date().toISOString();
      db.prepare("INSERT INTO ai_conversations (conversation_id, title, created_at, updated_at) VALUES (?, ?, ?, ?)").run(
        id,
        String(body.title || "New Analysis Session"),
        nowIso,
        nowIso
      );
      return NextResponse.json({ conversation_id: id });
    }

    const message = String(body.message || "").trim();
    if (!message) {
      return NextResponse.json({ error: "Message is required." }, { status: 400 });
    }

    const cutoffDate = String(body.cutoffDate || "latest");
    const db = getDb();
    const conv = body.conversationId
      ? (db.prepare("SELECT * FROM ai_conversations WHERE conversation_id = ?").get(String(body.conversationId)) as { conversation_id: string } | undefined) ||
        ensureDefaultConversation()
      : ensureDefaultConversation();

    const history = db
      .prepare("SELECT role, content FROM ai_messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC")
      .all(conv.conversation_id) as Array<{ role: string; content: string }>;

    const userMsgId = `MSG-${Date.now()}-U`;
    const userTs = new Date().toISOString();
    db.prepare("INSERT INTO ai_messages (message_id, conversation_id, role, content, metadata_json, created_at) VALUES (?, ?, 'user', ?, NULL, ?)").run(
      userMsgId,
      conv.conversation_id,
      message,
      userTs
    );

    const apiKey = getRuntimeGeminiKey();
    let result: {
      reply: string;
      toolsUsed: string[];
      proposals: Array<Record<string, unknown>>;
      engine: "gemini_live" | "sql_analyst";
      fallbackReason?: string;
    };

    if (apiKey) {
      try {
        result = await runGeminiAnalyst({
          apiKey,
          conversationId: conv.conversation_id,
          history,
          userMessage: message,
          cutoffDate,
        });
      } catch (gemErr) {
        const msg = gemErr instanceof Error ? gemErr.message : String(gemErr);
        const sqlRes = runSqlAnalyst({
          conversationId: conv.conversation_id,
          history,
          userMessage: message,
          cutoffDate,
        });
        result = {
          ...sqlRes,
          reply: `${sqlRes.reply}\n\n> *Note: Gemini API call encountered an error (${msg}), so this answer was generated using the live SQL Analytical Engine instead.*`,
          fallbackReason: msg,
        };
      }
    } else {
      result = runSqlAnalyst({
        conversationId: conv.conversation_id,
        history,
        userMessage: message,
        cutoffDate,
      });
    }

    const botMsgId = `MSG-${Date.now()}-A`;
    const botTs = new Date().toISOString();
    db.prepare(
      "INSERT INTO ai_messages (message_id, conversation_id, role, content, metadata_json, created_at) VALUES (?, ?, 'assistant', ?, ?, ?)"
    ).run(
      botMsgId,
      conv.conversation_id,
      result.reply,
      JSON.stringify({ toolsUsed: result.toolsUsed, engine: result.engine, fallbackReason: result.fallbackReason }),
      botTs
    );
    db.prepare("UPDATE ai_conversations SET updated_at = ? WHERE conversation_id = ?").run(botTs, conv.conversation_id);

    const proposals = db
      .prepare("SELECT * FROM ai_action_proposals WHERE conversation_id = ? ORDER BY created_at DESC, rowid DESC")
      .all(conv.conversation_id) as Array<{
      proposal_id: string;
      conversation_id: string;
      action_type: string;
      title: string;
      description: string;
      payload_json: string;
      rationale: string;
      expected_impact: string;
      status: string;
      created_at: string;
      resolved_at: string | null;
    }>;

    return NextResponse.json({
      conversation_id: conv.conversation_id,
      reply: result.reply,
      engine: result.engine,
      toolsUsed: result.toolsUsed,
      proposals: proposals.map((p) => ({ ...p, payload: JSON.parse(p.payload_json) })),
    });
  } catch (err) {
    console.error("POST /api/chat error:", err);
    return NextResponse.json({ error: "Failed to process AI analyst request." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const db = getDb();
  const convId = req.nextUrl.searchParams.get("conversationId");
  if (convId) {
    db.prepare("DELETE FROM ai_action_proposals WHERE conversation_id = ?").run(convId);
    db.prepare("DELETE FROM ai_messages WHERE conversation_id = ?").run(convId);
  }
  return NextResponse.json({ ok: true });
}
