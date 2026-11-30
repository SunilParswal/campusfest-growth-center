export interface CampaignMetric {
  campaign_id: string;
  campaign_name: string;
  channel: string;
  target_audience: string;
  objective: string;
  owner_id: string;
  owner_name: string;
  planned_start_at: string;
  planned_end_at: string;
  status: string;
  strategy_bet: string;
  notes: string;
  is_custom: number;
  budget_inr: number;
  target_registrations: number;
  target_visitors: number;
  spend_inr: number;
  budget_utilization_pct: number;
  impressions: number;
  clicks: number;
  ctr_pct: number;
  reported_reach_sum: number;
  landing_page_sessions: number;
  anon_reg_starts: number;
  identified_leads: number;
  brochure_downloads: number;
  event_questions: number;
  opt_outs: number;
  opt_out_pct: number;
  registrations: number;
  confirmed: number;
  cancelled: number;
  waitlisted: number;
  interested: number;
  verified_visitors: number;
  lead_to_reg_pct: number;
  reg_to_conf_pct: number;
  conf_to_vis_pct: number;
  lead_to_vis_pct: number;
  cost_per_reg: number | null;
  cac_per_visitor: number | null;
  target_attainment_pct: number | null;
  spend_share_pct: number;
  visitor_share_pct: number;
  efficiency_ratio: number | null;
  tier: "Top Performer" | "Solid" | "Watchlist" | "Bottleneck";
}

export interface TaskItem {
  task_id: string;
  title: string;
  description: string;
  campaign_id: string | null;
  campaign_name: string | null;
  owner_id: string;
  owner_name: string;
  priority: "critical" | "high" | "medium" | "low";
  status: "todo" | "in_progress" | "done";
  deadline: string;
  execution_notes: string;
  source: string;
  created_at: string;
  updated_at: string;
  is_overdue: boolean;
  days_until_due: number;
}

export interface AnalyticsPayload {
  meta: {
    event_meta: {
      event_name: string;
      history_start: string;
      history_end: string;
      event_starts_at: string;
      event_ends_at: string;
      timezone: string;
      currency: string;
      fictional: number;
    };
    cutoff_date: string;
    today_ist: string;
    active_target: {
      id: number;
      effective_at: string;
      identified_external_people_goal: number;
      registration_goal: number;
      unique_external_visitors_goal: number;
      marketing_budget_inr: number;
      target_version: string;
    };
    team_members: Array<{ owner_id: string; owner_name: string; role: string }>;
    available_channels: string[];
  };
  overview: {
    impressions: number;
    clicks: number;
    ctr_pct: number;
    reported_reach_sum: number;
    landing_page_sessions: number;
    click_to_lp_pct: number;
    anon_reg_starts: number;
    identified_external_people: number;
    campaign_identified_leads: number;
    walk_in_unregistered: number;
    identified_goal: number;
    registrations_external: number;
    registration_goal: number;
    confirmed_external: number;
    cancelled_external: number;
    waitlisted_external: number;
    interested_external: number;
    unique_verified_external_visitors: number;
    registered_visitors: number;
    walk_in_visitors: number;
    visitors_goal: number;
    visitor_gap: number;
    goal_attainment_pct: number;
    projected_final_visitors: number;
    projection_basis: string;
    spend_inr: number;
    approved_budget_inr: number;
    campaign_allocated_budget_inr: number;
    budget_utilization_pct: number;
    blended_cac_inr: number;
    cost_per_registration_inr: number;
    cost_per_lead_inr: number;
    lp_to_lead_pct: number;
    lead_to_reg_pct: number;
    reg_to_conf_pct: number;
    conf_to_vis_pct: number;
    overall_lead_to_vis_pct: number;
    day_split: {
      apr12_visitors: number;
      apr13_visitors: number;
      both_days_visitors: number;
    };
    data_quality: {
      non_external_people_excluded: number;
      non_external_checkins_excluded: number;
      denied_external_checkins: number;
      pending_external_checkins: number;
      never_admitted_external_people: number;
    };
  };
  campaigns: CampaignMetric[];
  top_performer: CampaignMetric | null;
  weakest_performer: CampaignMetric | null;
  segments: {
    behavioral: Array<{
      segment: string;
      confirmed_registrants: number;
      verified_visitors: number;
      show_up_pct: number;
    }>;
    monthly_cohorts: Array<{
      month: string;
      confirmed: number;
      visited: number;
      show_up_pct: number;
    }>;
  };
  trends_weekly: Array<{
    week: string;
    spend: number;
    impressions: number;
    clicks: number;
    leads: number;
    registrations: number;
    cancellations: number;
    opt_outs: number;
    visitors: number;
    cum_spend: number;
    cum_leads: number;
    cum_registrations: number;
    cum_visitors: number;
  }>;
  tasks: TaskItem[];
  task_summary: {
    total: number;
    todo: number;
    in_progress: number;
    done: number;
    overdue: number;
    upcoming_7d: number;
  };
  strategy_bets: Array<{
    bet_id: string;
    rank: number;
    decision: string;
    title: string;
    concept: string;
    target_segment: string;
    mapped_channels: string;
    baseline_visitors: number;
    baseline_spend_inr: number;
    target_visitors: number;
    budget_inr: number;
    rice_reach: number;
    rice_impact: number;
    rice_confidence: number;
    rice_effort: number;
    rice_score: number;
    primary_kpi: string;
    critical_variables: string;
    leading_indicators: string;
    lagging_indicators: string;
    success_threshold: string;
    failure_threshold: string;
    scale_action: string;
    modify_action: string;
    stop_action: string;
    contingency_plan: string;
    risks: string;
    timeline: string;
  }>;
  sponsor_activations: Array<{
    activation_id: string;
    brand_name: string;
    attendee_campaign_id: string;
    attendee_campaign_name: string;
    activation_note: string;
    linked_at: string;
  }>;
  market_model: {
    city: string;
    rationale: Array<{ factor: string; evidence: string; sourceType: string }>;
    tam_students: number;
    sam_priority: number;
    segments: Array<{ name: string; size: number; reachable: number; rationale: string }>;
    venue_capacity_daily: number;
    budget_total_inr: number;
    budget_committed_inr: number;
    budget_reserve_inr: number;
    scenarios: {
      historical_2025: Record<string, string | number>;
      base_2026: Record<string, string | number>;
      stretch_2026: Record<string, string | number>;
    };
  };
  ai_status: {
    has_gemini_key: boolean;
    mode: "gemini_live" | "sql_analyst";
  };
}

export interface ChatMessage {
  message_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
  metadata?: {
    toolsUsed?: string[];
    engine?: string;
    fallbackReason?: string;
  } | null;
}

export interface ActionProposal {
  proposal_id: string;
  conversation_id: string;
  action_type: string;
  title: string;
  description: string;
  payload: Record<string, unknown>;
  rationale: string;
  expected_impact: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  resolved_at: string | null;
}
