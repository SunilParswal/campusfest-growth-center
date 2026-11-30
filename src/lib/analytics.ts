import { getDb, getTodayIST } from "./db";

export interface AnalyticsFilter {
  cutoffDate?: string; // "latest" or "YYYY-MM-DD"
  channel?: string;
  ownerId?: string;
  campaignId?: string;
}

export interface CampaignMetricRow {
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

export interface TaskRow {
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

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
function pct(num: number, den: number): number {
  return den > 0 ? round1((num / den) * 100) : 0;
}
function diffDays(targetDate: string, baseDate: string): number {
  const t = Date.parse(`${targetDate}T00:00:00Z`);
  const b = Date.parse(`${baseDate}T00:00:00Z`);
  return Math.round((t - b) / 86400000);
}

export function computeAnalytics(filters: AnalyticsFilter = {}) {
  const db = getDb();
  const todayIST = getTodayIST();
  const isLatest = !filters.cutoffDate || filters.cutoffDate === "latest";
  const cutoffDateStr = isLatest ? "2099-12-31" : filters.cutoffDate!;
  const cutoffTs = `${cutoffDateStr}T23:59:59+05:30`;

  const eventMeta = db.prepare("SELECT * FROM event_meta WHERE id = 1").get() as Record<string, unknown>;
  const allTargets = db.prepare("SELECT * FROM targets ORDER BY effective_at ASC").all() as Array<{
    id: number;
    effective_at: string;
    identified_external_people_goal: number;
    registration_goal: number;
    unique_external_visitors_goal: number;
    marketing_budget_inr: number;
    target_version: string;
  }>;

  let activeTarget = allTargets[0];
  for (const t of allTargets) {
    if (t.effective_at <= cutoffTs) activeTarget = t;
  }

  const teamMembers = db.prepare("SELECT * FROM team_members ORDER BY owner_id ASC").all() as Array<{
    owner_id: string;
    owner_name: string;
    role: string;
  }>;

  const campaignsAll = db.prepare("SELECT * FROM campaigns ORDER BY campaign_id ASC").all() as Array<{
    campaign_id: string;
    campaign_name: string;
    channel: string;
    target_audience: string;
    objective: string;
    owner_id: string;
    owner_name: string;
    created_at: string;
    planned_start_at: string;
    planned_end_at: string;
    budget_inr: number;
    target_registrations: number;
    target_visitors: number;
    status: string;
    strategy_bet: string;
    notes: string;
    is_custom: number;
  }>;

  const filteredCampaigns = campaignsAll.filter((c) => {
    if (filters.channel && filters.channel !== "all" && c.channel !== filters.channel) return false;
    if (filters.ownerId && filters.ownerId !== "all" && c.owner_id !== filters.ownerId) return false;
    if (filters.campaignId && filters.campaignId !== "all" && c.campaign_id !== filters.campaignId) return false;
    return true;
  });
  const allowedCampIds = new Set(filteredCampaigns.map((c) => c.campaign_id));
  const includeUnattributed =
    (!filters.channel || filters.channel === "all") &&
    (!filters.ownerId || filters.ownerId === "all") &&
    (!filters.campaignId || filters.campaignId === "all");

  // 1. Daily Marketing aggregates up to cutoffDateStr
  const dmRows = db
    .prepare("SELECT * FROM daily_marketing WHERE activity_date <= ? ORDER BY activity_date ASC")
    .all(cutoffDateStr) as Array<{
    activity_id: string;
    campaign_id: string;
    activity_date: string;
    impressions: number;
    clicks: number;
    reported_reach: number;
    landing_page_sessions: number;
    registration_starts: number;
    marketing_spend_inr: number;
    incremental_leads: number;
    incremental_registrations: number;
    incremental_confirmed: number;
    incremental_visitors: number;
    is_manual_entry: number;
  }>;

  const dmByCamp = new Map<
    string,
    {
      spend: number;
      impressions: number;
      clicks: number;
      reach: number;
      lp: number;
      regStarts: number;
      incLeads: number;
      incRegs: number;
      incConf: number;
      incVis: number;
    }
  >();
  for (const d of dmRows) {
    if (!allowedCampIds.has(d.campaign_id)) continue;
    let cur = dmByCamp.get(d.campaign_id);
    if (!cur) {
      cur = { spend: 0, impressions: 0, clicks: 0, reach: 0, lp: 0, regStarts: 0, incLeads: 0, incRegs: 0, incConf: 0, incVis: 0 };
      dmByCamp.set(d.campaign_id, cur);
    }
    cur.spend += Number(d.marketing_spend_inr || 0);
    cur.impressions += Number(d.impressions || 0);
    cur.clicks += Number(d.clicks || 0);
    cur.reach += Number(d.reported_reach || 0);
    cur.lp += Number(d.landing_page_sessions || 0);
    cur.regStarts += Number(d.registration_starts || 0);
    cur.incLeads += Number(d.incremental_leads || 0);
    cur.incRegs += Number(d.incremental_registrations || 0);
    cur.incConf += Number(d.incremental_confirmed || 0);
    cur.incVis += Number(d.incremental_visitors || 0);
  }

  // 2. People (filter external vs non-external)
  const peopleAll = db
    .prepare("SELECT * FROM people WHERE first_seen_at <= ?")
    .all(cutoffTs) as Array<{
    person_id: string;
    person_name: string;
    person_type: string;
    first_seen_at: string;
    first_touch_source: string;
    first_campaign_id: string | null;
    owner_id: string | null;
  }>;
  const peopleMap = new Map(peopleAll.map((p) => [p.person_id, p]));
  const extPeople = peopleAll.filter((p) => {
    if (p.person_type !== "external") return false;
    if (p.first_campaign_id) return allowedCampIds.has(p.first_campaign_id);
    return includeUnattributed;
  });
  const nonExternalPeopleCount = peopleAll.filter((p) => p.person_type !== "external").length;

  // 3. Interest & Engagement
  const ieRows = db
    .prepare("SELECT person_id, campaign_id, occurred_at, event_type FROM interest_engagement WHERE occurred_at <= ?")
    .all(cutoffTs) as Array<{ person_id: string; campaign_id: string; occurred_at: string; event_type: string }>;

  const ieByCampSets = new Map<string, { brochure: Set<string>; question: Set<string>; optOut: Set<string> }>();
  const ieByPersonTypes = new Map<string, Set<string>>();
  for (const e of ieRows) {
    const p = peopleMap.get(e.person_id);
    if (!p || p.person_type !== "external") continue;
    if (!ieByPersonTypes.has(e.person_id)) ieByPersonTypes.set(e.person_id, new Set());
    ieByPersonTypes.get(e.person_id)!.add(e.event_type);

    if (!allowedCampIds.has(e.campaign_id)) continue;
    let cSet = ieByCampSets.get(e.campaign_id);
    if (!cSet) {
      cSet = { brochure: new Set(), question: new Set(), optOut: new Set() };
      ieByCampSets.set(e.campaign_id, cSet);
    }
    if (e.event_type === "brochure_download") cSet.brochure.add(e.person_id);
    if (e.event_type === "event_question_submitted") cSet.question.add(e.person_id);
    if (e.event_type === "opted_out") cSet.optOut.add(e.person_id);
  }

  // 4. Registrations & Latest Eligible Full-State History <= cutoffTs
  const regRows = db
    .prepare("SELECT registration_id, person_id, campaign_id, registered_at FROM registrations WHERE registered_at <= ?")
    .all(cutoffTs) as Array<{ registration_id: string; person_id: string; campaign_id: string; registered_at: string }>;

  const rhRows = db
    .prepare("SELECT history_id, registration_id, effective_at, status FROM registration_history WHERE effective_at <= ?")
    .all(cutoffTs) as Array<{ history_id: string; registration_id: string; effective_at: string; status: string }>;

  const latestRH = new Map<string, { status: string; effective_at: string; history_id: string }>();
  for (const h of rhRows) {
    const prev = latestRH.get(h.registration_id);
    if (!prev || h.effective_at > prev.effective_at || (h.effective_at === prev.effective_at && h.history_id > prev.history_id)) {
      latestRH.set(h.registration_id, { status: h.status, effective_at: h.effective_at, history_id: h.history_id });
    }
  }

  const extRegs = regRows.filter((r) => {
    const p = peopleMap.get(r.person_id);
    return p?.person_type === "external" && allowedCampIds.has(r.campaign_id);
  });

  // 5. Check-ins <= cutoffTs
  const chkRows = db
    .prepare("SELECT event_id, person_id, registration_id, campaign_id, occurred_at, result, verification, source FROM checkins WHERE occurred_at <= ?")
    .all(cutoffTs) as Array<{
    event_id: string;
    person_id: string;
    registration_id: string | null;
    campaign_id: string | null;
    occurred_at: string;
    result: string;
    verification: string;
    source: string;
  }>;

  const verifiedExtCheckins = chkRows.filter((c) => {
    const p = peopleMap.get(c.person_id);
    if (!p || p.person_type !== "external") return false;
    if (c.result !== "admitted" || c.verification !== "verified") return false;
    if (c.campaign_id) return allowedCampIds.has(c.campaign_id);
    return includeUnattributed;
  });

  const uniqueExtVisitorsSet = new Set(verifiedExtCheckins.map((c) => c.person_id));
  const regVisitorSet = new Set(verifiedExtCheckins.filter((c) => c.registration_id).map((c) => c.person_id));
  const walkInVisitorSet = new Set(verifiedExtCheckins.filter((c) => !c.registration_id).map((c) => c.person_id));

  // Day 1 vs Day 2 check-in overlap
  const apr12Set = new Set<string>();
  const apr13Set = new Set<string>();
  for (const c of verifiedExtCheckins) {
    if (c.occurred_at.startsWith("2025-04-12")) apr12Set.add(c.person_id);
    else if (c.occurred_at.startsWith("2025-04-13")) apr13Set.add(c.person_id);
  }
  let bothDaysCount = 0;
  for (const pid of apr12Set) if (apr13Set.has(pid)) bothDaysCount++;

  // Gate anomalies (denied / pending / non-external)
  const deniedExtEvents = chkRows.filter((c) => peopleMap.get(c.person_id)?.person_type === "external" && c.result === "denied").length;
  const pendingExtEvents = chkRows.filter((c) => peopleMap.get(c.person_id)?.person_type === "external" && c.result === "pending").length;
  const neverAdmittedPeople = new Set(
    chkRows
      .filter((c) => peopleMap.get(c.person_id)?.person_type === "external" && (c.result !== "admitted" || c.verification !== "verified") && !uniqueExtVisitorsSet.has(c.person_id))
      .map((c) => c.person_id)
  ).size;
  const nonExternalCheckins = chkRows.filter((c) => peopleMap.get(c.person_id)?.person_type !== "external").length;

  // Build Campaign-level table
  let totalSpendFiltered = 0;
  let totalVisitorsFiltered = 0;

  const rawCampMetrics = filteredCampaigns.map((c) => {
    const dm = dmByCamp.get(c.campaign_id) || {
      spend: 0, impressions: 0, clicks: 0, reach: 0, lp: 0, regStarts: 0, incLeads: 0, incRegs: 0, incConf: 0, incVis: 0,
    };
    const campExtPeople = extPeople.filter((p) => p.first_campaign_id === c.campaign_id).length + dm.incLeads;
    const campRegs = extRegs.filter((r) => r.campaign_id === c.campaign_id);
    let conf = dm.incConf, canc = 0, wait = 0, intr = 0;
    for (const r of campRegs) {
      const st = latestRH.get(r.registration_id)?.status || "interested";
      if (st === "confirmed") conf++;
      else if (st === "cancelled") canc++;
      else if (st === "waitlisted") wait++;
      else intr++;
    }
    const campRegCount = campRegs.length + dm.incRegs;
    const campVisCount = new Set(verifiedExtCheckins.filter((ch) => ch.campaign_id === c.campaign_id).map((ch) => ch.person_id)).size + dm.incVis;
    const ieSets = ieByCampSets.get(c.campaign_id) || { brochure: new Set(), question: new Set(), optOut: new Set() };

    totalSpendFiltered += dm.spend;
    totalVisitorsFiltered += campVisCount;

    return {
      c,
      dm,
      campExtPeople,
      campRegCount,
      conf,
      canc,
      wait,
      intr,
      campVisCount,
      brochure: ieSets.brochure.size,
      question: ieSets.question.size,
      optOut: ieSets.optOut.size,
    };
  });

  // Include unattributed walk-ins in total visitor share denominator when unfiltered
  const walkInIncVis = includeUnattributed ? walkInVisitorSet.size : 0;
  const grandTotalVisitorsForShare = totalVisitorsFiltered + walkInIncVis;

  const campaignMetrics: CampaignMetricRow[] = rawCampMetrics.map((m) => {
    const spend = m.dm.spend;
    const budget = Number(m.c.budget_inr || 0);
    const cac = m.campVisCount > 0 ? round2(spend / m.campVisCount) : null;
    const costPerReg = m.campRegCount > 0 ? round2(spend / m.campRegCount) : null;
    const leadToReg = pct(m.campRegCount, m.campExtPeople);
    const regToConf = pct(m.conf, m.campRegCount);
    const confToVis = pct(m.campVisCount, m.conf);
    const leadToVis = pct(m.campVisCount, m.campExtPeople);
    const spendShare = totalSpendFiltered > 0 ? round1((spend / totalSpendFiltered) * 100) : 0;
    const visShare = grandTotalVisitorsForShare > 0 ? round1((m.campVisCount / grandTotalVisitorsForShare) * 100) : 0;
    const effRatio = spendShare > 0 ? round2(visShare / spendShare) : null;

    let tier: CampaignMetricRow["tier"] = "Solid";
    if (m.campVisCount === 0 && spend === 0) tier = "Watchlist";
    else if ((cac !== null && cac <= 85) || (confToVis >= 85 && leadToVis >= 65)) tier = "Top Performer";
    else if ((cac !== null && cac >= 200) || (m.conf > 0 && confToVis < 65)) tier = "Bottleneck";
    else if (m.c.target_visitors > 0 && m.campVisCount < m.c.target_visitors * 0.75) tier = "Watchlist";

    return {
      campaign_id: m.c.campaign_id,
      campaign_name: m.c.campaign_name,
      channel: m.c.channel,
      target_audience: m.c.target_audience,
      objective: m.c.objective,
      owner_id: m.c.owner_id,
      owner_name: m.c.owner_name,
      planned_start_at: m.c.planned_start_at,
      planned_end_at: m.c.planned_end_at,
      status: m.c.status,
      strategy_bet: m.c.strategy_bet,
      notes: m.c.notes,
      is_custom: m.c.is_custom,
      budget_inr: budget,
      target_registrations: m.c.target_registrations,
      target_visitors: m.c.target_visitors,
      spend_inr: spend,
      budget_utilization_pct: pct(spend, budget),
      impressions: m.dm.impressions,
      clicks: m.dm.clicks,
      ctr_pct: pct(m.dm.clicks, m.dm.impressions),
      reported_reach_sum: m.dm.reach,
      landing_page_sessions: m.dm.lp,
      anon_reg_starts: m.dm.regStarts,
      identified_leads: m.campExtPeople,
      brochure_downloads: m.brochure,
      event_questions: m.question,
      opt_outs: m.optOut,
      opt_out_pct: pct(m.optOut, m.campExtPeople),
      registrations: m.campRegCount,
      confirmed: m.conf,
      cancelled: m.canc,
      waitlisted: m.wait,
      interested: m.intr,
      verified_visitors: m.campVisCount,
      lead_to_reg_pct: leadToReg,
      reg_to_conf_pct: regToConf,
      conf_to_vis_pct: confToVis,
      lead_to_vis_pct: leadToVis,
      cost_per_reg: costPerReg,
      cac_per_visitor: cac,
      target_attainment_pct: m.c.target_visitors > 0 ? pct(m.campVisCount, m.c.target_visitors) : null,
      spend_share_pct: spendShare,
      visitor_share_pct: visShare,
      efficiency_ratio: effRatio,
      tier,
    };
  });

  // Aggregate Overall Totals
  const sumImpressions = campaignMetrics.reduce((s, r) => s + r.impressions, 0);
  const sumClicks = campaignMetrics.reduce((s, r) => s + r.clicks, 0);
  const sumLP = campaignMetrics.reduce((s, r) => s + r.landing_page_sessions, 0);
  const sumAnonStarts = campaignMetrics.reduce((s, r) => s + r.anon_reg_starts, 0);
  const sumReach = campaignMetrics.reduce((s, r) => s + r.reported_reach_sum, 0);
  const sumCampaignLeads = campaignMetrics.reduce((s, r) => s + r.identified_leads, 0);
  const walkInUnregLeads = includeUnattributed ? extPeople.filter((p) => !p.first_campaign_id).length : 0;
  const totalIdentifiedExternal = sumCampaignLeads + walkInUnregLeads;
  const totalRegsExternal = campaignMetrics.reduce((s, r) => s + r.registrations, 0);
  const totalConfirmedExternal = campaignMetrics.reduce((s, r) => s + r.confirmed, 0);
  const totalCancelledExternal = campaignMetrics.reduce((s, r) => s + r.cancelled, 0);
  const totalWaitlistedExternal = campaignMetrics.reduce((s, r) => s + r.waitlisted, 0);
  const totalInterestedExternal = campaignMetrics.reduce((s, r) => s + r.interested, 0);

  const manualIncVisitors = rawCampMetrics.reduce((s, r) => s + r.dm.incVis, 0);
  const totalVerifiedExternalVisitors = uniqueExtVisitorsSet.size + manualIncVisitors;
  const totalCampaignAllocatedBudget = campaignMetrics.reduce((s, r) => s + r.budget_inr, 0);
  const targetBudgetLimit = activeTarget?.marketing_budget_inr || totalCampaignAllocatedBudget;

  // Keep official Revised Plan goal as primary unless user edits target OR adds active custom campaign targets
  const customTargetsVisitors = campaignMetrics.filter((c) => c.is_custom === 1 && c.status !== "paused").reduce((s, r) => s + r.target_visitors, 0);
  const effectiveVisitorGoal =
    filters.campaignId && filters.campaignId !== "all"
      ? campaignMetrics[0]?.target_visitors || 0
      : (activeTarget?.unique_external_visitors_goal || 2200) + customTargetsVisitors;

  const customTargetsRegs = campaignMetrics.filter((c) => c.is_custom === 1 && c.status !== "paused").reduce((s, r) => s + r.target_registrations, 0);
  const effectiveRegGoal =
    filters.campaignId && filters.campaignId !== "all"
      ? campaignMetrics[0]?.target_registrations || 0
      : (activeTarget?.registration_goal || 3200) + customTargetsRegs;

  // Projected Final Outcome Calculation (Transparent, Data-Driven)
  const eventStart = String(eventMeta?.event_starts_at || "2025-04-12T10:00:00+05:30");
  const eventEnd = String(eventMeta?.event_ends_at || "2025-04-13T20:00:00+05:30");
  let projectedVisitors = totalVerifiedExternalVisitors;
  let projectionBasis = "Event window completed; equals verified actuals plus active custom campaign pipeline.";

  if (cutoffTs < eventStart) {
    // Mid-flight snapshot projection
    const startMs = Date.parse("2025-01-20T00:00:00+05:30");
    const curMs = Math.max(startMs + 86400000, Date.parse(cutoffTs));
    const endMs = Date.parse(eventStart);
    const elapsedDays = Math.max(1, (curMs - startMs) / 86400000);
    const remainingDays = Math.max(0, (endMs - curMs) / 86400000);
    const regRatePerDay = totalRegsExternal / elapsedDays;
    const expectedFutureRegs = Math.round(regRatePerDay * remainingDays * 0.9);
    const expectedConfirmRate = totalRegsExternal > 0 ? totalConfirmedExternal / totalRegsExternal : 0.88;
    const assumedShowUpRate = 0.77; // Conservative historical show-up prior
    const projectedFutureConf = Math.round((totalConfirmedExternal + expectedFutureRegs * expectedConfirmRate) * assumedShowUpRate);
    const projectedWalkIns = includeUnattributed ? 125 : 0;
    projectedVisitors = projectedFutureConf + projectedWalkIns;
    projectionBasis = `Pre-event snapshot (${cutoffDateStr}): ${totalConfirmedExternal} confirmed + ~${expectedFutureRegs} projected regs (${round1(regRatePerDay)}/day × ${Math.round(remainingDays)}d) at 77% show-up prior + ~${projectedWalkIns} walk-ins.`;
  } else {
    // Check if there are active custom campaigns with unfulfilled visitor targets or active pipeline
    const customActiveUpside = campaignMetrics
      .filter((c) => c.is_custom === 1 && c.status === "active")
      .reduce((s, c) => s + Math.max(0, Math.round((c.target_visitors - c.verified_visitors) * 0.75)), 0);
    if (customActiveUpside > 0) {
      projectedVisitors = totalVerifiedExternalVisitors + customActiveUpside;
      projectionBasis = `Realized ${totalVerifiedExternalVisitors} verified external visitors + ${customActiveUpside} projected from active custom campaign targets (75% attainment factor).`;
    } else if (cutoffTs >= eventStart && cutoffTs < eventEnd) {
      // Mid-event Day 1 only!
      projectedVisitors = Math.round(totalVerifiedExternalVisitors * 1.43);
      projectionBasis = `Mid-event snapshot (Day 1 only): projecting +43% incremental Day-2 unique arrivals based on multi-day attendance pattern.`;
    }
  }

  // 6. Behavioral Segment Diagnostics (External Confirmed Registrants)
  const confirmedExternalRegs = extRegs.filter((r) => (latestRH.get(r.registration_id)?.status || "interested") === "confirmed");
  const segmentDefs: Array<{ segment: string; predicate: (pid: string) => boolean }> = [
    { segment: "Submitted Event Question", predicate: (pid) => ieByPersonTypes.get(pid)?.has("event_question_submitted") ?? false },
    { segment: "Downloaded Brochure", predicate: (pid) => ieByPersonTypes.get(pid)?.has("brochure_download") ?? false },
    { segment: "No Brochure Download", predicate: (pid) => !(ieByPersonTypes.get(pid)?.has("brochure_download") ?? false) },
    { segment: "Nurture Email Sent", predicate: (pid) => ieByPersonTypes.get(pid)?.has("nurture_email_sent") ?? false },
    { segment: "No Nurture Email Sent", predicate: (pid) => !(ieByPersonTypes.get(pid)?.has("nurture_email_sent") ?? false) },
    { segment: "Nurture Email Opened", predicate: (pid) => ieByPersonTypes.get(pid)?.has("nurture_email_opened") ?? false },
    { segment: "Nurture Email Clicked", predicate: (pid) => ieByPersonTypes.get(pid)?.has("nurture_email_clicked") ?? false },
    { segment: "Opted Out of Nurture", predicate: (pid) => ieByPersonTypes.get(pid)?.has("opted_out") ?? false },
  ];

  const engagementSegments = segmentDefs.map((sd) => {
    let total = 0;
    let visited = 0;
    for (const r of confirmedExternalRegs) {
      if (sd.predicate(r.person_id)) {
        total++;
        if (uniqueExtVisitorsSet.has(r.person_id)) visited++;
      }
    }
    return {
      segment: sd.segment,
      confirmed_registrants: total,
      verified_visitors: visited,
      show_up_pct: pct(visited, total),
    };
  });

  // Registration Month Cohort
  const cohortMap = new Map<string, { confirmed: number; visited: number }>();
  for (const r of confirmedExternalRegs) {
    const m = r.registered_at.slice(0, 7);
    const cur = cohortMap.get(m) || { confirmed: 0, visited: 0 };
    cur.confirmed++;
    if (uniqueExtVisitorsSet.has(r.person_id)) cur.visited++;
    cohortMap.set(m, cur);
  }
  const monthlyCohorts = [...cohortMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, v]) => ({
      month,
      confirmed: v.confirmed,
      visited: v.visited,
      show_up_pct: pct(v.visited, v.confirmed),
    }));

