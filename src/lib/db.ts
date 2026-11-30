import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { STRATEGY_BETS_SEED } from "./strategy-data";

export interface BaselineBundle {
  metadata: {
    source: string;
    cleaned_at: string;
    duplicates_removed: Record<string, number>;
  };
  event_meta: {
    event_name: string;
    history_start: string;
    history_end: string;
    event_starts_at: string;
    event_ends_at: string;
    timezone: string;
    currency: string;
    fictional: boolean;
  };
  targets: Array<{
    effective_at: string;
    identified_external_people_goal: number;
    registration_goal: number;
    unique_external_visitors_goal: number;
    marketing_budget_inr: number;
    target_version: string;
  }>;
  team_members: Array<{ owner_id: string; owner_name: string; role: string }>;
  campaigns: Array<{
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
  }>;
  daily_marketing: Array<{
    activity_id: string;
    campaign_id: string;
    campaign_name: string;
    owner_id: string;
    owner_name: string;
    activity_date: string;
    impressions: number;
    clicks: number;
    reported_reach: number;
    landing_page_sessions: number;
    registration_starts: number;
    marketing_spend_inr: number;
    platform: string;
  }>;
  people: Array<{
    person_id: string;
    person_name: string;
    person_type: string;
    first_seen_at: string;
    first_touch_source: string;
    first_campaign_id: string | null;
    first_campaign_name: string | null;
    owner_id: string | null;
    owner_name: string | null;
  }>;
  interest_engagement: Array<{
    interaction_id: string;
    person_id: string;
    campaign_id: string;
    owner_id: string | null;
    occurred_at: string;
    event_type: string;
    detail: string;
  }>;
  registrations: Array<{
    registration_id: string;
    person_id: string;
    campaign_id: string;
    owner_id: string | null;
    registered_at: string;
  }>;
  registration_history: Array<{
    history_id: string;
    registration_id: string;
    person_id: string;
    campaign_id: string;
    owner_id: string | null;
    effective_at: string;
    status: string;
  }>;
  checkins: Array<{
    event_id: string;
    person_id: string;
    registration_id: string | null;
    campaign_id: string | null;
    owner_id: string | null;
    occurred_at: string;
    result: string;
    verification: string;
    source: string;
  }>;
  sponsor_activations: Array<{
    activation_id: string;
    brand_id: string;
    brand_name: string;
    opportunity_id: string;
    opportunity_name: string;
    attendee_campaign_id: string;
    attendee_campaign_name: string;
    activation_note: string;
    linked_at: string;
  }>;
}

const globalState = globalThis as typeof globalThis & {
  __cfDb?: DatabaseSync;
  __cfBaseline?: BaselineBundle;
  __cfRuntimeGeminiKey?: string;
};

export function getRuntimeGeminiKey(): string | undefined {
  return globalState.__cfRuntimeGeminiKey || process.env.GEMINI_API_KEY || undefined;
}

export function setRuntimeGeminiKey(key: string | undefined) {
  globalState.__cfRuntimeGeminiKey = key?.trim() || undefined;
}

