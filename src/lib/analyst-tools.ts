import { computeAnalytics } from "./analytics";
import { getDb, getTodayIST } from "./db";

export type ActionType = "create_task" | "update_campaign_budget" | "update_campaign_status" | "update_target";

export interface ProposalInput {
  conversationId: string;
  actionType: ActionType;
  title: string;
  description: string;
  payload: Record<string, unknown>;
  rationale: string;
  expectedImpact: string;
}

export function toolGetOverviewMetrics(cutoffDate = "latest") {
  const data = computeAnalytics({ cutoffDate });
  return {
    cutoff_date: data.meta.cutoff_date,
    today_ist: data.meta.today_ist,
    active_target: data.meta.active_target,
    overview: data.overview,
    top_performer: data.top_performer
      ? {
          campaign_id: data.top_performer.campaign_id,
          campaign_name: data.top_performer.campaign_name,
          cac_per_visitor: data.top_performer.cac_per_visitor,
          verified_visitors: data.top_performer.verified_visitors,
          conf_to_vis_pct: data.top_performer.conf_to_vis_pct,
        }
      : null,
    weakest_performer: data.weakest_performer
      ? {
          campaign_id: data.weakest_performer.campaign_id,
          campaign_name: data.weakest_performer.campaign_name,
          cac_per_visitor: data.weakest_performer.cac_per_visitor,
          verified_visitors: data.weakest_performer.verified_visitors,
          conf_to_vis_pct: data.weakest_performer.conf_to_vis_pct,
        }
      : null,
    task_summary: data.task_summary,
    sponsor_activations: data.sponsor_activations,
  };
}

export function toolGetCampaignPerformance(campaignId?: string, cutoffDate = "latest") {
  const data = computeAnalytics({ cutoffDate });
  if (campaignId && campaignId !== "all") {
    const match = data.campaigns.find(
      (c) => c.campaign_id.toLowerCase() === campaignId.toLowerCase() || c.campaign_name.toLowerCase().includes(campaignId.toLowerCase())
    );
    return {
      cutoff_date: data.meta.cutoff_date,
      campaign: match || null,
      all_campaign_ids: data.campaigns.map((c) => `${c.campaign_id}:${c.campaign_name}`),
    };
  }
  return {
    cutoff_date: data.meta.cutoff_date,
    campaigns: data.campaigns,
  };
}

export function toolGetEngagementDiagnostics(cutoffDate = "latest") {
  const data = computeAnalytics({ cutoffDate });
  return {
    cutoff_date: data.meta.cutoff_date,
    behavioral_segments: data.segments.behavioral,
    monthly_cohorts: data.segments.monthly_cohorts,
    registration_leakage: {
      total_external_registrations: data.overview.registrations_external,
      confirmed: data.overview.confirmed_external,
      cancelled: data.overview.cancelled_external,
      waitlisted: data.overview.waitlisted_external,
      interested: data.overview.interested_external,
      confirmed_no_shows: Math.max(0, data.overview.confirmed_external - data.overview.registered_visitors),
    },
    gate_and_day_metrics: {
      day_split: data.overview.day_split,
      data_quality: data.overview.data_quality,
    },
  };
}

export function toolGetTimeTrends(cutoffDate = "latest") {
  const data = computeAnalytics({ cutoffDate });
  return {
    cutoff_date: data.meta.cutoff_date,
    weekly_trends: data.trends_weekly,
    monthly_cohorts: data.segments.monthly_cohorts,
  };
}

export function toolGetTasks(status?: string, campaignId?: string) {
  const data = computeAnalytics();
  let tasks = data.tasks;
  if (status && status !== "all") {
    if (status === "overdue") tasks = tasks.filter((t) => t.is_overdue);
    else tasks = tasks.filter((t) => t.status === status);
  }
  if (campaignId && campaignId !== "all") {
    tasks = tasks.filter((t) => t.campaign_id === campaignId);
  }
  return {
    today_ist: data.meta.today_ist,
    summary: data.task_summary,
    tasks,
  };
}

