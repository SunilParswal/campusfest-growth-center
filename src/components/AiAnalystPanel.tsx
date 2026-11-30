"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bot,
  Check,
  Database,
  KeyRound,
  RotateCcw,
  Send,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import type { ActionProposal, ChatMessage } from "./types";

interface Props {
  cutoffDate: string;
  aiMode: "gemini_live" | "sql_analyst";
  hasGeminiKey: boolean;
  externalPrompt: { text: string; id: number } | null;
  onDataMutated: () => Promise<void>;
}

const QUICK_PROMPTS = [
  "Why are we behind our growth target?",
  "Which campaign is generating the best results?",
  "Which campaign should receive an additional ₹50,000?",
  "What happens if our conversion rate improves by 10%?",
  "Which campaigns are consuming budget without delivering results?",
  "What are the three most important actions for the team this week?",
  "Create a task to improve the weakest-performing campaign.",
  "What is the attendee age and gender breakdown?",
];

function renderFormattedText(content: string) {
  const lines = content.split("\n");
  const blocks: React.ReactNode[] = [];
  let i = 0;

  const formatInline = (text: string) => {
    const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return parts.map((p, idx) => {
      if (p.startsWith("**") && p.endsWith("**")) {
        return <strong key={idx} className="font-semibold text-slate-900">{p.slice(2, -2)}</strong>;
      }
      if (p.startsWith("`") && p.endsWith("`")) {
        return <code key={idx} className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] text-slate-800">{p.slice(1, -1)}</code>;
      }
      return <React.Fragment key={idx}>{p}</React.Fragment>;
    });
  };

  while (i < lines.length) {
    const line = lines[i];
    // Markdown table block
    if (line.trim().startsWith("|") && i + 1 < lines.length && lines[i + 1].trim().startsWith("|")) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        tableLines.push(lines[i]);
        i++;
      }
      const parseRow = (row: string) =>
        row
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => c.trim());
      const headers = parseRow(tableLines[0]);
      const rows = tableLines.slice(2).map(parseRow);
      blocks.push(
        <div key={`tbl-${i}`} className="my-2 overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-[11px]">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {headers.map((h, hi) => (
                  <th key={hi} className="px-2 py-1.5 font-semibold text-slate-700 whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r, ri) => (
                <tr key={ri}>
                  {r.map((cell, ci) => (
                    <td key={ci} className="px-2 py-1 text-slate-700 whitespace-nowrap">
                      {formatInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (line.trim() === "") {
      blocks.push(<div key={`sp-${i}`} className="h-1.5" />);
    } else if (line.trim().startsWith("- ") || line.trim().startsWith("* ")) {
      blocks.push(
        <div key={`li-${i}`} className="flex gap-1.5 pl-1 text-xs leading-relaxed text-slate-700">
          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-slate-400" />
          <span>{formatInline(line.trim().slice(2))}</span>
        </div>
      );
    } else if (/^\d+\.\s/.test(line.trim())) {
      const m = line.trim().match(/^(\d+\.)\s(.*)$/);
      blocks.push(
        <div key={`ol-${i}`} className="flex gap-1.5 pl-1 text-xs leading-relaxed text-slate-700">
          <span className="font-semibold text-slate-900 shrink-0">{m?.[1]}</span>
          <span>{formatInline(m?.[2] || "")}</span>
        </div>
      );
    } else {
      blocks.push(
        <p key={`p-${i}`} className="text-xs leading-relaxed text-slate-700">
          {formatInline(line)}
        </p>
      );
    }
    i++;
  }

  return <div className="space-y-1">{blocks}</div>;
}

export default function AiAnalystPanel({ cutoffDate, aiMode, hasGeminiKey, externalPrompt, onDataMutated }: Props) {
  const [conversationId, setConversationId] = useState<string>("CONV-DEFAULT");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [proposals, setProposals] = useState<ActionProposal[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [engineStatus, setEngineStatus] = useState({ mode: aiMode, hasKey: hasGeminiKey });
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const loadChat = async (convId?: string) => {
    const url = convId ? `/api/chat?conversationId=${encodeURIComponent(convId)}` : "/api/chat";
    const res = await fetch(url);
    if (!res.ok) return;
    const json = await res.json();
    setConversationId(json.conversation.conversation_id);
    setMessages(json.messages || []);
    setProposals(json.proposals || []);
    if (json.ai_status) {
      setEngineStatus({ mode: json.ai_status.mode, hasKey: json.ai_status.has_gemini_key });
    }
  };

  useEffect(() => {
    loadChat();
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, proposals, loading]);

  const sendMessage = async (textToSend: string) => {
    const clean = textToSend.trim();
    if (!clean || loading) return;
    setInput("");
    const optimisticUser: ChatMessage = {
      message_id: `tmp-${Date.now()}`,
      role: "user",
      content: clean,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, message: clean, cutoffDate }),
      });
      const json = await res.json();
      if (res.ok) {
        await loadChat(json.conversation_id || conversationId);
      } else {
        setMessages((prev) => [
          ...prev,
          { message_id: `err-${Date.now()}`, role: "assistant", content: `Error: ${json.error || "Request failed."}`, created_at: new Date().toISOString() },
        ]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (externalPrompt && externalPrompt.text) {
      sendMessage(externalPrompt.text);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalPrompt?.id]);

  const handleProposalDecision = async (proposalId: string, decision: "approve" | "reject") => {
    setResolvingId(proposalId);
    try {
      const res = await fetch(`/api/proposals/${proposalId}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      if (res.ok) {
        await loadChat(conversationId);
        await onDataMutated();
      }
    } finally {
      setResolvingId(null);
    }
  };

  const handleSaveKey = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_api_key", apiKey: apiKeyInput }),
    });
    const json = await res.json();
    if (res.ok && json.ai_status) {
      setEngineStatus({ mode: json.ai_status.mode, hasKey: json.ai_status.has_gemini_key });
      setApiKeyInput("");
      setShowKeyModal(false);
    }
  };

  const clearHistory = async () => {
    await fetch(`/api/chat?conversationId=${encodeURIComponent(conversationId)}`, { method: "DELETE" });
    await loadChat(conversationId);
  };

  const pendingProposals = proposals.filter((p) => p.status === "pending");

  return (
    <div className="flex h-full flex-col rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
      {/* Analyst Header */}
      <div className="border-b border-slate-200 bg-slate-50/80 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-xs font-bold text-slate-900">Embedded AI Growth Analyst</h2>
              <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
                <Database className="h-2.5 w-2.5 text-emerald-600" />
                <span>
                  {engineStatus.hasKey ? "Gemini 2.5 Flash + Live SQLite Tools" : "Live SQL Analytical Engine"} · Cutoff: {cutoffDate}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setShowKeyModal((v) => !v)}
              title="Configure optional Gemini API Key"
              className={`rounded-md border px-2 py-1 text-[10px] font-semibold flex items-center gap-1 ${
                engineStatus.hasKey
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <KeyRound className="h-3 w-3" />
              {engineStatus.hasKey ? "Gemini On" : "API Key"}
            </button>
            <button
              onClick={clearHistory}
              title="Clear conversation"
              className="rounded-md border border-slate-200 bg-white p-1 text-slate-500 hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {showKeyModal && (
          <form onSubmit={handleSaveKey} className="mt-2.5 flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-2">
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder={engineStatus.hasKey ? "Enter new key or leave blank to clear" : "Optional GEMINI_API_KEY (server-memory only)"}
              className="flex-1 text-xs text-slate-800 outline-none"
            />
            <button type="submit" className="rounded bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white">
              Save
            </button>
            <button type="button" onClick={() => setShowKeyModal(false)} className="text-slate-400 hover:text-slate-600">
              <X className="h-3.5 w-3.5" />
            </button>
          </form>
        )}
      </div>

      {/* Messages Feed */}
      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4 min-h-[320px] max-h-[calc(100vh-280px)]">
        {messages.length === 0 && (
          <div className="space-y-3">
            <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3 text-xs text-slate-700">
              <div className="flex items-center gap-1.5 font-semibold text-blue-900">
                <Sparkles className="h-3.5 w-3.5 text-blue-600" /> Ready to Query Live Database
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
                I read live SQLite records (campaigns, spend, funnel stages, check-ins, and tasks). Ask diagnostic questions, run what-if math, test missing-data boundaries, or ask me to propose tasks & budget shifts.
              </p>
            </div>
            <div>
              <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Try Evaluation Prompts</div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp}
                    onClick={() => sendMessage(qp)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-[11px] font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50/60 transition-colors"
                  >
                    {qp}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {messages.map((m) => (
          <div key={m.message_id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[94%] rounded-xl px-3.5 py-2.5 ${
                m.role === "user"
                  ? "bg-slate-900 text-white text-xs"
                  : "border border-slate-200 bg-slate-50/70 text-slate-800"
              }`}
            >
              {m.role === "user" ? (
                <p className="text-xs leading-relaxed">{m.content}</p>
              ) : (
                <>
                  {renderFormattedText(m.content)}
                  {m.metadata?.toolsUsed && m.metadata.toolsUsed.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1 border-t border-slate-200/80 pt-1.5">
                      <span className="text-[9px] font-semibold uppercase text-slate-400">SQL Tools:</span>
                      {m.metadata.toolsUsed.map((t) => (
                        <span key={t} className="rounded bg-white border border-slate-200 px-1.5 py-0.5 font-mono text-[9px] text-slate-600">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        ))}

        {/* Pending Action Proposals requiring User Confirmation */}
        {pendingProposals.map((p) => (
          <div key={p.proposal_id} className="rounded-xl border-2 border-blue-200 bg-blue-50/50 p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded bg-blue-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                Pending Confirmation
              </span>
              <span className="font-mono text-[10px] text-slate-500">{p.proposal_id}</span>
            </div>
            <h4 className="mt-2 text-xs font-bold text-slate-900">{p.title}</h4>
            <p className="mt-1 text-[11px] text-slate-700">{p.description}</p>
            <div className="mt-2 rounded bg-white/80 p-2 text-[11px] text-slate-600 space-y-0.5 border border-blue-100">
              <div><strong>Rationale:</strong> {p.rationale}</div>
              <div><strong>Expected Impact:</strong> {p.expected_impact}</div>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <button
                disabled={resolvingId === p.proposal_id}
                onClick={() => handleProposalDecision(p.proposal_id, "approve")}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Check className="h-3.5 w-3.5" />
                {resolvingId === p.proposal_id ? "Applying..." : "Approve & Execute"}
              </button>
              <button
                disabled={resolvingId === p.proposal_id}
                onClick={() => handleProposalDecision(p.proposal_id, "reject")}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <XCircle className="h-3.5 w-3.5" /> Reject
              </button>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-500">
            <div className="h-2 w-2 animate-ping rounded-full bg-blue-600" />
            Querying live database & computing analysis...
          </div>
        )}
      </div>

      {/* Quick Chips when chat already started */}
      {messages.length > 0 && (
        <div className="border-t border-slate-100 bg-slate-50/50 px-3 py-1.5 flex gap-1.5 overflow-x-auto">
          {QUICK_PROMPTS.slice(0, 5).map((qp) => (
            <button
              key={qp}
              onClick={() => sendMessage(qp)}
              className="shrink-0 rounded-md border border-slate-200 bg-white px-2 py-1 text-[10px] font-medium text-slate-600 hover:border-blue-300 hover:text-blue-700"
            >
              {qp}
            </button>
          ))}
        </div>
      )}

      {/* Input Box */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="border-t border-slate-200 bg-white p-3 flex items-center gap-2"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about campaigns, bottlenecks, what-if math, or actions..."
          className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center justify-center rounded-lg bg-blue-600 p-2 text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
