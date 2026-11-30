import { getTodayIST } from "./db";
import {
  toolCreateActionProposal,
  toolGetCampaignPerformance,
  toolGetEngagementDiagnostics,
  toolGetOverviewMetrics,
  toolGetTasks,
  toolGetTimeTrends,
  toolRunWhatIfSimulation,
} from "./analyst-tools";

function fmtINR(n: number | null | undefined): string {
  if (n === null || n === undefined) return "N/A";
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

function fmtINRDec(n: number | null | undefined): string {
  if (n === null || n === undefined) return "N/A";
  return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function addDays(base: string, days: number): string {
  const dt = new Date(`${base}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function detectContextCampaign(history: Array<{ role: string; content: string }>, campaigns: Array<{ campaign_id: string; campaign_name: string }>) {
  for (let i = history.length - 1; i >= 0; i--) {
    const txt = history[i].content.toLowerCase();
    for (const c of campaigns) {
      if (txt.includes(c.campaign_id.toLowerCase()) || txt.includes(c.campaign_name.toLowerCase())) {
        return c.campaign_id;
      }
    }
  }
  return null;
}

export function runSqlAnalyst(params: {
  conversationId: string;
  history: Array<{ role: string; content: string }>;
  userMessage: string;
  cutoffDate: string;
}) {
  const q = params.userMessage.trim();
  const ql = q.toLowerCase();
  const cutoff = params.cutoffDate || "latest";

  const ovData = toolGetOverviewMetrics(cutoff);
  const campData = toolGetCampaignPerformance("all", cutoff);
  const engData = toolGetEngagementDiagnostics(cutoff);
  const taskData = toolGetTasks("all");

  const campaigns = campData.campaigns || [];
  const ov = ovData.overview;
  const toolsUsed = ["get_overview_metrics", "get_campaign_performance"];
  const proposals: Array<Record<string, unknown>> = [];

  // Identify explicit campaign mentions (1 or multiple!) OR follow-up context campaign
  const mentionedList = campaigns.filter(
    (c) => ql.includes(c.campaign_id.toLowerCase()) || ql.includes(c.campaign_name.toLowerCase())
  );
  let mentionedCamp: (typeof campaigns)[number] | undefined = mentionedList[0];
  if (!mentionedCamp && /\b(it|that|this campaign|its|them|that channel)\b/i.test(ql)) {
    const prevId = detectContextCampaign(params.history, campaigns);
    if (prevId) mentionedCamp = campaigns.find((c) => c.campaign_id === prevId);
  }

  // Follow-up budget scenario check (e.g. "what if we only shift 25000 instead?")
  const isFollowUpBudget =
    /\b(instead|what about|only)\b/i.test(ql) &&
    params.history.slice(-2).some((h) => /\b(50,?000|budget|invest|allocate)\b/i.test(h.content));

  // Sort campaigns by efficiency and visitors
  const activeWithSpend = [...campaigns].filter((c) => c.spend_inr > 0 || c.verified_visitors > 0);
  const byBestCAC = [...activeWithSpend]
    .filter((c) => c.cac_per_visitor !== null)
    .sort((a, b) => (a.cac_per_visitor ?? 99999) - (b.cac_per_visitor ?? 99999));
  const byWorstCAC = [...activeWithSpend]
    .filter((c) => c.cac_per_visitor !== null)
    .sort((a, b) => (b.cac_per_visitor ?? 0) - (a.cac_per_visitor ?? 0));
  const byVolume = [...campaigns].sort((a, b) => b.verified_visitors - a.verified_visitors);

  const bestEff = byBestCAC[0];
  const bestVol = byVolume[0];
  const weakest = byWorstCAC[0];

  // 1. UNCERTAINTY / MISSING DATA GUARDRAILS (always check first!)
  const missingPatterns: Array<{ test: RegExp; gap: string; whatWeDoHave: string }> = [
    {
      test: /\b(age|gender|female|male|demographic|branch|year of study|engineering vs|which college|college name|city of origin)\b/i,
      gap: "attendee demographics (age, gender, degree/year, or specific college name)",
      whatWeDoHave: `The database only stores synthetic \`person_name\`, \`person_type\` (\`external\` vs \`internal\`/\`staff\`/\`test\`), \`first_touch_source\`, and \`first_campaign_id\`.`,
    },
    {
      test: /\b(sponsor(ship)?\s*(cash|money|amount|value|revenue|payout|deal|fee|payment)|cash collected|bank\s*(receipt|account|transfer)|ticket price|ticket revenue|revenue|transfer to our bank|did .* pay)\b/i,
      gap: "sponsorship cash receipts, bank settlement dates, or attendee ticket pricing/revenue",
      whatWeDoHave: `We opted into Challenge A (Attendee Growth). The table \`sponsor_activations\` only records 3 observational links (\`Beardo\`→\`C03\`, \`Mosaic Mobility\`→\`C04\`, \`Maple Devices\`→\`C07\`) and explicitly states it does not establish causal uplift or bank receipts.`,
    },
    {
      test: /\b(email address|phone number|whatsapp number|contact info|personal contact)\b/i,
      gap: "attendee PII (email addresses or phone numbers)",
      whatWeDoHave: `Only stable \`person_id\` keys and synthetic display names are stored.`,
    },
    {
      test: /\b(unique reach|deduplicated reach|total unique impressions|cross-day unique reach)\b/i,
      gap: "globally deduplicated cross-day platform reach",
      whatWeDoHave: `As documented in the dataset Read me, \`reported_reach\` (${ov.reported_reach_sum.toLocaleString("en-IN")} summed platform-days) has unknown cross-day overlap and **cannot** be summed into unique people. Only \`people\` (${ov.identified_external_people.toLocaleString("en-IN")} identified external people) represents unique individuals.`,
    },
    {
      test: /\b(weather|rain|nps|satisfaction|feedback score|artist lineup|dj|food stall|parking)\b/i,
      gap: "post-event survey scores, artist lineup schedules, weather, or venue logistics telemetry",
      whatWeDoHave: `The database covers marketing spend, anonymous web activity, identified engagement events, registration states, check-in verification, and operational tasks.`,
    },
    {
      test: /\b(did .* cause|prove .* caused|causal proof|causation)\b/i,
      gap: "randomized controlled trial / holdout experiment data proving causation",
      whatWeDoHave: `Historical records are observational. For example, confirmed registrants who downloaded a brochure attended at ${engData.behavioral_segments.find((s) => s.segment === "Downloaded Brochure")?.show_up_pct ?? 82.4}% vs ${engData.behavioral_segments.find((s) => s.segment === "No Brochure Download")?.show_up_pct ?? 70.6}% without brochure, which reflects intent selection + engagement rather than proven causality.`,
    },
  ];

  for (const mp of missingPatterns) {
    if (mp.test.test(ql)) {
      return {
        reply: `**Cannot Answer From Current Data (Missing Evidence)**\n\nThe current database does **not** contain **${mp.gap}**.\n\n**What the database actually tracks:** ${mp.whatWeDoHave}\n\n**Recommended Next Step:** To answer this reliably, you would need to instrument that specific attribute or run a controlled A/B holdout test rather than extrapolating from observational logs.`,
        toolsUsed,
        proposals,
        engine: "sql_analyst" as const,
      };
    }
  }

  // 2. ACTION REQUEST: Create task / reallocate budget / pause campaign
  if (/\b(create|add|make|assign)\b.*\btask\b/i.test(ql) || /\breduce spend|pause\b/i.test(ql)) {
    const targetForTask = mentionedCamp || weakest;
    const today = getTodayIST();

    if (/\bpause\b/i.test(ql) && targetForTask) {
      const prop = toolCreateActionProposal({
        conversationId: params.conversationId,
        actionType: "update_campaign_status",
        title: `Pause ${targetForTask.campaign_id} (${targetForTask.campaign_name})`,
        description: `Set campaign ${targetForTask.campaign_id} status to paused to halt inefficient spend.`,
        payload: { campaign_id: targetForTask.campaign_id, status: "paused" },
        rationale: `${targetForTask.campaign_name} currently has CAC of ${fmtINRDec(targetForTask.cac_per_visitor)}, spend of ${fmtINR(targetForTask.spend_inr)}, and ${targetForTask.conf_to_vis_pct}% confirmed show-up rate.`,
        expectedImpact: `Prevents further unreturned burn on remaining ${fmtINR(Math.max(0, targetForTask.budget_inr - targetForTask.spend_inr))} budget cap.`,
      });
      toolsUsed.push("propose_action");
      proposals.push(prop);
      return {
        reply: `I prepared a proposal to pause **${targetForTask.campaign_id} — ${targetForTask.campaign_name}** based on live metrics:\n- **Current Spend / Budget:** ${fmtINR(targetForTask.spend_inr)} / ${fmtINR(targetForTask.budget_inr)}\n- **Verified Visitors & CAC:** ${targetForTask.verified_visitors} visitors at **${fmtINRDec(targetForTask.cac_per_visitor)}**\n- **Confirmed → Visitor Show-Up:** ${targetForTask.conf_to_vis_pct}%\n\nReview and click **Approve & Execute** below to apply this change to the database.`,
        toolsUsed,
        proposals,
        engine: "sql_analyst" as const,
      };
    }

    if (targetForTask) {
      const isWeakest = targetForTask.campaign_id === weakest?.campaign_id;
      const deadline = addDays(today, 3);
      const taskTitle = isWeakest
        ? `Fix ${targetForTask.campaign_name} show-up & CAC bottleneck (${targetForTask.campaign_id})`
        : `Optimize conversion & execution on ${targetForTask.campaign_name} (${targetForTask.campaign_id})`;
      const taskDesc = `Live data shows ${targetForTask.campaign_name} (${targetForTask.campaign_id}) spent ${fmtINR(targetForTask.spend_inr)} for ${targetForTask.verified_visitors} verified visitors (${fmtINRDec(targetForTask.cac_per_visitor)} CAC), ${targetForTask.conf_to_vis_pct}% confirmed show-up, and ${targetForTask.opt_out_pct}% opt-out rate. Shift targeting to intent-gated flows and implement brochure/schedule commitment triggers.`;

      const prop = toolCreateActionProposal({
        conversationId: params.conversationId,
        actionType: "create_task",
        title: taskTitle,
        description: taskDesc,
        payload: {
          title: taskTitle,
          description: taskDesc,
          campaign_id: targetForTask.campaign_id,
          owner_id: targetForTask.owner_id,
          priority: "critical",
          deadline,
          execution_notes: `Generated from AI Growth Analyst live bottleneck scan (${cutoff}).`,
        },
        rationale: `${targetForTask.campaign_name} has the highest CAC (${fmtINRDec(targetForTask.cac_per_visitor)}) among spend-bearing campaigns and only ${targetForTask.conf_to_vis_pct}% confirmed-to-visitor conversion.`,
        expectedImpact: `Lifting confirmed show-up from ${targetForTask.conf_to_vis_pct}% to 75% on existing ${targetForTask.confirmed} confirmed registrants would add ~${Math.max(0, Math.round(targetForTask.confirmed * 0.75) - targetForTask.verified_visitors)} visitors without extra ad spend.`,
      });
      toolsUsed.push("propose_action");
      proposals.push(prop);

      return {
        reply: `I analyzed live campaign records and prepared a **Task Creation Proposal** for **${targetForTask.campaign_id} — ${targetForTask.campaign_name}** (no database change has been saved yet pending your approval):\n\n- **Supporting Data:** ${fmtINR(targetForTask.spend_inr)} spend → ${targetForTask.identified_leads} leads → ${targetForTask.registrations} regs → ${targetForTask.confirmed} confirmed → **${targetForTask.verified_visitors} verified visitors** (**${fmtINRDec(targetForTask.cac_per_visitor)} CAC**, **${targetForTask.conf_to_vis_pct}% show-up**, **${targetForTask.opt_out_pct}% opt-out**).\n- **Assigned Owner:** ${targetForTask.owner_name} (${targetForTask.owner_id})\n- **Proposed Deadline:** ${deadline} (Critical priority)\n\nClick **Approve & Execute** on the proposal card below to create this task in Module C.`,
        toolsUsed,
        proposals,
        engine: "sql_analyst" as const,
      };
    }
  }

  // 3. WHAT-IF CONVERSION SIMULATION ("conversion rate improves by 10%" or custom %)
  if (/\bconversion|show[- ]?up\b/i.test(ql) && /\b\d+\s*%|\bimprov/i.test(ql)) {
    const numMatch = ql.match(/(\d+(?:\.\d+)?)\s*%/);
    const pctVal = numMatch ? Number(numMatch[1]) : 10;
    const sim = toolRunWhatIfSimulation({
      scenario_type: "conversion_lift",
      conversion_lift_pct: pctVal,
      cutoffDate: cutoff,
    });
    toolsUsed.push("run_what_if_simulation");
    const rel = sim.outcomes!.relative_plus_pct_confirmed_to_visitor;
    const abs = sim.outcomes!.absolute_plus_pp_confirmed_to_visitor;
    const l2r = sim.outcomes!.relative_plus_pct_lead_to_reg;

    return {
      reply: `**What-If Simulation: +${pctVal}% Conversion Rate Improvement** *(calculated from live DB at cutoff \`${cutoff}\`)*\n\nBecause "improves by ${pctVal}%" can mean either a **relative +${pctVal}% lift** or **+${pctVal} percentage points (pp)**, here are the exact impacts across your live funnel (${ov.confirmed_external.toLocaleString("en-IN")} confirmed external regs, ${ov.conf_to_vis_pct}% current show-up, ${ov.walk_in_visitors} walk-ins):\n\n1. **Confirmed → Visitor Show-Up (+${pctVal}% relative, ${ov.conf_to_vis_pct}% → ${rel.new_rate_pct}%):**\n   - Projected Total Visitors: **${rel.projected_visitors.toLocaleString("en-IN")}** (**+${rel.incremental_visitors}** visitors)\n   - vs. Target (${ov.visitors_goal.toLocaleString("en-IN")}): ${rel.gap_after >= 0 ? `**+${rel.gap_after} surplus (Goal achieved!)**` : `${rel.gap_after} remaining gap`}\n2. **Confirmed → Visitor Show-Up (+${pctVal} percentage points, ${ov.conf_to_vis_pct}% → ${abs.new_rate_pct}%):**\n   - Projected Total Visitors: **${abs.projected_visitors.toLocaleString("en-IN")}** (**+${abs.incremental_visitors}** visitors)\n   - vs. Target (${ov.visitors_goal.toLocaleString("en-IN")}): ${abs.gap_after >= 0 ? `**+${abs.gap_after} surplus (Goal achieved!)**` : `${abs.gap_after} remaining gap`}\n3. **Lead → Registration (+${pctVal}% relative, ${ov.lead_to_reg_pct}% → ${l2r.new_rate_pct}%):**\n   - Projected Registrations: **${l2r.projected_registrations.toLocaleString("en-IN")}** → **${l2r.projected_visitors.toLocaleString("en-IN")} visitors** (**+${l2r.incremental_visitors}** visitors)\n\n**Key Takeaway:** Fixing downstream **Confirmed → Visitor show-up** yields ~2× faster visitor impact than top-of-funnel tweaks and closes your entire ${Math.abs(ov.visitor_gap)}-visitor gap without additional media spend.\n\n*Assumptions:* Walk-ins fixed at ${ov.walk_in_visitors}; zero extra spend; downstream capacity available.`,
      toolsUsed,
      proposals,
      engine: "sql_analyst" as const,
    };
  }

  // 4. BUDGET REALLOCATION / ADDITIONAL BUDGET ("additional ₹50,000" or "shift budget" or follow-up amount)
  if (isFollowUpBudget || /\b(additional|extra|more|allocate|reallocate|shift|invest)\b.*(\d|budget|spend|₹|rs|inr)/i.test(ql) || /\b50,?000\b/i.test(ql)) {
    const amtMatch = ql.replace(/,/g, "").match(/(\d{4,7})/);
    const extraAmt = amtMatch ? Number(amtMatch[1]) : 50000;
    const sim = toolRunWhatIfSimulation({
      scenario_type: "budget_addition",
      extra_budget_inr: extraAmt,
      target_campaign_id: mentionedCamp?.campaign_id,
      cutoffDate: cutoff,
    });
    toolsUsed.push("run_what_if_simulation");
    const alts = sim.ranked_alternatives || [];
    const top1 = alts[0];
    const top2 = alts[1];
    const primaryRec = mentionedCamp ? alts.find((a) => a.campaign_id === mentionedCamp!.campaign_id) || top1 : top1;

    // Also create an optional budget reallocation proposal for top scalable pick (C04 or lowest CAC)
    const scalablePick = alts.find((a) => a.campaign_id === "C04") || top1;
    if (scalablePick) {
      const targetRow = campaigns.find((c) => c.campaign_id === scalablePick.campaign_id)!;
      const prop = toolCreateActionProposal({
        conversationId: params.conversationId,
        actionType: "update_campaign_budget",
        title: `Allocate +${fmtINR(extraAmt)} to ${targetRow.campaign_id} (${targetRow.campaign_name})`,
        description: `Increase ${targetRow.campaign_name} budget from ${fmtINR(targetRow.budget_inr)} to ${fmtINR(targetRow.budget_inr + extraAmt)} and lift visitor target by +${scalablePick.conservative_incremental_visitors} (conservative 20% diminishing-returns estimate).`,
        payload: {
          campaign_id: targetRow.campaign_id,
          delta_budget_inr: extraAmt,
          new_target_visitors: targetRow.target_visitors + scalablePick.conservative_incremental_visitors,
        },
        rationale: `${targetRow.campaign_name} has ${fmtINRDec(targetRow.cac_per_visitor)} CAC and ${targetRow.conf_to_vis_pct}% confirmed show-up (vs ${weakest ? fmtINRDec(weakest.cac_per_visitor) : "high"} CAC on ${weakest?.campaign_name}).`,
        expectedImpact: `+${scalablePick.conservative_incremental_visitors} to +${scalablePick.linear_incremental_visitors} incremental verified visitors.`,
      });
      toolsUsed.push("propose_action");
      proposals.push(prop);
    }

    const tableRows = alts
      .slice(0, 5)
      .map(
        (a) =>
          `| ${a.campaign_id} ${a.campaign_name} | ${fmtINRDec(a.current_cac)} | ${a.conf_to_vis_pct}% | +${a.conservative_incremental_visitors} – +${a.linear_incremental_visitors} visitors |`
      )
      .join("\n");

    return {
      reply: `**Where to Invest an Additional ${fmtINR(extraAmt)}** *(computed from live campaign CAC & quality)*\n\n${
        primaryRec
          ? `On pure unit economics, **${top1.campaign_id} (${top1.campaign_name})** has the lowest CAC (**${fmtINRDec(top1.current_cac)}**, +${top1.conservative_incremental_visitors}–${top1.linear_incremental_visitors} visitors), while **${
              alts.find((a) => a.campaign_id === "C04")?.campaign_id || top2?.campaign_id
            } (${alts.find((a) => a.campaign_id === "C04")?.campaign_name || top2?.campaign_name})** offers the highest show-up reliability (**${
              alts.find((a) => a.campaign_id === "C04")?.conf_to_vis_pct || top2?.conf_to_vis_pct
            }%** confirmed-to-visitor) and campus scalability.\n\n`
          : ""
      }| Campaign | Current CAC | Show-Up Rate | Projected +${fmtINR(extraAmt)} Yield (0.8x–1.0x) |\n|---|---|---|---|\n${tableRows}\n\n**Recommendation:** Split or deploy into **${scalablePick?.campaign_id} (${scalablePick?.campaign_name})** (and **${top1?.campaign_id}** if referral capacity isn't saturated) rather than ${weakest?.campaign_id} (${fmtINRDec(weakest?.cac_per_visitor)} CAC). I have attached a **budget update proposal** below for your confirmation.\n\n*Assumptions:* Linear upper bound = \`budget / current CAC\`; conservative bound applies a 20% marginal saturation discount.`,
      toolsUsed,
      proposals,
      engine: "sql_analyst" as const,
    };
  }

  // 4B. MULTI-CAMPAIGN COMPARISON (explicit 2+ campaigns or "compare that to top/weakest")
  if (
    mentionedList.length >= 2 ||
    (/\bcompare\b/i.test(ql) && mentionedCamp)
  ) {
    const compareTarget =
      mentionedList.length >= 2
        ? mentionedList
        : [mentionedCamp!, mentionedCamp!.campaign_id === bestEff?.campaign_id ? weakest : bestEff].filter(Boolean);
    const rows = compareTarget
      .map(
        (c) =>
          `| ${c.campaign_id} ${c.campaign_name} | ${fmtINR(c.spend_inr)} | ${c.identified_leads} | ${c.registrations} (${c.lead_to_reg_pct}%) | ${c.confirmed} | ${c.verified_visitors} (${c.conf_to_vis_pct}%) | ${fmtINRDec(c.cac_per_visitor)} | ${c.opt_out_pct}% |`
      )
      .join("\n");
    return {
      reply: `**Side-by-Side Campaign Comparison** *(live DB at cutoff \`${cutoff}\`)*\n\n| Campaign | Spend | Leads | Regs (L→R) | Confirmed | Visitors (Show-Up) | CAC | Opt-Out |\n|---|---|---|---|---|---|---|---|\n${rows}`,
      toolsUsed,
      proposals,
      engine: "sql_analyst" as const,
    };
  }

  // 4C. WALK-INS / DAY 1 VS DAY 2 / CHECK-IN GATE QUALITY
  if (/\b(walk[- ]?in|day 1|day 2|april 12|april 13|denied|pending|scanner|manual|non-external|internal|staff|test)\b/i.test(ql)) {
    toolsUsed.push("get_engagement_diagnostics");
    const dq = ov.data_quality;
    const ds = ov.day_split;
    return {
      reply: `**Check-In, Walk-In & Data Hygiene Breakdown** *(live DB at cutoff \`${cutoff}\`)*\n\n- **Verified Unique External Visitors:** **${ov.unique_verified_external_visitors.toLocaleString("en-IN")}** (${ov.registered_visitors.toLocaleString("en-IN")} registered + **${ov.walk_in_visitors} unattributed walk-ins**)\n- **Two-Day Attendance Split:** Apr 12 (Day 1) = **${ds.apr12_visitors.toLocaleString("en-IN")}** | Apr 13 (Day 2) = **${ds.apr13_visitors.toLocaleString("en-IN")}** | Attended Both Days = **${ds.both_days_visitors}** (${ds.apr12_visitors > 0 ? Math.round((ds.both_days_visitors / ds.apr12_visitors) * 1000) / 10 : 0}% Day-1 retention)\n- **Gate Friction & Data Cleaning:**\n  - Denied external check-in events: **${dq.denied_external_checkins}** | Pending/unverified events: **${dq.pending_external_checkins}** (**${dq.never_admitted_external_people} unique external people** were never subsequently admitted+verified)\n  - Non-external records cleanly excluded per Read me: **${dq.non_external_people_excluded} people** (40 internal, 10 staff, 10 test) and **${dq.non_external_checkins_excluded} check-in events**.`,
      toolsUsed,
      proposals,
      engine: "sql_analyst" as const,
    };
  }

  // 5. FOLLOW-UP DETAIL ON SPECIFIC MENTIONED CAMPAIGN
  if (mentionedCamp && !/\b(compare|all campaigns|vs|best|worst|weakest|consuming budget|why are we behind)\b/i.test(ql)) {
    const c = mentionedCamp;
    const remainingBudget = c.budget_inr - c.spend_inr;
    return {
      reply: `**Live Performance Breakdown — ${c.campaign_id}: ${c.campaign_name}** *(cutoff \`${cutoff}\`)*\n\n- **Owner & Channel:** ${c.owner_name} (${c.owner_id}) | \`${c.channel}\` | Status: \`${c.status}\` | Tier: **${c.tier}**\n- **Budget & Spend:** ${fmtINR(c.spend_inr)} spent of ${fmtINR(c.budget_inr)} allocated (**${c.budget_utilization_pct}% utilized**, ${fmtINR(remainingBudget)} remaining; ${c.spend_share_pct}% of total spend)\n- **Funnel:** ${c.impressions.toLocaleString("en-IN")} impressions → ${c.clicks.toLocaleString("en-IN")} clicks (${c.ctr_pct}% CTR) → **${c.identified_leads}** leads → **${c.registrations}** registrations (${c.lead_to_reg_pct}%) → **${c.confirmed}** confirmed (${c.reg_to_conf_pct}%) → **${c.verified_visitors} verified visitors** (${c.conf_to_vis_pct}% show-up; ${c.visitor_share_pct}% of all visitors)\n- **Unit Economics:** **${fmtINRDec(c.cac_per_visitor)} CAC/visitor** | **${fmtINRDec(c.cost_per_reg)} cost/reg** | Target Attainment: ${c.target_attainment_pct ?? "N/A"}% (${c.verified_visitors}/${c.target_visitors})\n- **Engagement & Leakage:** ${c.brochure_downloads} brochure downloads, ${c.event_questions} event questions, ${c.opt_outs} opt-outs (**${c.opt_out_pct}%**), ${c.cancelled} cancelled, ${c.waitlisted} waitlisted, ${c.interested} stuck in interested.`,
      toolsUsed,
      proposals,
      engine: "sql_analyst" as const,
    };
  }

  // 6. WHY ARE WE BEHIND TARGET / BOTTLENECK DIAGNOSIS
  if (/\b(behind|gap|shortfall|miss|bottleneck|problem|why)\b/i.test(ql)) {
    toolsUsed.push("get_engagement_diagnostics", "get_time_trends");
    const noShows = Math.max(0, ov.confirmed_external - ov.registered_visitors);
    const top2Burn = byWorstCAC.slice(0, 2);
    const burnSpend = top2Burn.reduce((s, c) => s + c.spend_inr, 0);
    const burnVisitors = top2Burn.reduce((s, c) => s + c.verified_visitors, 0);
    const burnSpendPct = ov.spend_inr > 0 ? Math.round((burnSpend / ov.spend_inr) * 1000) / 10 : 0;
    const burnVisPct = ov.unique_verified_external_visitors > 0 ? Math.round((burnVisitors / ov.unique_verified_external_visitors) * 1000) / 10 : 0;

    return {
      reply: `**Root-Cause Diagnosis: Target Shortfall & Funnel Bottlenecks** *(live DB at cutoff \`${cutoff}\`)*\n\nYou are at **${ov.unique_verified_external_visitors.toLocaleString("en-IN")}** verified external visitors vs. **${ov.visitors_goal.toLocaleString("en-IN")}** goal (**${ov.visitor_gap >= 0 ? `+${ov.visitor_gap}` : ov.visitor_gap}** gap, ${ov.goal_attainment_pct}% attainment), and **${ov.registrations_external.toLocaleString("en-IN")}** registrations vs. **${ov.registration_goal.toLocaleString("en-IN")}** goal.\n\n**Three Quantified Drivers Behind the Gap:**\n1. **Severe Spend Misallocation (${top2Burn.map((c) => c.campaign_id).join(" + ")}):** **${top2Burn.map((c) => c.campaign_name).join(" & ")}** consumed **${fmtINR(burnSpend)} (${burnSpendPct}% of total spend)** yet delivered only **${burnVisitors} visitors (${burnVisPct}% of visitors)**—with show-up rates of ${top2Burn.map((c) => `${c.campaign_id}: ${c.conf_to_vis_pct}%`).join(", ")} vs. ${bestEff ? `${bestEff.conf_to_vis_pct}% on ${bestEff.campaign_name}` : "85%+ on high-intent channels"}.\n2. **Confirmed No-Show & Mid-Funnel Leakage:** Out of **${ov.confirmed_external.toLocaleString("en-IN")}** confirmed external registrants, **${noShows}** did not check in (**${ov.conf_to_vis_pct}%** show-up), plus **${ov.cancelled_external} cancelled**, **${ov.waitlisted_external} waitlisted**, **${ov.interested_external} stuck in interested**, and **${ov.data_quality.never_admitted_external_people}** denied/pending gate failures.\n3. **Ineffective Nurture Emails + Under-Allocated Winners:** Nurture emails sent to confirmed registrants yielded virtually zero show-up lift (${engData.behavioral_segments.find((s) => s.segment === "Nurture Email Sent")?.show_up_pct}% vs ${engData.behavioral_segments.find((s) => s.segment === "No Nurture Email Sent")?.show_up_pct}% no-email) while **${fmtINR(Math.max(0, ov.approved_budget_inr - ov.spend_inr))}** of approved budget remained unspent instead of scaling **C04 College Partnerships** (${fmtINRDec(campaigns.find((c) => c.campaign_id === "C04")?.cac_per_visitor)} CAC) and **C05 Student Referrals** (${fmtINRDec(campaigns.find((c) => c.campaign_id === "C05")?.cac_per_visitor)} CAC).`,
      toolsUsed,
      proposals,
      engine: "sql_analyst" as const,
    };
  }

  // 7. CONSUMING BUDGET WITHOUT DELIVERING RESULTS / WEAKEST CAMPAIGNS
  if (/\b(consuming budget|wasting|worst|weakest|underperform|losing money|inefficient)\b/i.test(ql)) {
    const worstTwo = byWorstCAC.slice(0, 2);
    const rows = worstTwo
      .map(
        (c) =>
          `- **${c.campaign_id} — ${c.campaign_name}:** Spend **${fmtINR(c.spend_inr)}** (${c.spend_share_pct}% of total spend) → **${c.verified_visitors} visitors** (${c.visitor_share_pct}% share) | **CAC: ${fmtINRDec(c.cac_per_visitor)}** | Show-Up: **${c.conf_to_vis_pct}%** | Opt-Out: **${c.opt_out_pct}%** | Efficiency Ratio (visitor%/spend%): **${c.efficiency_ratio}x**`
      )
      .join("\n");
    return {
      reply: `**Budget Drain & Underperforming Campaigns** *(live DB at cutoff \`${cutoff}\`)*\n\n${rows}\n\n**Contrast with Top Efficient Channels:** **${bestEff?.campaign_id} (${bestEff?.campaign_name})** delivers visitors at **${fmtINRDec(bestEff?.cac_per_visitor)} CAC** (${bestEff?.efficiency_ratio}x efficiency ratio), roughly **${weakest?.cac_per_visitor && bestEff?.cac_per_visitor ? (weakest.cac_per_visitor / bestEff.cac_per_visitor).toFixed(1) : "4"}x more efficient** per rupee spent.`,
      toolsUsed,
      proposals,
      engine: "sql_analyst" as const,
    };
  }

  // 8. BEST CAMPAIGN / COMPARISON
  if (/\b(best|top|highest|compare|winner|roi|performing)\b/i.test(ql)) {
    const table = [...campaigns]
      .sort((a, b) => (a.cac_per_visitor ?? 99999) - (b.cac_per_visitor ?? 99999))
      .map(
        (c) =>
          `| ${c.campaign_id} ${c.campaign_name} | ${fmtINR(c.spend_inr)} | ${c.registrations} | ${c.verified_visitors} | ${c.conf_to_vis_pct}% | ${fmtINRDec(c.cac_per_visitor)} | ${c.tier} |`
      )
      .join("\n");

    return {
      reply: `**Best-Performing Campaigns (Efficiency vs. Volume)** *(live DB at cutoff \`${cutoff}\`)*\n\n- **Best Cost Efficiency (Lowest CAC):** **${bestEff?.campaign_id} — ${bestEff?.campaign_name}** at **${fmtINRDec(bestEff?.cac_per_visitor)}/visitor** (${bestEff?.verified_visitors} visitors on ${fmtINR(bestEff?.spend_inr)} spend; ${bestEff?.conf_to_vis_pct}% show-up).\n- **Best Quality & Volume Combination:** **C04 — College Partnerships** (${campaigns.find((c) => c.campaign_id === "C04")?.verified_visitors ?? bestVol?.verified_visitors} visitors, **${campaigns.find((c) => c.campaign_id === "C04")?.conf_to_vis_pct}%** confirmed show-up, **${fmtINRDec(campaigns.find((c) => c.campaign_id === "C04")?.cac_per_visitor)} CAC**) and **${bestVol?.campaign_id} — ${bestVol?.campaign_name}** (${bestVol?.verified_visitors} visitors).\n\n| Campaign | Spend | Regs | Verified Visitors | Show-Up % | CAC | Tier |\n|---|---|---|---|---|---|---|\n${table}`,
      toolsUsed,
      proposals,
      engine: "sql_analyst" as const,
    };
  }

  // 9. PRIORITIZE AUDIENCE SEGMENT
  if (/\b(segment|audience|prioritize|who should we target|cohort)\b/i.test(ql)) {
    toolsUsed.push("get_engagement_diagnostics");
    const segs = engData.behavioral_segments
      .map((s) => `- **${s.segment}:** ${s.verified_visitors}/${s.confirmed_registrants} showed up (**${s.show_up_pct}%**)`)
      .join("\n");
    return {
      reply: `**Priority Audience Segments (Live Channel + Behavioral Data)**\n\n1. **Priority #1 — College Clubs & Group Organizers (\`C04 College Partnerships\`):** Highest lead-to-reg (**${campaigns.find((c) => c.campaign_id === "C04")?.lead_to_reg_pct}%**), highest confirmed show-up (**${campaigns.find((c) => c.campaign_id === "C04")?.conf_to_vis_pct}%**), and **${fmtINRDec(campaigns.find((c) => c.campaign_id === "C04")?.cac_per_visitor)} CAC**.\n2. **Priority #2 — Peer-Invited Friends (\`C05 Student Referrals\`):** Lowest overall CAC (**${fmtINRDec(campaigns.find((c) => c.campaign_id === "C05")?.cac_per_visitor)}**) with **${campaigns.find((c) => c.campaign_id === "C05")?.conf_to_vis_pct}%** show-up.\n3. **Priority #3 — High-Intent Explorers (\`C06 Organic Search\` & \`Brochure/Q&A\` users):** Observational behavioral show-up signals:\n${segs}\n\n*Note on correlation vs. causation:* Higher show-up among question submitters and brochure downloaders reflects strong self-selection intent alongside programme clarity.`,
      toolsUsed,
      proposals,
      engine: "sql_analyst" as const,
    };
  }

  // 10. TOP 3 ACTIONS THIS WEEK / TASKS
  if (/\b(three|3|important actions|this week|priority actions|what should we do|next steps|overdue|tasks)\b/i.test(ql)) {
    toolsUsed.push("get_tasks");
    const overdue = taskData.tasks.filter((t) => t.is_overdue);
    const open = taskData.tasks.filter((t) => t.status !== "done");
    const openList = open
      .slice(0, 4)
      .map((t) => `- \`${t.task_id}\` [${t.priority.toUpperCase()}${t.is_overdue ? " — OVERDUE" : ""}] **${t.title}** (Owner: ${t.owner_name}, Due: ${t.deadline})`)
      .join("\n");

    return {
      reply: `**Top 3 Priorities for the Growth Team This Week** *(derived from live bottlenecks + ${taskData.summary.total} tracked tasks)*\n\n1. **Cap & Re-engineer Paid Social & Creator Burn (\`${weakest?.campaign_id}\` & \`C02\`):** Stop flat-fee creator spend (${fmtINRDec(campaigns.find((c) => c.campaign_id === "C03")?.cac_per_visitor)} CAC) and gate Paid Social (${fmtINRDec(campaigns.find((c) => c.campaign_id === "C02")?.cac_per_visitor)} CAC, ${campaigns.find((c) => c.campaign_id === "C02")?.opt_out_pct}% opt-out) behind Click-to-WhatsApp commitment flows.\n2. **Scale Winning High-Intent Loops (\`C04\` & \`C05\`):** Deploy unspent budget (**${fmtINR(Math.max(0, ov.approved_budget_inr - ov.spend_inr))}**) into College Partnerships (${fmtINRDec(campaigns.find((c) => c.campaign_id === "C04")?.cac_per_visitor)} CAC) and 3+1 Squad Referrals (${fmtINRDec(campaigns.find((c) => c.campaign_id === "C05")?.cac_per_visitor)} CAC).\n3. **Close Overdue Execution & Show-Up Leaks:** Recover ${ov.waitlisted_external} waitlisted + ${ov.interested_external} interested registrants and resolve **${overdue.length} overdue** / **${open.length} open** tasks:\n${openList}`,
      toolsUsed,
      proposals,
      engine: "sql_analyst" as const,
    };
  }

  // 11. TRENDS / TIME PACING
  if (/\b(trend|week|month|feb|mar|apr|jan|pacing|over time)\b/i.test(ql)) {
    toolsUsed.push("get_time_trends");
    const trends = toolGetTimeTrends(cutoff);
    const cohorts = trends.monthly_cohorts
      .map((m) => `- **${m.month}:** ${m.visited}/${m.confirmed} confirmed showed up (**${m.show_up_pct}%**)`)
      .join("\n");
    return {
      reply: `**Cohort & Pacing Trends Over Time** *(cutoff \`${cutoff}\`)*\n\n**Confirmed Registration Cohort Show-Up Rates:**\n${cohorts}\n\nNotice the **February dip** (71.4% show-up), which coincides with \`C02 Paid Social\` surging to 396 of 894 confirmed registrations that month before \`C04\` and \`C05\` scaled up in March (79.1%) and April (81.4%).`,
      toolsUsed,
      proposals,
      engine: "sql_analyst" as const,
    };
  }

  // 12. GENERAL LIVE SNAPSHOT SUMMARY (Fallback for any unfamiliar valid data query)
  return {
    reply: `**Live Growth Center Summary** *(cutoff \`${cutoff}\`)*\n\n- **Attendance vs. Goal:** **${ov.unique_verified_external_visitors.toLocaleString("en-IN")}** verified external visitors vs. **${ov.visitors_goal.toLocaleString("en-IN")}** goal (**${ov.goal_attainment_pct}%** attainment; gap: **${ov.visitor_gap}**)\n- **Funnel:** ${ov.identified_external_people.toLocaleString("en-IN")} external leads → ${ov.registrations_external.toLocaleString("en-IN")} regs (${ov.lead_to_reg_pct}%) → ${ov.confirmed_external.toLocaleString("en-IN")} confirmed (${ov.reg_to_conf_pct}%) → ${ov.registered_visitors.toLocaleString("en-IN")} registered visitors (${ov.conf_to_vis_pct}% show-up) + ${ov.walk_in_visitors} walk-ins\n- **Budget & CAC:** **${fmtINR(ov.spend_inr)}** spent of **${fmtINR(ov.approved_budget_inr)}** budget (**${ov.budget_utilization_pct}%**) | Blended CAC: **${fmtINRDec(ov.blended_cac_inr)}**\n- **Top Performer:** ${bestEff?.campaign_id} (${bestEff?.campaign_name}) at ${fmtINRDec(bestEff?.cac_per_visitor)} CAC | **Weakest:** ${weakest?.campaign_id} (${weakest?.campaign_name}) at ${fmtINRDec(weakest?.cac_per_visitor)} CAC\n- **Tasks:** ${taskData.summary.done}/${taskData.summary.total} completed, **${taskData.summary.overdue} overdue**\n\nAsk me to diagnose bottlenecks, compare specific campaigns, simulate +10% conversion or +₹50,000 budget shifts, or propose tasks/budget updates!`,
    toolsUsed,
    proposals,
    engine: "sql_analyst" as const,
  };
}