  // 7. Weekly Trends Over Time
  const weekStart = (isoDate: string): string => {
    const dt = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
    const day = dt.getUTCDay();
    const diff = (day + 6) % 7; // Monday start
    dt.setUTCDate(dt.getUTCDate() - diff);
    return dt.toISOString().slice(0, 10);
  };
  const weeklyMap = new Map<
    string,
    { week: string; spend: number; impressions: number; clicks: number; leads: number; registrations: number; cancellations: number; opt_outs: number; visitors: number }
  >();
  const ensureW = (w: string) => {
    let cur = weeklyMap.get(w);
    if (!cur) {
      cur = { week: w, spend: 0, impressions: 0, clicks: 0, leads: 0, registrations: 0, cancellations: 0, opt_outs: 0, visitors: 0 };
      weeklyMap.set(w, cur);
    }
    return cur;
  };
  for (const d of dmRows) {
    if (!allowedCampIds.has(d.campaign_id)) continue;
    const w = ensureW(weekStart(d.activity_date));
    w.spend += Number(d.marketing_spend_inr || 0);
    w.impressions += Number(d.impressions || 0);
    w.clicks += Number(d.clicks || 0);
    w.leads += Number(d.incremental_leads || 0);
    w.registrations += Number(d.incremental_registrations || 0);
    w.visitors += Number(d.incremental_visitors || 0);
  }
  for (const p of extPeople) {
    ensureW(weekStart(p.first_seen_at)).leads++;
  }
  for (const r of extRegs) {
    ensureW(weekStart(r.registered_at)).registrations++;
  }
  const extRegIdSet = new Set(extRegs.map((x) => x.registration_id));
  for (const h of rhRows) {
    if (h.status === "cancelled" && extRegIdSet.has(h.registration_id)) {
      ensureW(weekStart(h.effective_at)).cancellations++;
    }
  }
  for (const e of ieRows) {
    if (e.event_type === "opted_out" && peopleMap.get(e.person_id)?.person_type === "external" && allowedCampIds.has(e.campaign_id)) {
      ensureW(weekStart(e.occurred_at)).opt_outs++;
    }
  }
  const seenVisitorWeek = new Set<string>();
  for (const ch of verifiedExtCheckins) {
    if (!seenVisitorWeek.has(ch.person_id)) {
      seenVisitorWeek.add(ch.person_id);
      ensureW(weekStart(ch.occurred_at)).visitors++;
    }
  }