export function getTodayIST(): string {
  const now = new Date();
  const istMs = now.getTime() + 5.5 * 3600 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

function addDaysIST(baseDate: string, days: number): string {
  const dt = new Date(`${baseDate}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function getBaselineBundle(): BaselineBundle {
  if (!globalState.__cfBaseline) {
    const filePath = path.join(process.cwd(), "data", "baseline_campusfest_2025.json");
    globalState.__cfBaseline = JSON.parse(fs.readFileSync(filePath, "utf8")) as BaselineBundle;
  }
  return globalState.__cfBaseline;
}

function createSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS event_meta (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      event_name TEXT NOT NULL,
      history_start TEXT NOT NULL,
      history_end TEXT NOT NULL,
      event_starts_at TEXT NOT NULL,
      event_ends_at TEXT NOT NULL,
      timezone TEXT NOT NULL,
      currency TEXT NOT NULL,
      fictional INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS targets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      effective_at TEXT NOT NULL,
      identified_external_people_goal INTEGER NOT NULL,
      registration_goal INTEGER NOT NULL,
      unique_external_visitors_goal INTEGER NOT NULL,
      marketing_budget_inr INTEGER NOT NULL,
      target_version TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS team_members (
      owner_id TEXT PRIMARY KEY,
      owner_name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'Growth Team'
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      campaign_id TEXT PRIMARY KEY,
      campaign_name TEXT NOT NULL,
      channel TEXT NOT NULL,
      target_audience TEXT NOT NULL,
      objective TEXT NOT NULL,
      owner_id TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      created_at TEXT NOT NULL,
      planned_start_at TEXT NOT NULL,
      planned_end_at TEXT NOT NULL,
      budget_inr INTEGER NOT NULL DEFAULT 0,
      target_registrations INTEGER NOT NULL DEFAULT 0,
      target_visitors INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      strategy_bet TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      is_custom INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS daily_marketing (
      activity_id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL,
      campaign_name TEXT NOT NULL,
      owner_id TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      activity_date TEXT NOT NULL,
      impressions INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      reported_reach INTEGER NOT NULL DEFAULT 0,
      landing_page_sessions INTEGER NOT NULL DEFAULT 0,
      registration_starts INTEGER NOT NULL DEFAULT 0,
      marketing_spend_inr INTEGER NOT NULL DEFAULT 0,
      platform TEXT NOT NULL DEFAULT 'manual_entry',
      incremental_leads INTEGER NOT NULL DEFAULT 0,
      incremental_registrations INTEGER NOT NULL DEFAULT 0,
      incremental_confirmed INTEGER NOT NULL DEFAULT 0,
      incremental_visitors INTEGER NOT NULL DEFAULT 0,
      is_manual_entry INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (campaign_id) REFERENCES campaigns(campaign_id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_dm_camp_date ON daily_marketing(campaign_id, activity_date);

    CREATE TABLE IF NOT EXISTS people (
      person_id TEXT PRIMARY KEY,
      person_name TEXT NOT NULL,
      person_type TEXT NOT NULL,
      first_seen_at TEXT NOT NULL,
      first_touch_source TEXT NOT NULL,
      first_campaign_id TEXT,
      first_campaign_name TEXT,
      owner_id TEXT,
      owner_name TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_people_type_camp ON people(person_type, first_campaign_id);

    CREATE TABLE IF NOT EXISTS interest_engagement (
      interaction_id TEXT PRIMARY KEY,
      person_id TEXT NOT NULL,
      campaign_id TEXT NOT NULL,
      owner_id TEXT,
      occurred_at TEXT NOT NULL,
      event_type TEXT NOT NULL,
      detail TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_ie_person_type ON interest_engagement(person_id, event_type);
    CREATE INDEX IF NOT EXISTS idx_ie_camp_occ ON interest_engagement(campaign_id, occurred_at);

    CREATE TABLE IF NOT EXISTS registrations (
      registration_id TEXT PRIMARY KEY,
      person_id TEXT NOT NULL,
      campaign_id TEXT NOT NULL,
      owner_id TEXT,
      registered_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_reg_person ON registrations(person_id);
    CREATE INDEX IF NOT EXISTS idx_reg_camp_at ON registrations(campaign_id, registered_at);

    CREATE TABLE IF NOT EXISTS registration_history (
      history_id TEXT PRIMARY KEY,
      registration_id TEXT NOT NULL,
      person_id TEXT NOT NULL,
      campaign_id TEXT NOT NULL,
      owner_id TEXT,
      effective_at TEXT NOT NULL,
      status TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_rh_reg_eff ON registration_history(registration_id, effective_at);

    CREATE TABLE IF NOT EXISTS checkins (
      event_id TEXT PRIMARY KEY,
      person_id TEXT NOT NULL,
      registration_id TEXT,
      campaign_id TEXT,
      owner_id TEXT,
      occurred_at TEXT NOT NULL,
      result TEXT NOT NULL,
      verification TEXT NOT NULL,
      source TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_chk_person ON checkins(person_id);
    CREATE INDEX IF NOT EXISTS idx_chk_occ ON checkins(occurred_at, result, verification);

    CREATE TABLE IF NOT EXISTS sponsor_activations (
      activation_id TEXT PRIMARY KEY,
      brand_id TEXT NOT NULL,
      brand_name TEXT NOT NULL,
      opportunity_id TEXT NOT NULL,
      opportunity_name TEXT NOT NULL,
      attendee_campaign_id TEXT NOT NULL,
      attendee_campaign_name TEXT NOT NULL,
      activation_note TEXT NOT NULL,
      linked_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tasks (
      task_id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      campaign_id TEXT,
      owner_id TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'medium',
      status TEXT NOT NULL DEFAULT 'todo',
      deadline TEXT NOT NULL,
      execution_notes TEXT NOT NULL DEFAULT '',
      source TEXT NOT NULL DEFAULT 'manual',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS strategy_bets (
      bet_id TEXT PRIMARY KEY,
      rank INTEGER NOT NULL,
      decision TEXT NOT NULL,
      title TEXT NOT NULL,
      concept TEXT NOT NULL,
      target_segment TEXT NOT NULL,
      mapped_channels TEXT NOT NULL,
      baseline_visitors INTEGER NOT NULL,
      baseline_spend_inr INTEGER NOT NULL,
      target_visitors INTEGER NOT NULL,
      budget_inr INTEGER NOT NULL,
      rice_reach REAL NOT NULL,
      rice_impact REAL NOT NULL,
      rice_confidence REAL NOT NULL,
      rice_effort REAL NOT NULL,
      rice_score REAL NOT NULL,
      primary_kpi TEXT NOT NULL,
      critical_variables TEXT NOT NULL,
      leading_indicators TEXT NOT NULL,
      lagging_indicators TEXT NOT NULL,
      success_threshold TEXT NOT NULL,
      failure_threshold TEXT NOT NULL,
      scale_action TEXT NOT NULL,
      modify_action TEXT NOT NULL,
      stop_action TEXT NOT NULL,
      contingency_plan TEXT NOT NULL,
      risks TEXT NOT NULL,
      timeline TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_conversations (
      conversation_id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ai_messages (
      message_id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      metadata_json TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (conversation_id) REFERENCES ai_conversations(conversation_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ai_action_proposals (
      proposal_id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      action_type TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      rationale TEXT NOT NULL,
      expected_impact TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      resolved_at TEXT,
      FOREIGN KEY (conversation_id) REFERENCES ai_conversations(conversation_id) ON DELETE CASCADE
    );
  `);
}

export function seedBaselineData(db: DatabaseSync, preserveChats = false) {
  const bundle = getBaselineBundle();
  const today = getTodayIST();

  db.exec("BEGIN");
  try {
    db.exec(`
      DELETE FROM daily_marketing;
      DELETE FROM interest_engagement;
      DELETE FROM registration_history;
      DELETE FROM registrations;
      DELETE FROM checkins;
      DELETE FROM people;
      DELETE FROM sponsor_activations;
      DELETE FROM campaigns;
      DELETE FROM targets;
      DELETE FROM team_members;
      DELETE FROM event_meta;
      DELETE FROM tasks;
      DELETE FROM strategy_bets;
    `);
    if (!preserveChats) {
      db.exec(`
        DELETE FROM ai_action_proposals;
        DELETE FROM ai_messages;
        DELETE FROM ai_conversations;
      `);
    }

    const ev = bundle.event_meta;
    db.prepare(
      `INSERT INTO event_meta (id, event_name, history_start, history_end, event_starts_at, event_ends_at, timezone, currency, fictional)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(ev.event_name, ev.history_start, ev.history_end, ev.event_starts_at, ev.event_ends_at, ev.timezone, ev.currency, ev.fictional ? 1 : 0);

    const insTarget = db.prepare(
      `INSERT INTO targets (effective_at, identified_external_people_goal, registration_goal, unique_external_visitors_goal, marketing_budget_inr, target_version)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    for (const t of bundle.targets) {
      insTarget.run(
        t.effective_at,
        t.identified_external_people_goal,
        t.registration_goal,
        t.unique_external_visitors_goal,
        t.marketing_budget_inr,
        t.target_version
      );
    }

    const insTeam = db.prepare(`INSERT INTO team_members (owner_id, owner_name, role) VALUES (?, ?, ?)`);
    for (const tm of bundle.team_members) {
      insTeam.run(tm.owner_id, tm.owner_name, tm.role);
    }

    const insCamp = db.prepare(
      `INSERT INTO campaigns (campaign_id, campaign_name, channel, target_audience, objective, owner_id, owner_name, created_at, planned_start_at, planned_end_at, budget_inr, target_registrations, target_visitors, status, strategy_bet, notes, is_custom)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', 0)`
    );
    for (const c of bundle.campaigns) {
      insCamp.run(
        c.campaign_id,
        c.campaign_name,
        c.channel,
        c.target_audience,
        c.objective,
        c.owner_id,
        c.owner_name,
        c.created_at,
        c.planned_start_at,
        c.planned_end_at,
        c.budget_inr,
        c.target_registrations,
        c.target_visitors,
        c.status,
        c.strategy_bet
      );
    }

    const insDM = db.prepare(
      `INSERT INTO daily_marketing (activity_id, campaign_id, campaign_name, owner_id, owner_name, activity_date, impressions, clicks, reported_reach, landing_page_sessions, registration_starts, marketing_spend_inr, platform, incremental_leads, incremental_registrations, incremental_confirmed, incremental_visitors, is_manual_entry)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, 0)`
    );
    for (const d of bundle.daily_marketing) {
      insDM.run(
        d.activity_id,
        d.campaign_id,
        d.campaign_name,
        d.owner_id,
        d.owner_name,
        d.activity_date,
        d.impressions,
        d.clicks,
        d.reported_reach,
        d.landing_page_sessions,
        d.registration_starts,
        d.marketing_spend_inr,
        d.platform
      );
    }

    const insPerson = db.prepare(
      `INSERT INTO people (person_id, person_name, person_type, first_seen_at, first_touch_source, first_campaign_id, first_campaign_name, owner_id, owner_name)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const p of bundle.people) {
      insPerson.run(p.person_id, p.person_name, p.person_type, p.first_seen_at, p.first_touch_source, p.first_campaign_id, p.first_campaign_name, p.owner_id, p.owner_name);
    }

    const insIE = db.prepare(
      `INSERT INTO interest_engagement (interaction_id, person_id, campaign_id, owner_id, occurred_at, event_type, detail)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const e of bundle.interest_engagement) {
      insIE.run(e.interaction_id, e.person_id, e.campaign_id, e.owner_id, e.occurred_at, e.event_type, e.detail);
    }

    const insReg = db.prepare(
      `INSERT INTO registrations (registration_id, person_id, campaign_id, owner_id, registered_at)
       VALUES (?, ?, ?, ?, ?)`
    );
    for (const r of bundle.registrations) {
      insReg.run(r.registration_id, r.person_id, r.campaign_id, r.owner_id, r.registered_at);
    }

    const insRH = db.prepare(
      `INSERT INTO registration_history (history_id, registration_id, person_id, campaign_id, owner_id, effective_at, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const h of bundle.registration_history) {
      insRH.run(h.history_id, h.registration_id, h.person_id, h.campaign_id, h.owner_id, h.effective_at, h.status);
    }

    const insChk = db.prepare(
      `INSERT INTO checkins (event_id, person_id, registration_id, campaign_id, owner_id, occurred_at, result, verification, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const ch of bundle.checkins) {
      insChk.run(ch.event_id, ch.person_id, ch.registration_id, ch.campaign_id, ch.owner_id, ch.occurred_at, ch.result, ch.verification, ch.source);
    }

    const insSA = db.prepare(
      `INSERT INTO sponsor_activations (activation_id, brand_id, brand_name, opportunity_id, opportunity_name, attendee_campaign_id, attendee_campaign_name, activation_note, linked_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const sa of bundle.sponsor_activations) {
      insSA.run(sa.activation_id, sa.brand_id, sa.brand_name, sa.opportunity_id, sa.opportunity_name, sa.attendee_campaign_id, sa.attendee_campaign_name, sa.activation_note, sa.linked_at);
    }

    // Seed operational tasks directly linked to discovered bottlenecks
    const initialTasks = [
      {
        task_id: "TSK-001",
        title: "Audit Paid Social audience & pause static ad sets",
        description: "C02 consumed INR 93,000 (33.9% of spend) with 58.6% confirmed show-up and 12.2% opt-out. Restrict to Click-to-WhatsApp geofenced campus Reels + refundable token test.",
        campaign_id: "C02",
        owner_id: "T04",
        owner_name: "Arjun Verma",
        priority: "critical",
        status: "in_progress",
        deadline: addDaysIST(today, -2), // Intentionally overdue so overdue tracking works visibly on first load
        execution_notes: "Initial CPC at INR 13.54 is healthy, but lead-to-visitor is 35.4%. Adding pre-registration commitment gate.",
      },
      {
        task_id: "TSK-002",
        title: "Renegotiate Creator Partners to rev-share affiliate model",
        description: "C03 delivered worst CAC (INR 337.14) and 60.3% show-up on INR 59,000 spend. Replace flat fees with INR 150/verified check-in tracking links.",
        campaign_id: "C03",
        owner_id: "T05",
        owner_name: "Nisha Rao",
        priority: "high",
        status: "todo",
        deadline: addDaysIST(today, 2),
        execution_notes: "Align Beardo sponsor activation (L001) with micro-creator promo codes.",
      },
      {
        task_id: "TSK-003",
        title: "Expand College Partnerships bulk club cohort passes",
        description: "C04 achieved 91.7% confirmed show-up and INR 80.52 CAC. Onboard 15 additional Bengaluru technical & cultural clubs via 10+ bulk QR passes.",
        campaign_id: "C04",
        owner_id: "T03",
        owner_name: "Meera Iyer",
        priority: "high",
        status: "in_progress",
        deadline: addDaysIST(today, 4),
        execution_notes: "Brochure downloaders in C04 (403/500) drive strong club coordinator alignment.",
      },
      {
        task_id: "TSK-004",
        title: "Launch 3+1 Squad Pass viral referral flow",
        description: "C05 Student Referrals achieved lowest CAC (INR 69.09) and 85.9% show-up. Build post-registration WhatsApp squad unlock card.",
        campaign_id: "C05",
        owner_id: "T06",
        owner_name: "Dev Malhotra",
        priority: "high",
        status: "todo",
        deadline: addDaysIST(today, 5),
        execution_notes: "Also test Day-1 gate exit buddy QR to lift Day-2 attendance above 1,345.",
      },
      {
        task_id: "TSK-005",
        title: "Replace nurture email blasts with interactive schedule WhatsApp flow",
        description: "Nurture email sends showed near-zero show-up lift (77.2% vs 76.9%) and triggered 178 opt-outs, while brochure downloaders showed up at 82.4%.",
        campaign_id: "C07",
        owner_id: "T05",
        owner_name: "Nisha Rao",
        priority: "medium",
        status: "todo",
        deadline: addDaysIST(today, 7),
        execution_notes: "Target 88 waitlisted and 29 interested registrants first.",
      },
      {
        task_id: "TSK-006",
        title: "Reconcile gate scanner verification to eliminate denied/pending leakage",
        description: "60 unique external attendees were denied (50 events) or left pending/unverified (30 events) without subsequent verified entry.",
        campaign_id: "C01",
        owner_id: "T03",
        owner_name: "Meera Iyer",
        priority: "medium",
        status: "done",
        deadline: addDaysIST(today, -4),
        execution_notes: "SOP drafted for pre-event offline QR caching and manual backup verification desk.",
      },
    ];

    const insTask = db.prepare(
      `INSERT INTO tasks (task_id, title, description, campaign_id, owner_id, owner_name, priority, status, deadline, execution_notes, source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'seed', ?, ?)`
    );
    const nowIso = new Date().toISOString();
    for (const t of initialTasks) {
      insTask.run(t.task_id, t.title, t.description, t.campaign_id, t.owner_id, t.owner_name, t.priority, t.status, t.deadline, t.execution_notes, nowIso, nowIso);
    }

    const insBet = db.prepare(
      `INSERT INTO strategy_bets (bet_id, rank, decision, title, concept, target_segment, mapped_channels, baseline_visitors, baseline_spend_inr, target_visitors, budget_inr, rice_reach, rice_impact, rice_confidence, rice_effort, rice_score, primary_kpi, critical_variables, leading_indicators, lagging_indicators, success_threshold, failure_threshold, scale_action, modify_action, stop_action, contingency_plan, risks, timeline)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const b of STRATEGY_BETS_SEED) {
      insBet.run(
        b.bet_id, b.rank, b.decision, b.title, b.concept, b.target_segment, b.mapped_channels,
        b.baseline_visitors, b.baseline_spend_inr, b.target_visitors, b.budget_inr,
        b.rice_reach, b.rice_impact, b.rice_confidence, b.rice_effort, b.rice_score,
        b.primary_kpi, b.critical_variables, b.leading_indicators, b.lagging_indicators,
        b.success_threshold, b.failure_threshold, b.scale_action, b.modify_action,
        b.stop_action, b.contingency_plan, b.risks, b.timeline
      );
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function getDb(): DatabaseSync {
  if (!globalState.__cfDb) {
    const dbDir = process.env.SQLITE_DIR || (process.env.VERCEL ? "/tmp/campusfest-data" : path.join(process.cwd(), "data"));
    fs.mkdirSync(dbDir, { recursive: true });
    const dbPath = path.join(dbDir, "growth_center.db");
    const db = new DatabaseSync(dbPath);
    createSchema(db);
    const countRow = db.prepare("SELECT COUNT(*) as cnt FROM campaigns").get() as { cnt: number };
    if (countRow.cnt === 0) {
      seedBaselineData(db, false);
    }
    globalState.__cfDb = db;
  }
  return globalState.__cfDb;
}

export function resetDatabaseToBaseline(preserveChats = false) {
  const db = getDb();
  seedBaselineData(db, preserveChats);
}