export function toolRunWhatIfSimulation(params: {
  scenario_type: "conversion_lift" | "budget_addition" | "budget_reallocation";
  extra_budget_inr?: number;
  target_campaign_id?: string;
  source_campaign_id?: string;
  conversion_lift_pct?: number; // e.g., 10 for +10%
  stage?: "confirmed_to_visitor" | "lead_to_reg" | "end_to_end";
  cutoffDate?: string;
}) {
  const data = computeAnalytics({ cutoffDate: params.cutoffDate || "latest" });
  const ov = data.overview;

  if (params.scenario_type === "conversion_lift") {
    const lift = Number(params.conversion_lift_pct ?? 10);
    const factor = 1 + lift / 100;

    // Calculate both Relative (+10% multiplier) and Absolute (+10 percentage points) clearly!
    const baseConfToVis = ov.conf_to_vis_pct / 100;
    const baseLeadToReg = ov.lead_to_reg_pct / 100;

    // 1. Relative +10% on Confirmed -> Visitor
    const relShowUpRate = Math.min(1, baseConfToVis * factor);
    const relVisitorsFromConf = Math.round(ov.confirmed_external * relShowUpRate) + ov.walk_in_visitors;
    const relDeltaConfToVis = relVisitorsFromConf - ov.unique_verified_external_visitors;

    // 2. Absolute +10pp on Confirmed -> Visitor
    const absShowUpRate = Math.min(1, baseConfToVis + lift / 100);
    const absVisitorsFromConf = Math.round(ov.confirmed_external * absShowUpRate) + ov.walk_in_visitors;
    const absDeltaConfToVis = absVisitorsFromConf - ov.unique_verified_external_visitors;

    // 3. Relative +10% on Lead -> Registration (flowing through current Reg->Conf & Conf->Vis)
    const relLeadToReg = Math.min(1, baseLeadToReg * factor);
    const newRegs = Math.round(ov.campaign_identified_leads * relLeadToReg);
    const regToConf = ov.registrations_external > 0 ? ov.confirmed_external / ov.registrations_external : 0.893;
    const newConf = Math.round(newRegs * regToConf);
    const newVisFromLeads = Math.round(newConf * baseConfToVis) + ov.walk_in_visitors;
    const relDeltaLeadToReg = newVisFromLeads - ov.unique_verified_external_visitors;

    // 4. Relative +10% on overall Lead -> Visitor
    const relEndToEndVis = Math.round(ov.registered_visitors * factor) + ov.walk_in_visitors;
    const relDeltaEndToEnd = relEndToEndVis - ov.unique_verified_external_visitors;

    return {
      scenario: "conversion_lift",
      lift_pct: lift,
      current_visitors: ov.unique_verified_external_visitors,
      current_goal: ov.visitors_goal,
      current_gap: ov.visitor_gap,
      outcomes: {
        relative_plus_pct_confirmed_to_visitor: {
          new_rate_pct: Math.round(relShowUpRate * 1000) / 10,
          projected_visitors: relVisitorsFromConf,
          incremental_visitors: relDeltaConfToVis,
          gap_after: relVisitorsFromConf - ov.visitors_goal,
        },
        absolute_plus_pp_confirmed_to_visitor: {
          new_rate_pct: Math.round(absShowUpRate * 1000) / 10,
          projected_visitors: absVisitorsFromConf,
          incremental_visitors: absDeltaConfToVis,
          gap_after: absVisitorsFromConf - ov.visitors_goal,
        },
        relative_plus_pct_lead_to_reg: {
          new_rate_pct: Math.round(relLeadToReg * 1000) / 10,
          projected_registrations: newRegs,
          projected_visitors: newVisFromLeads,
          incremental_visitors: relDeltaLeadToReg,
        },
        relative_plus_pct_end_to_end: {
          projected_visitors: relEndToEndVis,
          incremental_visitors: relDeltaEndToEnd,
        },
      },
      assumptions: [
        "Walk-in visitors held constant at current baseline (" + ov.walk_in_visitors + ").",
        "Zero incremental media spend assumed (pure conversion-rate optimization).",
        "Assumes sufficient venue capacity and constant upstream lead quality.",
      ],
    };
  }

  // Budget addition or reallocation
  const extraBudget = Number(params.extra_budget_inr ?? 50000);
  const eligible = data.campaigns.filter((c) => c.cac_per_visitor !== null && c.cac_per_visitor > 0);
  const ranked = [...eligible].sort((a, b) => (a.cac_per_visitor || 99999) - (b.cac_per_visitor || 99999));

  const targetCamp =
    (params.target_campaign_id
      ? data.campaigns.find((c) => c.campaign_id.toLowerCase() === params.target_campaign_id!.toLowerCase() || c.campaign_name.toLowerCase().includes(params.target_campaign_id!.toLowerCase()))
      : null) || ranked[0];

  const estimates = ranked.map((c) => {
    const cac = c.cac_per_visitor || 135;
    const linearMax = Math.round(extraBudget / cac);
    const conservativeDiminishing = Math.round((extraBudget / cac) * 0.8); // 20% diminishing returns discount
    return {
      campaign_id: c.campaign_id,
      campaign_name: c.campaign_name,
      current_spend: c.spend_inr,
      current_cac: cac,
      conf_to_vis_pct: c.conf_to_vis_pct,
      opt_out_pct: c.opt_out_pct,
      linear_incremental_visitors: linearMax,
      conservative_incremental_visitors: conservativeDiminishing,
    };
  });

  return {
    scenario: params.scenario_type,
    extra_budget_inr: extraBudget,
    recommended_campaign: targetCamp
      ? {
          campaign_id: targetCamp.campaign_id,
          campaign_name: targetCamp.campaign_name,
          current_cac: targetCamp.cac_per_visitor,
          conf_to_vis_pct: targetCamp.conf_to_vis_pct,
          current_budget: targetCamp.budget_inr,
          current_spend: targetCamp.spend_inr,
        }
      : null,
    ranked_alternatives: estimates,
    assumptions: [
      "Linear upper bound assumes constant historical CAC (extraBudget / currentCAC).",
      "Conservative estimate applies a 20% marginal diminishing-returns discount (0.80x) when scaling spend in the same city/channel.",
      "Note: C05 Student Referrals has lowest historical CAC (₹69.09), while C04 College Partnerships has highest show-up quality (91.7%) and larger scalable campus capacity (₹80.52 CAC). Splitting across C05+C04 mitigates channel saturation.",
    ],
  };
}