  let cumSpend = 0;
  let cumLeads = 0;
  let cumRegs = 0;
  let cumVis = 0;
  const trendsWeekly = [...weeklyMap.values()]
    .sort((a, b) => a.week.localeCompare(b.week))
    .map((w) => {
      cumSpend += w.spend;
      cumLeads += w.leads;
      cumRegs += w.registrations;
      cumVis += w.visitors;
      return {
        ...w,
        cum_spend: cumSpend,
        cum_leads: cumLeads,
        cum_registrations: cumRegs,
        cum_visitors: cumVis,
      };
    });

  // 8. Tasks & Execution Metrics
  const campNameMap = new Map(campaignsAll.map((c) => [c.campaign_id, c.campaign_name]));
  const rawTasks = db.prepare("SELECT * FROM tasks ORDER BY deadline ASC, priority ASC").all() as Array<Omit<TaskRow, "campaign_name" | "is_overdue" | "days_until_due">>;
  const tasks: TaskRow[] = rawTasks.map((t) => {
    const daysLeft = diffDays(t.deadline, todayIST);
    return {
      ...t,
      campaign_name: t.campaign_id ? campNameMap.get(t.campaign_id) || t.campaign_id : null,
      is_overdue: t.status !== "done" && t.deadline < todayIST,
      days_until_due: daysLeft,
    };
  });

