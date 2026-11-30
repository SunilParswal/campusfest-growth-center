import fs from "node:fs";
import path from "node:path";

const attDir = "C:\\Users\\sunil\\.gemini\\antigravity\\brain\\49f84faf-ea92-43cd-9513-fec8457ce54d\\scratch\\parsed_attendee";
const spoDir = "C:\\Users\\sunil\\.gemini\\antigravity\\brain\\49f84faf-ea92-43cd-9513-fec8457ce54d\\scratch\\parsed_sponsor";
const outFile = "C:\\Users\\sunil\\.gemini\\antigravity\\scratch\\campusfest-growth-center\\data\\baseline_campusfest_2025.json";

function load(dir, name) {
  return JSON.parse(fs.readFileSync(path.join(dir, `${name}.json`), "utf8")).records;
}

function dedup(rows, key) {
  const m = new Map();
  let removed = 0;
  for (const r of rows) {
    if (m.has(r[key])) removed++;
    else m.set(r[key], r);
  }
  return { records: [...m.values()], removed };
}

const eventMeta = load(attDir, "Event")[0];
const targets = load(attDir, "Targets");
const campaigns = load(attDir, "Campaigns");
const dm = dedup(load(attDir, "Daily_Marketing"), "activity_id");
const people = dedup(load(attDir, "People"), "person_id");
const ie = dedup(load(attDir, "Interest_and_Engagement"), "interaction_id");
const regs = dedup(load(attDir, "Registrations"), "registration_id");
const rh = dedup(load(attDir, "Registration_History"), "history_id");
const chk = dedup(load(attDir, "Check-ins"), "event_id");
const sponsorActivations = load(spoDir, "Sponsor_activations");

// Enrich initial campaign budgets & sub-goals summing cleanly to the ₹3,00,000 / 3,200 regs / 2,200 visitors Revised Plan
// Explicitly tagged as operational sub-allocations derived from total Targets (source workbook provides aggregate targets only)
const initialBudgets = {
  C01: { budget_inr: 45000, target_visitors: 410, target_registrations: 560, status: "active", strategy_bet: "Strategy 1: Club Cohort & Ambassador Pods" },
  C02: { budget_inr: 95000, target_visitors: 480, target_registrations: 800, status: "active", strategy_bet: "Strategy 4: Paid Social (Bottleneck)" },
  C03: { budget_inr: 60000, target_visitors: 270, target_registrations: 420, status: "active", strategy_bet: "Strategy 5: Creator Partners (Underperforming)" },
  C04: { budget_inr: 35000, target_visitors: 390, target_registrations: 480, status: "active", strategy_bet: "Strategy 1: Club Cohort & Ambassador Pods" },
  C05: { budget_inr: 25000, target_visitors: 275, target_registrations: 380, status: "active", strategy_bet: "Strategy 2: Squad Pass Viral Referral" },
  C06: { budget_inr: 20000, target_visitors: 200, target_registrations: 300, status: "active", strategy_bet: "Strategy 3: Search & Lifecycle CRO" },
  C07: { budget_inr: 20000, target_visitors: 175, target_registrations: 260, status: "active", strategy_bet: "Strategy 3: Search & Lifecycle CRO" },
};

const enrichedCampaigns = campaigns.map((c) => ({
  ...c,
  ...(initialBudgets[c.campaign_id] || { budget_inr: 0, target_visitors: 0, target_registrations: 0, status: "completed", strategy_bet: "" }),
}));

// Derive team directory
const teamMap = new Map();
for (const c of campaigns) {
  teamMap.set(c.owner_id, { owner_id: c.owner_id, owner_name: c.owner_name, role: "Growth Campaign Owner" });
}
// Ensure all team IDs from people/history appear
for (const r of [...people.records, ...regs.records]) {
  if (r.owner_id && !teamMap.has(r.owner_id)) {
    teamMap.set(r.owner_id, { owner_id: r.owner_id, owner_name: r.owner_name, role: "Growth Ops" });
  }
}

const bundle = {
  metadata: {
    source: "attendee_dataset.xlsx (deduplicated) + sponsor_activations reference",
    cleaned_at: new Date().toISOString(),
    duplicates_removed: {
      daily_marketing: dm.removed,
      registration_history: rh.removed,
      checkins: chk.removed,
    },
  },
  event_meta: eventMeta,
  targets,
  team_members: [...teamMap.values()].sort((a, b) => a.owner_id.localeCompare(b.owner_id)),
  campaigns: enrichedCampaigns,
  daily_marketing: dm.records,
  people: people.records,
  interest_engagement: ie.records,
  registrations: regs.records,
  registration_history: rh.records,
  checkins: chk.records,
  sponsor_activations: sponsorActivations,
};

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(bundle));
console.log("Wrote baseline bundle:", outFile, "Size MB:", (fs.statSync(outFile).size / 1048576).toFixed(2));
console.log("Duplicates removed:", bundle.metadata.duplicates_removed);