export function toolCreateActionProposal(input: ProposalInput) {
  const db = getDb();
  const proposalId = `PROP-${String(Date.now()).slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`;
  const nowIso = new Date().toISOString();

  db.prepare(
    `INSERT INTO ai_action_proposals (proposal_id, conversation_id, action_type, title, description, payload_json, rationale, expected_impact, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
  ).run(
    proposalId,
    input.conversationId,
    input.actionType,
    input.title,
    input.description,
    JSON.stringify(input.payload),
    input.rationale,
    input.expectedImpact,
    nowIso
  );

  return {
    proposal_id: proposalId,
    status: "pending_user_confirmation",
    action_type: input.actionType,
    title: input.title,
    description: input.description,
    payload: input.payload,
    rationale: input.rationale,
    expected_impact: input.expectedImpact,
  };
}

export function executeApprovedProposal(proposalId: string) {
  const db = getDb();
  const prop = db.prepare("SELECT * FROM ai_action_proposals WHERE proposal_id = ?").get(proposalId) as {
    proposal_id: string;
    conversation_id: string;
    action_type: ActionType;
    title: string;
    description: string;
    payload_json: string;
    status: string;
  } | undefined;

  if (!prop) throw new Error(`Proposal ${proposalId} not found.`);
  if (prop.status !== "pending") throw new Error(`Proposal ${proposalId} is already ${prop.status}.`);

  const payload = JSON.parse(prop.payload_json) as Record<string, unknown>;
  const nowIso = new Date().toISOString();
  const today = getTodayIST();
  let executionResult: Record<string, unknown> = {};

  db.exec("BEGIN");
  try {
    if (prop.action_type === "create_task") {
      const taskId = `TSK-${String(Date.now()).slice(-6)}`;
      const ownerId = String(payload.owner_id || "T04");
      const ownerRow = db.prepare("SELECT owner_name FROM team_members WHERE owner_id = ?").get(ownerId) as { owner_name: string } | undefined;
      const ownerName = ownerRow?.owner_name || String(payload.owner_name || "Arjun Verma");
      const campId = payload.campaign_id ? String(payload.campaign_id) : null;
      const deadline = String(payload.deadline || today).slice(0, 10);

      db.prepare(
        `INSERT INTO tasks (task_id, title, description, campaign_id, owner_id, owner_name, priority, status, deadline, execution_notes, source, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'todo', ?, ?, 'ai_copilot', ?, ?)`
      ).run(
        taskId,
        String(payload.title || prop.title),
        String(payload.description || prop.description),
        campId,
        ownerId,
        ownerName,
        String(payload.priority || "high"),
        deadline,
        String(payload.execution_notes || `Approved from AI proposal ${proposalId}.`),
        nowIso,
        nowIso
      );
      executionResult = { created_task_id: taskId, owner_name: ownerName, campaign_id: campId, deadline };
    } else if (prop.action_type === "update_campaign_budget") {
      const campId = String(payload.campaign_id);
      const camp = db.prepare("SELECT campaign_name, budget_inr, notes FROM campaigns WHERE campaign_id = ?").get(campId) as {
        campaign_name: string;
        budget_inr: number;
        notes: string;
      } | undefined;
      if (!camp) throw new Error(`Campaign ${campId} no longer exists.`);
      const newBudget =
        payload.new_budget_inr !== undefined
          ? Math.max(0, Math.round(Number(payload.new_budget_inr)))
          : Math.max(0, Math.round(camp.budget_inr + Number(payload.delta_budget_inr || 0)));
      const newTargetVisitors =
        payload.new_target_visitors !== undefined ? Math.max(0, Math.round(Number(payload.new_target_visitors))) : undefined;

      if (newTargetVisitors !== undefined) {
        db.prepare("UPDATE campaigns SET budget_inr = ?, target_visitors = ?, notes = ? WHERE campaign_id = ?").run(
          newBudget,
          newTargetVisitors,
          `${camp.notes ? camp.notes + " | " : ""}[AI ${today}] ${prop.title}`,
          campId
        );
      } else {
        db.prepare("UPDATE campaigns SET budget_inr = ?, notes = ? WHERE campaign_id = ?").run(
          newBudget,
          `${camp.notes ? camp.notes + " | " : ""}[AI ${today}] ${prop.title}`,
          campId
        );
      }
      executionResult = { campaign_id: campId, campaign_name: camp.campaign_name, previous_budget: camp.budget_inr, new_budget: newBudget };
    } else if (prop.action_type === "update_campaign_status") {
      const campId = String(payload.campaign_id);
      const status = String(payload.status || "paused");
      db.prepare("UPDATE campaigns SET status = ? WHERE campaign_id = ?").run(status, campId);
      executionResult = { campaign_id: campId, new_status: status };
    } else if (prop.action_type === "update_target") {
      const latest = db.prepare("SELECT id FROM targets ORDER BY effective_at DESC LIMIT 1").get() as { id: number };
      if (payload.unique_external_visitors_goal !== undefined) {
        db.prepare("UPDATE targets SET unique_external_visitors_goal = ? WHERE id = ?").run(
          Math.round(Number(payload.unique_external_visitors_goal)),
          latest.id
        );
      }
      if (payload.marketing_budget_inr !== undefined) {
        db.prepare("UPDATE targets SET marketing_budget_inr = ? WHERE id = ?").run(
          Math.round(Number(payload.marketing_budget_inr)),
          latest.id
        );
      }
      executionResult = { updated_target_id: latest.id, ...payload };
    }

    db.prepare("UPDATE ai_action_proposals SET status = 'approved', resolved_at = ? WHERE proposal_id = ?").run(nowIso, proposalId);

    const msgId = `MSG-${Date.now()}`;
    db.prepare(
      `INSERT INTO ai_messages (message_id, conversation_id, role, content, metadata_json, created_at)
       VALUES (?, ?, 'assistant', ?, ?, ?)`
    ).run(
      msgId,
      prop.conversation_id,
      `Action approved & executed: **${prop.title}**.\n\nDatabase updated (${JSON.stringify(executionResult)}). Dashboard analytics, campaign views, and future AI queries now reflect this change.`,
      JSON.stringify({ executed_proposal_id: proposalId, execution_result: executionResult }),
      nowIso
    );
    db.prepare("UPDATE ai_conversations SET updated_at = ? WHERE conversation_id = ?").run(nowIso, prop.conversation_id);
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }

  return { proposal_id: proposalId, status: "approved", execution_result: executionResult };
}

export function rejectProposal(proposalId: string) {
  const db = getDb();
  const prop = db.prepare("SELECT * FROM ai_action_proposals WHERE proposal_id = ?").get(proposalId) as {
    proposal_id: string;
    conversation_id: string;
    title: string;
    status: string;
  } | undefined;
  if (!prop) throw new Error(`Proposal ${proposalId} not found.`);
  if (prop.status !== "pending") throw new Error(`Proposal ${proposalId} is already ${prop.status}.`);
  const nowIso = new Date().toISOString();
  db.prepare("UPDATE ai_action_proposals SET status = 'rejected', resolved_at = ? WHERE proposal_id = ?").run(nowIso, proposalId);
  db.prepare(
    `INSERT INTO ai_messages (message_id, conversation_id, role, content, metadata_json, created_at)
     VALUES (?, ?, 'assistant', ?, ?, ?)`
  ).run(
    `MSG-${Date.now()}`,
    prop.conversation_id,
    `Proposal rejected: **${prop.title}**. No database changes were applied.`,
    JSON.stringify({ rejected_proposal_id: proposalId }),
    nowIso
  );
  return { proposal_id: proposalId, status: "rejected" };
}