  const taskSummary = {
    total: tasks.length,
    todo: tasks.filter((t) => t.status === "todo").length,
    in_progress: tasks.filter((t) => t.status === "in_progress").length,
    done: tasks.filter((t) => t.status === "done").length,
    overdue: tasks.filter((t) => t.is_overdue).length,
    upcoming_7d: tasks.filter((t) => t.status !== "done" && t.days_until_due >= 0 && t.days_until_due <= 7).length,
  };

  // Top & Underperforming rankings
  const byVisitors = [...campaignMetrics].sort((a, b) => b.verified_visitors - a.verified_visitors);
  const byEfficiency = [...campaignMetrics].filter((c) => c.cac_per_visitor !== null).sort((a, b) => (a.cac_per_visitor || 99999) - (b.cac_per_visitor || 99999));

  const strategyBets = db.prepare("SELECT * FROM strategy_bets ORDER BY rank ASC").all();
  const sponsorActivations = db.prepare("SELECT * FROM sponsor_activations ORDER BY activation_id ASC").all();

  return {
    meta: {
      event_meta: eventMeta,
      cutoff_date: isLatest ? "latest" : cutoffDateStr,
      today_ist: todayIST,
      active_target: activeTarget,
      all_targets: allTargets,
      team_members: teamMembers,
      available_channels: [...new Set(campaignsAll.map((c) => c.channel))],
    },
    overview: {
      impressions: sumImpressions,
      clicks: sumClicks,
      ctr_pct: pct(sumClicks, sumImpressions),
      reported_reach_sum: sumReach,
      landing_page_sessions: sumLP,
      click_to_lp_pct: pct(sumLP, sumClicks),
      anon_reg_starts: sumAnonStarts,
      identified_external_people: totalIdentifiedExternal,
      campaign_identified_leads: sumCampaignLeads,
      walk_in_unregistered: walkInUnregLeads,
      identified_goal: activeTarget?.identified_external_people_goal || 3600,
      registrations_external: totalRegsExternal,
      registration_goal: effectiveRegGoal,
      confirmed_external: totalConfirmedExternal,
      cancelled_external: totalCancelledExternal,
      waitlisted_external: totalWaitlistedExternal,
      interested_external: totalInterestedExternal,
      unique_verified_external_visitors: totalVerifiedExternalVisitors,
      registered_visitors: regVisitorSet.size + manualIncVisitors,
      walk_in_visitors: includeUnattributed ? walkInVisitorSet.size : 0,
      visitors_goal: effectiveVisitorGoal,
      visitor_gap: totalVerifiedExternalVisitors - effectiveVisitorGoal,
      goal_attainment_pct: pct(totalVerifiedExternalVisitors, effectiveVisitorGoal),
      projected_final_visitors: projectedVisitors,
      projection_basis: projectionBasis,
      spend_inr: totalSpendFiltered,
      approved_budget_inr: targetBudgetLimit,
      campaign_allocated_budget_inr: totalCampaignAllocatedBudget,
      budget_utilization_pct: pct(totalSpendFiltered, targetBudgetLimit),
      blended_cac_inr: totalVerifiedExternalVisitors > 0 ? round2(totalSpendFiltered / totalVerifiedExternalVisitors) : 0,
      cost_per_registration_inr: totalRegsExternal > 0 ? round2(totalSpendFiltered / totalRegsExternal) : 0,
      cost_per_lead_inr: sumCampaignLeads > 0 ? round2(totalSpendFiltered / sumCampaignLeads) : 0,
      lp_to_lead_pct: pct(sumCampaignLeads, sumLP),
      lead_to_reg_pct: pct(totalRegsExternal, sumCampaignLeads),
      reg_to_conf_pct: pct(totalConfirmedExternal, totalRegsExternal),
      conf_to_vis_pct: pct(regVisitorSet.size + manualIncVisitors, totalConfirmedExternal),
      overall_lead_to_vis_pct: pct(totalVerifiedExternalVisitors, totalIdentifiedExternal),
      day_split: {
        apr12_visitors: apr12Set.size,
        apr13_visitors: apr13Set.size,
        both_days_visitors: bothDaysCount,
      },
      data_quality: {
        non_external_people_excluded: nonExternalPeopleCount,
        non_external_checkins_excluded: nonExternalCheckins,
        denied_external_checkins: deniedExtEvents,
        pending_external_checkins: pendingExtEvents,
        never_admitted_external_people: neverAdmittedPeople,
      },
    },
    campaigns: campaignMetrics,
    top_performer: byEfficiency[0] || byVisitors[0] || null,
    weakest_performer: byEfficiency[byEfficiency.length - 1] || null,
    segments: {
      behavioral: engagementSegments,
      monthly_cohorts: monthlyCohorts,
    },
    trends_weekly: trendsWeekly,
    tasks,
    task_summary: taskSummary,
    strategy_bets: strategyBets,
    sponsor_activations: sponsorActivations,
  };
}
