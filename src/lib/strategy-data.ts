export interface StrategyBetSeed {
  bet_id: string;
  rank: number;
  decision: "DOUBLE DOWN" | "TEST & SCALE" | "SMALL-SCALE TEST" | "REJECT FLAT-FEE";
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
}

export const STRATEGY_BETS_SEED: StrategyBetSeed[] = [
  {
    bet_id: "BET-1",
    rank: 1,
    decision: "DOUBLE DOWN",
    title: "Inter-College Club Cohort Alliances & Ambassador Pods",
    concept:
      "Replace solo student outreach with institutional club MoUs across 50+ Bengaluru colleges (RVCE, BMSCE, PES, Christ, MSRIT, IIIT-B, Jain), bundling inter-college competition blocks, coordinator quotas, and bulk 10-25 pass QR cohorts.",
    target_segment:
      "Segment 1: ~150,000 high-intent tech, cultural, and management club members across top 60 Namma Metro-connected Bengaluru campuses.",
    mapped_channels: "C04 College Partnerships + C01 Campus Ambassadors",
    baseline_visitors: 775,
    baseline_spend_inr: 73000,
    target_visitors: 2150,
    budget_inr: 210000,
    rice_reach: 2150,
    rice_impact: 3.0,
    rice_confidence: 0.9,
    rice_effort: 2.0,
    rice_score: 2902.5,
    primary_kpi: "Confirmed-to-Verified Visitor Show-Up Rate & Cohort CAC",
    critical_variables: "Active campus pod retention, MoU turnaround time, exam/academic calendar collisions",
    leading_indicators: "Signed club MoUs/week, coordinator leaderboard shares, bulk QR cohort size (>=8/club), brochure downloads",
    lagging_indicators: "Confirmed club registrations, verified external check-ins, Cohort CAC (target <= INR 98)",
    success_threshold: ">=25 active colleges by T-5 wks; Cohort Lead->Reg >=85%; Show-up >=88%; CAC <= INR 100",
    failure_threshold: "<12 active clubs by T-5 wks or cohort confirmation rate <70%",
    scale_action: "Release +INR 35,000 from Dynamic Reserve to top 15 converting college pods as Pro-Nite VIP upgrades & shuttle passes.",
    modify_action: "Swap low-output ambassadors (<5 regs in 14d) and shift from broad flyers to competition-specific WhatsApp packs.",
    stop_action: "Freeze stipends for dormant campuses with 0 registrations after 14 days; reallocate slots to waitlist campuses.",
    contingency_plan: "If semester exam overlap hits >20% of target engineering colleges, pivot to Bengaluru BBA/BCom/Design campuses (Christ, St. Joseph's, Jain, Srishti).",
    risks: "Academic exam clashes in April; single-coordinator drop-off.",
    timeline: "T-10w to T-0w (MoUs locked by T-6w; bulk cohort registration push T-6w to T-2w)",
  },
  {
    bet_id: "BET-2",
    rank: 2,
    decision: "DOUBLE DOWN",
    title: "\"3+1 Squad Pass\" Viral Referral & Day-2 Buddy Loop",
    concept:
      "Productize peer referrals into a 3+1 Squad Pass (refer 3 verified friends -> unlock 4th VIP fast-lane entry + sponsor voucher) paired with an on-ground Day-1 exit QR to bring a friend on Day 2 (capturing walk-in velocity).",
    target_segment:
      "Segment 2: ~200,000 peer social circles of already-registered attendees + Day-1 walk-ins.",
    mapped_channels: "C05 Student Referrals + Walk-in Capture",
    baseline_visitors: 400,
    baseline_spend_inr: 19000,
    target_visitors: 1350,
    budget_inr: 115000,
    rice_reach: 1350,
    rice_impact: 3.0,
    rice_confidence: 0.85,
    rice_effort: 1.5,
    rice_score: 2295.0,
    primary_kpi: "Viral K-Factor (verified referred joins per registrant) & Referral CAC",
    critical_variables: "Share-card CTR on post-registration screen, fraud/duplicate self-referrals, Day-1 to Day-2 return rate",
    leading_indicators: "Post-reg share rate (%), referral link clicks/registrant, pending squad completions (2/3 filled)",
    lagging_indicators: "Verified referred visitors, Day-2 buddy walk-ins, Referral CAC (target <= INR 85)",
    success_threshold: "Post-reg share rate >=28%; K-factor >=0.35; Squad show-up >=86%; Referral CAC <= INR 90",
    failure_threshold: "K-factor <0.15 by T-4 wks or >10% flagged duplicate phone/college IDs",
    scale_action: "Unlock remaining +INR 25,000 reserve into instant 2+1 flash weekend drops & sponsor-funded merch perks.",
    modify_action: "Lower threshold from 3+1 to 2+1 buddy pass for incomplete squads (2/3) 7 days before event.",
    stop_action: "Cap cash-equivalent perks if fake-account fraud >8%; require .edu/college ID verification at gate.",
    contingency_plan: "Deploy Day-1 physical wristband buddy pass at gate exit if digital viral K-factor stalls below 0.25.",
    risks: "Duplicate/self-referral gaming; reward pool margin pressure.",
    timeline: "T-8w to Event Day 2 (Referral widget launch T-8w; flash squad sprints T-3w and Day 1)",
  },
  {
    bet_id: "BET-3",
    rank: 3,
    decision: "TEST & SCALE",
    title: "Commitment-Engineered Programme Funnel, Search & Lifecycle Rescue",
    concept:
      "Replace zero-lift nurture email blasts (0.3pp historical lift, 178 opt-outs) with an interactive schedule/brochure builder (82.4%-85.7% show-up signal), INR 99 refundable seat-lock token, WhatsApp waitlist recovery, and high-intent search/community SEO.",
    target_segment:
      "Segment 3 + Mid-Funnel Pipeline: High-intent searchers (C06), niche hobby communities (C07), plus 825 stalled leads & 300 waitlisted/cancelled/interested registrants.",
    mapped_channels: "C06 Organic Search + C07 Community Groups + Lifecycle CRO",
    baseline_visitors: 360,
    baseline_spend_inr: 30000,
    target_visitors: 850,
    budget_inr: 95000,
    rice_reach: 850,
    rice_impact: 2.0,
    rice_confidence: 0.8,
    rice_effort: 1.2,
    rice_score: 1133.3,
    primary_kpi: "Brochure/Schedule Interaction Rate & Confirmed-to-Visitor Lift",
    critical_variables: "Refundable token friction vs show-up gain, WhatsApp opt-out rate, scanner gate throughput",
    leading_indicators: "Interactive schedule completion %, event Q&A submissions, waitlist recovery rate, opt-out rate (<4%)",
    lagging_indicators: "Overall confirmed show-up rate (target >=84%), denied/pending gate error rate (<1%), organic/community visitors",
    success_threshold: "Schedule builder adoption >=55%; Refundable-lock cohort show-up >=88%; Opt-out <=4.0%",
    failure_threshold: "Refundable deposit reduces Lead->Reg conversion >15pp without >=10pp show-up gain, or opt-outs >6%",
    scale_action: "Roll out INR 99 refundable lock + WhatsApp calendar sync across 100% of Paid Social & Community flows.",
    modify_action: "Switch from mandatory INR 99 deposit to free Priority Fast-Lane QR + optional paid Pro-Nite seat add-on if form abandonment spikes.",
    stop_action: "Pause automated follow-up sequences immediately on any segment crossing 5% opt-out.",
    contingency_plan: "Pre-issue offline QR pass 24h before gates open + dedicated manual verification desk to eliminate 50 denied / 30 pending errors.",
    risks: "Deposit friction suppressing top-of-funnel volume; WhatsApp template fatigue.",
    timeline: "T-9w to T-0w (UX A/B test T-8w to T-6w; gate scanner dry-run T-1w)",
  },
  {
    bet_id: "BET-4",
    rank: 4,
    decision: "SMALL-SCALE TEST",
    title: "Deposit-Gated Click-to-WhatsApp Paid Social Pilot",
    concept:
      "Cap Paid Social at 15% of budget (down from 33.9% historical waste) and run a tightly geofenced (5 km campus & Metro corridors) Click-to-WhatsApp Reels experiment requiring micro-commitment before confirmation.",
    target_segment:
      "Segment 3: Broad metro student audience (18-24) via Instagram Reels around Koramangala, Indiranagar, Jayanagar, Whitefield, Electronic City.",
    mapped_channels: "C02 Paid Social (re-engineered)",
    baseline_visitors: 340,
    baseline_spend_inr: 93000,
    target_visitors: 450,
    budget_inr: 90000,
    rice_reach: 450,
    rice_impact: 1.5,
    rice_confidence: 0.55,
    rice_effort: 1.5,
    rice_score: 247.5,
    primary_kpi: "Effective CAC per Committed Registrant & Opt-out Rate",
    critical_variables: "Bengaluru fest-season CPM inflation (+18% GST), Reels CTR, WhatsApp-to-confirmed drop-off",
    leading_indicators: "CPC (<= INR 15), Click-to-WhatsApp start rate (>=35%), Brochure/Schedule engagement (>=45%), Opt-out (<6%)",
    lagging_indicators: "Confirmed registrations, Verified Visitor CAC (must beat <= INR 200 vs 273.53 baseline)",
    success_threshold: "CAC per confirmed reg <= INR 140 AND engagement score >=45% AND opt-out <=6% in 14-day pilot",
    failure_threshold: "CAC per confirmed reg > INR 180 or opt-out >8% or brochure engagement <30% after INR 30,000 spent",
    scale_action: "Only scale up to full INR 90k cap if 14-day pilot clears all 3 leading thresholds; never exceed 15% budget share.",
    modify_action: "Kill static image ad sets; shift 100% creative to past fest Reels + competitive prize hooks.",
    stop_action: "Hard stop at INR 30,000 test gate if metrics fail; sweep remaining INR 60,000 immediately into Bet 1 & Bet 2.",
    contingency_plan: "Reallocate stopped Paid Social funds straight into College Partnerships bulk travel/prize subsidies where CAC is ~INR 81.",
    risks: "Repeat of historical 58.6% show-up & 12.2% opt-out trap if optimized for cheap clicks.",
    timeline: "T-7w to T-2w (14-day INR 30k gated test at T-7w; Go/Kill decision at T-5w)",
  },
  {
    bet_id: "BET-5",
    rank: 5,
    decision: "REJECT FLAT-FEE",
    title: "Flat-Fee Creator Sponsorships -> Performance Rev-Share / Sponsor-Funded Only",
    concept:
      "Explicitly reject upfront flat-fee macro-creator sponsorships (worst historical ROI: INR 337.14 CAC, 60.3% show-up, 8.8% opt-out). Replace with zero-upfront-fee performance affiliate links (INR 150 bounty per verified gate check-in) or sponsor-funded creator drops.",
    target_segment: "Campus micro-creators (5k-30k followers) and sponsor-subsidized brand ambassador activations (e.g., Beardo).",
    mapped_channels: "C03 Creator Partners",
    baseline_visitors: 175,
    baseline_spend_inr: 59000,
    target_visitors: 200,
    budget_inr: 30000,
    rice_reach: 200,
    rice_impact: 1.0,
    rice_confidence: 0.4,
    rice_effort: 2.0,
    rice_score: 40.0,
    primary_kpi: "Verified Check-in Bounty Payout & Zero Fixed-Fee Burn",
    critical_variables: "Creator willingness for performance-only payouts, UTM/referral code attribution accuracy",
    leading_indicators: "Signed affiliate creators, unique referral code redemptions, brochure interactions (>40%)",
    lagging_indicators: "Verified check-ins per creator code, Net CAC capped strictly at <= INR 150",
    success_threshold: ">=10 micro-creators generating >=15 verified registrations each on pure rev-share/barter",
    failure_threshold: "Zero creator adoption without upfront fee, or check-in conversion <50% on redeemed codes",
    scale_action: "Keep payout variable per verified check-in (zero fixed budget escalation); pair only with cash/barter sponsors.",
    modify_action: "Offer VIP backstage passes, stage shoutouts, and sponsor gift hampers instead of cash retainers.",
    stop_action: "Reject any flat-fee creator invoice > INR 0; redirect residual INR 30,000 to Strategy 1 & Strategy 2 if affiliate uptake <5 creators.",
    contingency_plan: "Use festival's own student photography/media club Reels + past-artist UGC instead of paid external influencers.",
    risks: "Low macro-influencer uptake on rev-share terms; vanity reach trade-off (accepted intentionally).",
    timeline: "T-6w to T-0w (Zero upfront fee policy effective Day 1)",
  },
];

