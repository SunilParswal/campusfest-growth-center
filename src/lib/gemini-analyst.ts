import {
  toolCreateActionProposal,
  toolGetCampaignPerformance,
  toolGetEngagementDiagnostics,
  toolGetOverviewMetrics,
  toolGetTasks,
  toolGetTimeTrends,
  toolRunWhatIfSimulation,
  type ActionType,
} from "./analyst-tools";

interface GeminiToolCall {
  id?: string;
  name: string;
  args: Record<string, unknown>;
}

const GEMINI_MODELS = [
  "gemini-3-flash-preview",
  "gemini-3.1-flash-lite",
  "gemini-3.8-flash",
  "gemini-flash-latest",
];

const SYSTEM_PROMPT = `You are the Embedded AI Growth Analyst for CampusFest Growth Center (Attendee Growth Challenge).
CRITICAL GROUNDING & HONESTY RULES:
1. ALWAYS call the provided live database tools BEFORE answering any metric, campaign, task, or simulation question. NEVER rely on memory or assume numbers, because the user may have modified campaigns, budgets, targets, metrics, or tasks in the database!
2. Cite exact figures from the tool output (currency in INR / ₹, visitor counts, percentages, CAC, dates in Asia/Kolkata IST).
3. Distinguish FACTS (directly observed in the database), ASSUMPTIONS (e.g., diminishing returns, linear projection, run-rate priors), and MISSING INFORMATION.
4. Distinguish CORRELATION from CAUSATION explicitly (e.g., brochure downloads or sponsor activations correlate with outcomes but do not prove causation without an A/B experiment; reported_reach cannot be summed across days to get unique people).
5. UNCERTAINTY & OUT-OF-SCOPE QUESTIONS: If the database lacks the requested evidence (e.g., attendee age/gender/college names, ticket revenue/prices, sponsor cash receipts/bank collections, individual emails/phones, NPS/weather, causal proof of sponsor lift), explicitly state what is missing and why the dataset cannot answer it. NEVER fabricate numbers!
6. ACTION EXECUTION: Never claim you modified the database directly. Whenever the user asks to create a task, reallocate budget, change campaign status, or update targets (or when recommending an actionable fix), invoke \`propose_action\` so a confirmation card appears for user approval.
7. Maintain conversational context across follow-up turns ("that campaign", "its owner", "instead of 50k use 25k").`;

const FUNCTION_DECLARATIONS = [
  {
    name: "get_overview_metrics",
    description: "Fetch live overall funnel KPIs, targets vs actuals, spend, budget utilization, blended CAC, projected final visitors, top/weakest performer, and task summary from SQLite.",
    parameters: {
      type: "object",
      properties: {
        cutoff_date: { type: "string", description: "Optional 'latest' or 'YYYY-MM-DD' IST end-of-day cutoff." },
      },
    },
  },
  {
    name: "get_campaign_performance",
    description: "Fetch detailed campaign-level metrics (spend, budget, impressions, clicks, leads, registrations, confirmed, cancelled, waitlisted, visitors, CAC, opt-out %, show-up %, tier) for all campaigns or one specific campaign.",
    parameters: {
      type: "object",
      properties: {
        campaign_id: { type: "string", description: "Optional campaign_id (e.g. C02) or campaign name substring, or 'all'." },
        cutoff_date: { type: "string", description: "Optional 'latest' or 'YYYY-MM-DD'." },
      },
    },
  },
  {
    name: "get_engagement_diagnostics",
    description: "Fetch behavioral segment show-up rates (brochure downloads, event questions, nurture email sent/opened/clicked, opt-outs), monthly cohort show-up rates, registration leakage, and gate check-in anomalies.",
    parameters: {
      type: "object",
      properties: {
        cutoff_date: { type: "string" },
      },
    },
  },
  {
    name: "get_time_trends",
    description: "Fetch weekly spend, impressions, clicks, new leads, registrations, cancellations, opt-outs, and visitors over time.",
    parameters: {
      type: "object",
      properties: {
        cutoff_date: { type: "string" },
      },
    },
  },
  {
    name: "get_tasks",
    description: "Fetch live execution tasks, owners, priorities, deadlines, overdue status, and execution notes.",
    parameters: {
      type: "object",
      properties: {
        status: { type: "string", description: "Optional filter: all, todo, in_progress, done, overdue" },
        campaign_id: { type: "string", description: "Optional campaign_id filter" },
      },
    },
  },
  {
    name: "run_what_if_simulation",
    description: "Run deterministic sensitivity/what-if calculations on live database metrics for conversion rate improvements or budget additions/reallocations.",
    parameters: {
      type: "object",
      properties: {
        scenario_type: { type: "string", enum: ["conversion_lift", "budget_addition", "budget_reallocation"] },
        extra_budget_inr: { type: "number", description: "Amount in INR for budget addition/reallocation (e.g. 50000)" },
        target_campaign_id: { type: "string", description: "Optional campaign_id or name to receive budget" },
        conversion_lift_pct: { type: "number", description: "Percentage lift for conversion simulation (e.g. 10)" },
        cutoff_date: { type: "string" },
      },
      required: ["scenario_type"],
    },
  },
  {
    name: "propose_action",
    description: "Create a pending user-approval proposal to create a task, update campaign budget, update campaign status, or update targets. Does NOT execute until the user approves.",
    parameters: {
      type: "object",
      properties: {
        action_type: { type: "string", enum: ["create_task", "update_campaign_budget", "update_campaign_status", "update_target"] },
        title: { type: "string" },
        description: { type: "string" },
        payload: {
          type: "object",
          description: "For create_task: {title, description, campaign_id, owner_id, priority, deadline, execution_notes}. For update_campaign_budget: {campaign_id, new_budget_inr or delta_budget_inr, new_target_visitors}. For update_campaign_status: {campaign_id, status}. For update_target: {unique_external_visitors_goal, marketing_budget_inr}.",
        },
        rationale: { type: "string" },
        expected_impact: { type: "string" },
      },
      required: ["action_type", "title", "description", "payload", "rationale", "expected_impact"],
    },
  },
];

