import assert from "node:assert/strict";

const BASE = process.env.QA_BASE_URL || "http://127.0.0.1:3000";

async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Non-JSON response from ${path} (${res.status}): ${text.slice(0, 200)}`);
  }
  return { status: res.status, json };
}

async function run() {
  const results = [];
  const record = (name, pass, detail) => {
    results.push({ name, pass, detail });
    console.log(`${pass ? "PASS" : "FAIL"} | ${name} — ${detail}`);
    if (!pass) throw new Error(`Failed test: ${name} (${detail})`);
  };

  // 0. Ensure clean baseline
  const reset0 = await req("/api/reset", { method: "POST", body: JSON.stringify({ preserveChats: false }) });
  assert.equal(reset0.status, 200);

  // 1. Baseline Analytics Verification
  const a0 = (await req("/api/analytics")).json;
  const ov = a0.overview;
  record("Baseline Visitors", ov.unique_verified_external_visitors === 2050, `visitors=${ov.unique_verified_external_visitors} (expected 2050)`);
  record("Baseline Visitor Breakdown", ov.registered_visitors === 1925 && ov.walk_in_visitors === 125, `reg=${ov.registered_visitors}, walkin=${ov.walk_in_visitors}`);
  record("Baseline Regs & Status", ov.registrations_external === 2800 && ov.confirmed_external === 2500 && ov.cancelled_external === 183 && ov.waitlisted_external === 88 && ov.interested_external === 29, `regs=${ov.registrations_external}, conf=${ov.confirmed_external}`);
  record("Baseline Spend & CAC", ov.spend_inr === 274000 && ov.blended_cac_inr === 133.66, `spend=${ov.spend_inr}, cac=${ov.blended_cac_inr}`);
  record("Baseline Funnel Conversions", ov.lead_to_reg_pct === 80 && ov.conf_to_vis_pct === 77, `L->R=${ov.lead_to_reg_pct}%, Conf->Vis=${ov.conf_to_vis_pct}%`);
  record("Data Hygiene Exclusions", ov.data_quality.non_external_people_excluded === 60 && ov.data_quality.denied_external_checkins === 50 && ov.data_quality.pending_external_checkins === 30, `excluded=${ov.data_quality.non_external_people_excluded}`);

  const c04 = a0.campaigns.find((c) => c.campaign_id === "C04");
  const c02 = a0.campaigns.find((c) => c.campaign_id === "C02");
  const c03 = a0.campaigns.find((c) => c.campaign_id === "C03");
  const c05 = a0.campaigns.find((c) => c.campaign_id === "C05");
  record("Campaign Funnel Values", c04.verified_visitors === 385 && c02.verified_visitors === 340 && c03.verified_visitors === 175 && c05.verified_visitors === 275, `C04=${c04.verified_visitors}, C02=${c02.verified_visitors}, C03=${c03.verified_visitors}, C05=${c05.verified_visitors}`);

  // 2. Snapshot Time-Travel Verification (Read me IST EOD rule)
  const snapLaunch = (await req("/api/analytics?cutoffDate=2025-03-14")).json;
  const snapRev = (await req("/api/analytics?cutoffDate=2025-03-15")).json;
  record(
    "IST Snapshot Targets & No Leakage",
    snapLaunch.meta.active_target.unique_external_visitors_goal === 1800 &&
      snapLaunch.overview.unique_verified_external_visitors === 0 &&
      snapLaunch.overview.projected_final_visitors > 0 &&
      snapRev.meta.active_target.unique_external_visitors_goal === 2200,
    `Mar14 goal=${snapLaunch.meta.active_target.unique_external_visitors_goal} vis=${snapLaunch.overview.unique_verified_external_visitors} proj=${snapLaunch.overview.projected_final_visitors} | Mar15 goal=${snapRev.meta.active_target.unique_external_visitors_goal}`
  );

  // 3. Campaign CRUD + Metrics Recording + Cascade Delete
  const cCreate = await req("/api/campaigns", {
    method: "POST",
    body: JSON.stringify({
      campaign_name: "Bengaluru Metro QR Sprint",
      channel: "metro_qr",
      owner_id: "T03",
      budget_inr: 40000,
      target_registrations: 300,
      target_visitors: 250,
      status: "active",
    }),
  });
  assert.equal(cCreate.status, 201);
  const newCampId = cCreate.json.campaign_id;

  const mCreate = await req(`/api/campaigns/${newCampId}/metrics`, {
    method: "POST",
    body: JSON.stringify({
      activity_date: "2026-11-30",
      marketing_spend_inr: 25000,
      impressions: 20000,
      clicks: 900,
      incremental_leads: 200,
      incremental_registrations: 170,
      incremental_confirmed: 160,
      incremental_visitors: 150,
    }),
  });
  assert.equal(mCreate.status, 201);
  const aAfterCamp = (await req("/api/analytics")).json;
  record(
    "Campaign Create + Record Metrics Live Propagation",
    aAfterCamp.overview.unique_verified_external_visitors === 2200 && aAfterCamp.overview.spend_inr === 299000,
    `visitors=${aAfterCamp.overview.unique_verified_external_visitors}, spend=${aAfterCamp.overview.spend_inr}`
  );

  const cPatch = await req(`/api/campaigns/${newCampId}`, {
    method: "PATCH",
    body: JSON.stringify({ budget_inr: 55000, status: "paused" }),
  });
  assert.equal(cPatch.status, 200);
  const patchedCamp = cPatch.json.analytics.campaigns.find((c) => c.campaign_id === newCampId);
  record("Campaign Edit Persistence", patchedCamp.budget_inr === 55000 && patchedCamp.status === "paused", `budget=${patchedCamp.budget_inr}, status=${patchedCamp.status}`);

  const cDel = await req(`/api/campaigns/${newCampId}`, { method: "DELETE" });
  assert.equal(cDel.status, 200);
  record(
    "Campaign Delete Cascade",
    cDel.json.analytics.overview.unique_verified_external_visitors === 2050 && cDel.json.analytics.overview.spend_inr === 274000,
    `restored visitors=${cDel.json.analytics.overview.unique_verified_external_visitors}, spend=${cDel.json.analytics.overview.spend_inr}`
  );

  // 4. Task CRUD + Overdue tracking
  const tCreate = await req("/api/tasks", {
    method: "POST",
    body: JSON.stringify({
      title: "QA Verification Task",
      campaign_id: "C04",
      owner_id: "T03",
      priority: "high",
      deadline: "2026-12-05",
      execution_notes: "Initial test note",
    }),
  });
  assert.equal(tCreate.status, 201);
  const tId = tCreate.json.task_id;
  const tPatch = await req(`/api/tasks/${tId}`, {
    method: "PATCH",
    body: JSON.stringify({ status: "done", execution_notes: "Verified done" }),
  });
  assert.equal(tPatch.status, 200);
  const updatedTask = tPatch.json.tasks.find((t) => t.task_id === tId);
  record("Task Create + Update Status", updatedTask.status === "done" && updatedTask.execution_notes === "Verified done", `task=${tId}, status=${updatedTask.status}`);
  await req(`/api/tasks/${tId}`, { method: "DELETE" });

  // 5. AI Growth Analyst: Required Questions, Follow-ups, Uncertainty & Approval Workflow
  const ask = async (msg) => {
    const r = await req("/api/chat", { method: "POST", body: JSON.stringify({ message: msg, cutoffDate: "latest" }) });
    assert.equal(r.status, 200);
    return r.json;
  };

  const qBest = await ask("Which campaign is generating the best results?");
  record("AI Best Campaign Grounding", qBest.reply.includes("C05") && qBest.reply.includes("69.09"), `tools=${qBest.toolsUsed.join(",")}`);

  const qBehind = await ask("Why are we behind our growth target?");
  record("AI Bottleneck Diagnosis", qBehind.reply.includes("2,050") && qBehind.reply.includes("2,200") && qBehind.reply.includes("-150"), `diagnosed -150 gap`);

  const q50k = await ask("Which campaign should receive an additional ₹50,000?");
  record("AI +₹50,000 Allocation + Proposal", q50k.reply.includes("C05") && q50k.reply.includes("C04") && q50k.proposals.some((p) => p.status === "pending"), `proposals=${q50k.proposals.length}`);

  const qConv = await ask("What happens if our conversion rate improves by 10%?");
  record("AI +10% Conversion What-If", qConv.reply.includes("2,243") && qConv.reply.includes("2,300"), `computed both +10% relative & +10pp`);

  const qSegment = await ask("Which audience segment should we prioritize?");
  record("AI Segment Prioritization", qSegment.reply.includes("82.4%") && qSegment.reply.includes("85.7%"), `cited brochure & question signals`);

  const qBurn = await ask("Which campaigns are consuming budget without delivering results?");
  record("AI Budget Burn Detection", qBurn.reply.includes("C03") && qBurn.reply.includes("C02"), `identified C03 + C02`);

  const qThree = await ask("What are the three most important actions for the team this week?");
  record("AI Weekly Priorities + Live Tasks", qThree.reply.includes("TSK-") && qThree.reply.includes("OVERDUE"), `referenced live overdue tasks`);

  // End-to-End Approval Workflow: Propose Task -> Verify NOT created yet -> Approve -> Verify DB created -> Follow-up reflects it!
  const beforeTasks = (await req("/api/tasks")).json.task_summary.total;
  const qProposeTask = await ask("Create a task to improve the weakest-performing campaign.");
  const pendingTaskProp = qProposeTask.proposals.find((p) => p.status === "pending" && p.action_type === "create_task");
  const duringTasks = (await req("/api/tasks")).json.task_summary.total;
  record("AI Requires Confirmation Before Mutation", Boolean(pendingTaskProp) && beforeTasks === duringTasks, `tasks unchanged (${beforeTasks}) before user confirmation`);

  const approveRes = await req(`/api/proposals/${pendingTaskProp.proposal_id}/resolve`, {
    method: "POST",
    body: JSON.stringify({ decision: "approve" }),
  });
  assert.equal(approveRes.status, 200);
  const afterTasks = (await req("/api/tasks")).json.task_summary.total;
  record("Approval Executes DB Task Creation", afterTasks === beforeTasks + 1, `tasks=${beforeTasks} -> ${afterTasks}`);

  // Follow-up Context + Unfamiliar Question + Uncertainty Handling
  const qFollow = await ask("Compare C03 to the top performer.");
  record("AI Follow-up Comparison", qFollow.reply.includes("C03") && qFollow.reply.includes("C05") && qFollow.reply.includes("337.14"), `side-by-side table rendered`);

  const qUnfamiliar = await ask("How many unique visitors attended Day 1 vs Day 2 and both days?");
  record("AI Unfamiliar Query (Day Split)", qUnfamiliar.reply.includes("1,430") && qUnfamiliar.reply.includes("1,345") && qUnfamiliar.reply.includes("725"), `D1=1430, D2=1345, Both=725`);

  const qUnknown1 = await ask("What is the age and gender breakdown of our attendees?");
  record("AI Uncertainty Handling (Demographics)", qUnknown1.reply.toLowerCase().includes("does **not** contain") || qUnknown1.reply.toLowerCase().includes("cannot answer"), `honestly flagged missing demographics`);

  const qUnknown2 = await ask("How much sponsorship cash did Beardo transfer to our bank account?");
  record("AI Uncertainty Handling (Sponsor Cash)", qUnknown2.reply.toLowerCase().includes("does **not** contain") && qUnknown2.reply.includes("Beardo"), `honestly flagged missing bank receipt data`);

  // Mutate underlying data & verify AI dynamically updates!
  await req("/api/targets", { method: "PATCH", body: JSON.stringify({ unique_external_visitors_goal: 3000 }) });
  const qMutated = await ask("Why are we behind our growth target?");
  record("AI Reacts Dynamically to Mutated DB", qMutated.reply.includes("3,000") && qMutated.reply.includes("-950"), `detected updated 3,000 goal & -950 gap`);

  // Restore clean baseline at end of QA run
  await req("/api/reset", { method: "POST", body: JSON.stringify({ preserveChats: false }) });
  const finalCheck = (await req("/api/analytics")).json;
  record("Final Baseline Restore", finalCheck.overview.unique_verified_external_visitors === 2050 && finalCheck.overview.visitors_goal === 2200, `clean 2050/2200 state restored`);

  console.log(`\nALL ${results.length} QA CHECKS PASSED!`);
}

run().catch((err) => {
  console.error("QA FAILED:", err);
  process.exit(1);
});