export const BENGALURU_MARKET_MODEL = {
  city: "Bengaluru (Bengaluru Urban)",
  rationale: [
    { factor: "Target Audience & Density", evidence: "#1 district in India for higher education with 1,106-1,148 colleges (AISHE); Karnataka GER 41.8%, 69 colleges/lakh vs 32 national median.", sourceType: "Researched Fact (AISHE)" },
    { factor: "College Ecosystem", evidence: "Flagship cluster (IISc, IIIT-B, IIM-B, NLSIU, RVCE 8th Mile, BMSCE Utsav 30k-40k cumulative, PES Aatmatrisha 20k-30k cumulative, Christ, MSRIT, Jain) with strong inter-college competition demand.", sourceType: "Researched Fact" },
    { factor: "Corporate & Sponsor Fit", evidence: "India's largest tech, EV/mobility, D2C & EdTech startup hub (matching dataset categories like Beardo, Mosaic Mobility, Maple Devices, Aster Learning).", sourceType: "Researched + Dataset" },
    { factor: "Transit & Execution", evidence: "Namma Metro carries 7.57-8.51 lakh avg daily riders (10.82 lakh peak), connecting major campus corridors; mild April weekend climate for 2-day fest.", sourceType: "Researched Fact (BMRCL)" },
  ],
  tam_students: 800000,
  sam_priority: 600000,
  segments: [
    { name: "Priority 1: Tech/Cultural Club Cohorts (Top 60 Metro Campuses)", size: 150000, reachable: 65000, rationale: "Mirrors C04/C01: 81%-92% show-up, INR 81-108 CAC, peer group commitment." },
    { name: "Priority 2: Peer Social Circles & Student Communities", size: 200000, reachable: 65000, rationale: "Mirrors C05/C07: lowest CAC (INR 69-97), high referral velocity & walk-in pull." },
    { name: "Priority 3: Search & Metro Youth Reels Explorers (18-24)", size: 250000, reachable: 50000, rationale: "Mirrors C06 (INR 72 CAC) + strictly gated C02/C03 (re-engineered to fix 35% lead-to-visitor)." },
  ],
  venue_capacity_daily: 5000,
  budget_total_inr: 600000,
  budget_committed_inr: 540000,
  budget_reserve_inr: 60000,
  scenarios: {
    historical_2025: {
      label: "2025 Historical Actual",
      reach: 1029015, // impressions (reach sum not unique)
      identified_leads: 3625,
      registrations: 2800,
      confirmed: 2500,
      reg_visitors: 1925,
      walk_ins: 125,
      total_visitors: 2050,
      spend_inr: 274000,
      blended_cac: 133.66,
      avg_daily_load: 1388, // (1430+1345)/2
    },
    base_2026: {
      label: "2026 Base Target",
      reachable_students: 180000,
      identified_leads: 7500,
      registrations: 6000,
      confirmed: 5550,
      reg_visitors: 4650,
      walk_ins: 350,
      total_visitors: 5000,
      budget_inr: 600000,
      blended_cac: 120.0,
      avg_daily_load: 3500, // 70% of 5,000 daily venue cap
    },
    stretch_2026: {
      label: "2026 Stretch Target",
      reachable_students: 240000,
      identified_leads: 9400,
      registrations: 7500,
      confirmed: 7000,
      reg_visitors: 6000,
      walk_ins: 500,
      total_visitors: 6500,
      budget_inr: 600000,
      blended_cac: 92.31,
      avg_daily_load: 4713, // 94.3% of 5,000 daily venue cap
    },
  },
};