function executeTool(name: string, args: Record<string, unknown>, conversationId: string, defaultCutoff: string) {
  const cutoff = String(args.cutoff_date || defaultCutoff || "latest");
  switch (name) {
    case "get_overview_metrics":
      return toolGetOverviewMetrics(cutoff);
    case "get_campaign_performance":
      return toolGetCampaignPerformance(args.campaign_id ? String(args.campaign_id) : undefined, cutoff);
    case "get_engagement_diagnostics":
      return toolGetEngagementDiagnostics(cutoff);
    case "get_time_trends":
      return toolGetTimeTrends(cutoff);
    case "get_tasks":
      return toolGetTasks(args.status ? String(args.status) : undefined, args.campaign_id ? String(args.campaign_id) : undefined);
    case "run_what_if_simulation":
      return toolRunWhatIfSimulation({
        scenario_type: (args.scenario_type as "conversion_lift" | "budget_addition" | "budget_reallocation") || "budget_addition",
        extra_budget_inr: args.extra_budget_inr !== undefined ? Number(args.extra_budget_inr) : undefined,
        target_campaign_id: args.target_campaign_id ? String(args.target_campaign_id) : undefined,
        conversion_lift_pct: args.conversion_lift_pct !== undefined ? Number(args.conversion_lift_pct) : undefined,
        cutoffDate: cutoff,
      });
    case "propose_action":
      return toolCreateActionProposal({
        conversationId,
        actionType: args.action_type as ActionType,
        title: String(args.title || "Proposed Growth Action"),
        description: String(args.description || ""),
        payload: (args.payload as Record<string, unknown>) || {},
        rationale: String(args.rationale || ""),
        expectedImpact: String(args.expected_impact || ""),
      });
    default:
      return { error: `Unknown tool ${name}` };
  }
}

export async function runGeminiAnalyst(params: {
  apiKey: string;
  conversationId: string;
  history: Array<{ role: string; content: string }>;
  userMessage: string;
  cutoffDate: string;
}) {
  const contents: Array<{ role: string; parts: Array<Record<string, unknown>> }> = params.history
    .slice(-10)
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  contents.push({
    role: "user",
    parts: [{ text: `[Active UI Snapshot Cutoff: ${params.cutoffDate}]\n${params.userMessage}` }],
  });

  const toolsUsed: string[] = [];
  const proposals: Array<Record<string, unknown>> = [];
  let activeModel = GEMINI_MODELS[0];

  for (let round = 0; round < 6; round++) {
    let json: {
      candidates?: Array<{
        content?: {
          role?: string;
          parts?: Array<{ text?: string; functionCall?: GeminiToolCall }>;
        };
      }>;
    } | null = null;
    let lastError = "";

    const modelsToTry = [activeModel, ...GEMINI_MODELS.filter((m) => m !== activeModel)];
    for (const model of modelsToTry) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": params.apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents,
          tools: [{ functionDeclarations: FUNCTION_DECLARATIONS }],
          generationConfig: { temperature: 0.2 },
        }),
      });

      if (res.ok) {
        activeModel = model;
        json = await res.json();
        break;
      }

      const errText = await res.text();
      lastError = `Gemini (${model}) HTTP ${res.status}: ${errText.slice(0, 260)}`;
      // Retry next model on transient 404/429/500/503 errors
      if (![404, 429, 500, 503].includes(res.status)) {
        throw new Error(lastError);
      }
    }

    if (!json) {
      throw new Error(lastError || "All configured Gemini models returned transient errors.");
    }

    const parts = json.candidates?.[0]?.content?.parts || [];
    const fnCalls = parts.filter((p) => p.functionCall).map((p) => p.functionCall!);

    if (fnCalls.length === 0) {
      const text = parts.map((p) => p.text || "").join("\n").trim();
      return {
        reply: text || "Unable to produce an analytical response from current tool outputs.",
        toolsUsed: [...new Set(toolsUsed)],
        proposals,
        engine: "gemini_live" as const,
        model: activeModel,
      };
    }

    contents.push({ role: "model", parts: parts as Array<Record<string, unknown>> });

    const fnResponses: Array<Record<string, unknown>> = [];
    for (const call of fnCalls) {
      toolsUsed.push(call.name);
      const result = executeTool(call.name, call.args || {}, params.conversationId, params.cutoffDate);
      if (call.name === "propose_action") {
        proposals.push(result as Record<string, unknown>);
      }
      fnResponses.push({
        functionResponse: {
          ...(call.id ? { id: call.id } : {}),
          name: call.name,
          response: { result },
        },
      });
    }
    contents.push({ role: "user", parts: fnResponses });
  }

  return {
    reply: "Reached maximum tool-reasoning rounds. Please refine your question.",
    toolsUsed: [...new Set(toolsUsed)],
    proposals,
    engine: "gemini_live" as const,
  };
}
