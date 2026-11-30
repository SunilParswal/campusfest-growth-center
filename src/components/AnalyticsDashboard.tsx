"use client";

import React, { useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ComposedChart,
  Line,
  AreaChart,
  Area,
  Legend,
  Cell,
} from "recharts";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Filter,
  Info,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import type { AnalyticsPayload, CampaignMetric } from "./types";

interface Props {
  data: AnalyticsPayload;
  onAskAnalyst: (prompt: string) => void;
  onOpenTargetModal: () => void;
}

const fmtINR = (n: number | null | undefined) =>
  n === null || n === undefined ? "—" : `₹${Math.round(n).toLocaleString("en-IN")}`;
const fmtNum = (n: number | null | undefined) => (n === null || n === undefined ? "—" : n.toLocaleString("en-IN"));

export default function AnalyticsDashboard({ data, onAskAnalyst, onOpenTargetModal }: Props) {
  const [trendMode, setTrendMode] = useState<"weekly" | "cumulative">("weekly");
  const [sortKey, setSortKey] = useState<"visitors" | "cac" | "spend" | "showup">("visitors");
  const ov = data.overview;

  const funnelStages = [
    { stage: "Impressions", count: ov.impressions, rate: "Top of Funnel (Anon)", note: "Anonymous platform views" },
    { stage: "Clicks", count: ov.clicks, rate: `${ov.ctr_pct}% CTR`, note: "Ad / link clicks" },
    { stage: "Landing Sessions", count: ov.landing_page_sessions, rate: `${ov.click_to_lp_pct}% Click→LP`, note: "Repeat sessions included" },
    { stage: "Identified Leads", count: ov.identified_external_people, rate: `${ov.lp_to_lead_pct}% LP→Lead`, note: `${ov.campaign_identified_leads} campaign + ${ov.walk_in_unregistered} walk-in` },
    { stage: "Registrations", count: ov.registrations_external, rate: `${ov.lead_to_reg_pct}% Lead→Reg`, note: `Goal: ${fmtNum(ov.registration_goal)}` },
    { stage: "Confirmed", count: ov.confirmed_external, rate: `${ov.reg_to_conf_pct}% Reg→Conf`, note: `${ov.cancelled_external} canc, ${ov.waitlisted_external} wait, ${ov.interested_external} int` },
    { stage: "Verified Visitors", count: ov.unique_verified_external_visitors, rate: `${ov.conf_to_vis_pct}% Show-Up`, note: `${ov.registered_visitors} reg + ${ov.walk_in_visitors} walk-in` },
  ];

  const sortedCampaigns = [...data.campaigns].sort((a, b) => {
    if (sortKey === "visitors") return b.verified_visitors - a.verified_visitors;
    if (sortKey === "cac") return (a.cac_per_visitor ?? 999999) - (b.cac_per_visitor ?? 999999);
    if (sortKey === "spend") return b.spend_inr - a.spend_inr;
    return b.conf_to_vis_pct - a.conf_to_vis_pct;
  });

  const shareChartData = data.campaigns.map((c) => ({
    name: c.campaign_id,
    fullName: c.campaign_name,
    spendShare: c.spend_share_pct,
    visitorShare: c.visitor_share_pct,
    cac: c.cac_per_visitor ?? 0,
    tier: c.tier,
  }));

  const tierBadge = (tier: CampaignMetric["tier"]) => {
    switch (tier) {
      case "Top Performer":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "Solid":
        return "bg-blue-50 text-blue-700 border-blue-200";
      case "Watchlist":
        return "bg-amber-50 text-amber-700 border-amber-200";
      case "Bottleneck":
        return "bg-rose-50 text-rose-700 border-rose-200";
    }
  };

  const gapPositive = ov.visitor_gap >= 0;

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-5">
        {/* Card 1: Verified External Visitors */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Verified External Visitors</span>
            <Users className="h-4 w-4 text-blue-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900">
              {fmtNum(ov.unique_verified_external_visitors)}
            </span>
            <span className="text-xs font-medium text-slate-500">/ {fmtNum(ov.visitors_goal)} goal</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full ${gapPositive ? "bg-emerald-600" : "bg-blue-600"}`}
              style={{ width: `${Math.min(100, ov.goal_attainment_pct)}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className={`inline-flex items-center gap-0.5 font-semibold ${gapPositive ? "text-emerald-700" : "text-rose-600"}`}>
              {gapPositive ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
              {ov.visitor_gap >= 0 ? `+${fmtNum(ov.visitor_gap)}` : fmtNum(ov.visitor_gap)} ({ov.goal_attainment_pct}%)
            </span>
            <span className="text-slate-500">
              D1: {fmtNum(ov.day_split.apr12_visitors)} · D2: {fmtNum(ov.day_split.apr13_visitors)}
            </span>
          </div>
        </div>

        {/* Card 2: Registrations & Confirmed */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>External Registrations</span>
            <CheckCircle2 className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900">{fmtNum(ov.registrations_external)}</span>
            <span className="text-xs font-medium text-slate-500">/ {fmtNum(ov.registration_goal)} goal</span>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            <strong className="text-slate-900">{fmtNum(ov.confirmed_external)}</strong> confirmed ({ov.reg_to_conf_pct}%) ·{" "}
            <span className="text-rose-600">{fmtNum(ov.cancelled_external)} canc</span> ·{" "}
            <span className="text-amber-700">{fmtNum(ov.waitlisted_external)} wait</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Show-up rate: <strong className="text-slate-700">{ov.conf_to_vis_pct}%</strong> ({fmtNum(Math.max(0, ov.confirmed_external - ov.registered_visitors))} no-shows)
          </p>
        </div>

        {/* Card 3: Budget & Spend */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Net Spend vs. Budget</span>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900">{fmtINR(ov.spend_inr)}</span>
            <span className="text-xs font-medium text-slate-500">/ {fmtINR(ov.approved_budget_inr)}</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full ${ov.budget_utilization_pct > 100 ? "bg-rose-600" : "bg-emerald-600"}`}
              style={{ width: `${Math.min(100, ov.budget_utilization_pct)}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
            <span>{ov.budget_utilization_pct}% utilized</span>
            <span>{fmtINR(Math.max(0, ov.approved_budget_inr - ov.spend_inr))} left</span>
          </div>
        </div>

        {/* Card 4: Blended CAC */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Acquisition Unit Economics</span>
            <TrendingUp className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900">
              ₹{ov.blended_cac_inr.toFixed(2)}
            </span>
            <span className="text-xs text-slate-500">/ verified visitor</span>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            Cost/Reg: <strong>₹{ov.cost_per_registration_inr.toFixed(2)}</strong> · Cost/Lead: <strong>₹{ov.cost_per_lead_inr.toFixed(2)}</strong>
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Best CAC: <strong>{data.top_performer?.campaign_id}</strong> (₹{data.top_performer?.cac_per_visitor?.toFixed(2) ?? "—"})
          </p>
        </div>

        {/* Card 5: Projected Final Outcome */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Projected Final Outcome</span>
            <button
              onClick={onOpenTargetModal}
              className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 underline-offset-2 hover:underline"
            >
              Edit Goal
            </button>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900">
              {fmtNum(ov.projected_final_visitors)}
            </span>
            <span className="text-xs text-slate-500">projected visitors</span>
          </div>
          <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-slate-600" title={ov.projection_basis}>
            {ov.projection_basis}
          </p>
        </div>
      </div>

      {/* Top vs Weakest Callouts + Data Quality Hygiene Notice */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
        {data.top_performer && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-emerald-800">Top Efficiency Winner</span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                {data.top_performer.campaign_id}
              </span>
            </div>
            <p className="mt-1 text-sm font-semibold text-slate-900">{data.top_performer.campaign_name}</p>
            <p className="mt-0.5 text-xs text-slate-700">
              <strong>₹{data.top_performer.cac_per_visitor?.toFixed(2)} CAC</strong> ·{" "}
              {fmtNum(data.top_performer.verified_visitors)} visitors on {fmtINR(data.top_performer.spend_inr)} spend (
              {data.top_performer.conf_to_vis_pct}% show-up).
            </p>
          </div>
        )}

        {data.weakest_performer && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-rose-800">Primary Bottleneck</span>
              <button
                onClick={() =>
                  onAskAnalyst(`Why is ${data.weakest_performer?.campaign_id} (${data.weakest_performer?.campaign_name}) underperforming and what should we do?`)
                }
                className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-rose-700 border border-rose-200 hover:bg-rose-100"
              >
                <Sparkles className="h-3 w-3" /> Diagnose
              </button>
            </div>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {data.weakest_performer.campaign_id} — {data.weakest_performer.campaign_name}
            </p>
            <p className="mt-0.5 text-xs text-slate-700">
              <strong>₹{data.weakest_performer.cac_per_visitor?.toFixed(2)} CAC</strong> ·{" "}
              {fmtNum(data.weakest_performer.verified_visitors)} visitors on {fmtINR(data.weakest_performer.spend_inr)} spend (
              {data.weakest_performer.conf_to_vis_pct}% show-up, {data.weakest_performer.opt_out_pct}% opt-out).
            </p>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-700">
            <Info className="h-3.5 w-3.5 text-blue-600" /> Data Hygiene & Exclusions
          </div>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            Excluded <strong>{ov.data_quality.non_external_people_excluded}</strong> non-external people (internal/staff/test) &{" "}
            <strong>{ov.data_quality.non_external_checkins_excluded}</strong> internal check-ins. Flagged{" "}
            <strong>{ov.data_quality.denied_external_checkins}</strong> denied +{" "}
            <strong>{ov.data_quality.pending_external_checkins}</strong> pending gate events ({ov.data_quality.never_admitted_external_people} unrecovered people).
          </p>
        </div>
      </div>

      {/* Full Acquisition Funnel */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Complete Acquisition & Attendance Funnel</h2>
            <p className="text-xs text-slate-500">
              Anonymous top-of-funnel events vs. deduplicated identified external people (`Read me` compliant)
            </p>
          </div>
          <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
            End-to-End Lead→Visitor: <strong>{ov.overall_lead_to_vis_pct}%</strong>
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          {funnelStages.map((f, idx) => (
            <div key={f.stage} className="relative rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-500">Step {idx + 1}</span>
                <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">{f.rate}</span>
              </div>
              <div className="mt-1.5 text-lg font-bold text-slate-900">{fmtNum(f.count)}</div>
              <div className="text-xs font-semibold text-slate-800">{f.stage}</div>
              <div className="mt-0.5 text-[10px] text-slate-500 leading-tight">{f.note}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Chart 1: Spend Share vs Visitor Share & CAC */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Spend Share % vs. Visitor Share % & CAC</h3>
              <p className="text-xs text-slate-500">Highlights misallocation where spend % exceeds visitor %</p>
            </div>
            <button
              onClick={() => onAskAnalyst("Which campaigns are consuming budget without delivering results?")}
              className="text-xs font-medium text-blue-600 hover:text-blue-700"
            >
              Ask AI →
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={shareChartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11, fill: "#475569" }} unit="%" />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: "#64748b" }} unit="₹" />
                <Tooltip
                  formatter={(value: number, name: string) =>
                    name === "CAC (₹)" ? [`₹${Number(value).toFixed(2)}`, name] : [`${value}%`, name]
                  }
                  labelFormatter={(label) => {
                    const row = shareChartData.find((d) => d.name === label);
                    return row ? `${row.name} — ${row.fullName}` : label;
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar yAxisId="left" dataKey="spendShare" name="Spend Share %" fill="#94a3b8" radius={[3, 3, 0, 0]} />
                <Bar yAxisId="left" dataKey="visitorShare" name="Visitor Share %" fill="#2563eb" radius={[3, 3, 0, 0]} />
                <Line yAxisId="right" type="monotone" dataKey="cac" name="CAC (₹)" stroke="#e11d48" strokeWidth={2} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Trends Over Time */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Acquisition & Spend Trends Over Time</h3>
              <p className="text-xs text-slate-500">Weekly pacing of leads, registrations, cancellations & spend</p>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                onClick={() => setTrendMode("weekly")}
                className={`rounded-md px-2.5 py-1 font-medium ${trendMode === "weekly" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"}`}
              >
                Weekly
              </button>
              <button
                onClick={() => setTrendMode("cumulative")}
                className={`rounded-md px-2.5 py-1 font-medium ${trendMode === "cumulative" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"}`}
              >
                Cumulative
              </button>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.trends_weekly} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="week" tick={{ fontSize: 10, fill: "#475569" }} tickFormatter={(v) => String(v).slice(5)} />
                <YAxis tick={{ fontSize: 11, fill: "#475569" }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {trendMode === "weekly" ? (
                  <>
                    <Area type="monotone" dataKey="leads" name="New Leads" stroke="#2563eb" fill="#dbeafe" strokeWidth={2} />
                    <Area type="monotone" dataKey="registrations" name="Registrations" stroke="#059669" fill="#d1fae5" strokeWidth={2} />
                    <Area type="monotone" dataKey="cancellations" name="Cancellations" stroke="#e11d48" fill="#ffe4e6" strokeWidth={1.5} />
                  </>
                ) : (
                  <>
                    <Area type="monotone" dataKey="cum_leads" name="Cum. Leads" stroke="#2563eb" fill="#dbeafe" strokeWidth={2} />
                    <Area type="monotone" dataKey="cum_registrations" name="Cum. Registrations" stroke="#059669" fill="#d1fae5" strokeWidth={2} />
                    <Area type="monotone" dataKey="cum_visitors" name="Cum. Visitors" stroke="#7c3aed" fill="#ede9fe" strokeWidth={2} />
                  </>
                )}
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Behavioral Segments & Monthly Cohorts */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-slate-900">Behavioral Segment Show-Up Rate (Confirmed Registrants)</h3>
            <p className="text-xs text-slate-500">
              Observational association: brochure/Q&A correlate strongly with attendance; nurture emails show ~0.3pp lift
            </p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.segments.behavioral} layout="vertical" margin={{ top: 4, right: 24, left: 10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: "#475569" }} />
                <YAxis type="category" dataKey="segment" width={155} tick={{ fontSize: 11, fill: "#334155" }} />
                <Tooltip formatter={(v: number) => [`${v}%`, "Show-Up Rate"]} />
                <Bar dataKey="show_up_pct" radius={[0, 4, 4, 0]}>
                  {data.segments.behavioral.map((entry) => (
                    <Cell
                      key={entry.segment}
                      fill={entry.show_up_pct >= 82 ? "#059669" : entry.show_up_pct < 72 ? "#e11d48" : "#2563eb"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-slate-900">Registration Cohort Show-Up & Sponsor Activations</h3>
            <p className="text-xs text-slate-500">Monthly registration cohort show-up + associational sponsor links</p>
          </div>
          <div className="h-36 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.segments.monthly_cohorts} margin={{ top: 4, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#475569" }} />
                <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: "#475569" }} />
                <Tooltip formatter={(v: number) => [`${v}%`, "Show-Up Rate"]} />
                <Bar dataKey="show_up_pct" name="Show-Up %" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/60 p-2.5 text-xs text-amber-950">
            <div className="font-semibold flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
              Sponsor Activation Links (Associational Only)
            </div>
            <p className="mt-1 text-[11px] text-amber-900">
              {data.sponsor_activations.map((sa) => `${sa.brand_name} → ${sa.attendee_campaign_id} (${sa.attendee_campaign_name})`).join(" · ")}.{" "}
              <em>Per dataset Read me: observational association only, not proof of incremental attendance.</em>
            </p>
          </div>
        </div>
      </div>

      {/* Campaign Performance Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Campaign-Level Funnel & Unit Economics</h3>
            <p className="text-xs text-slate-500">All figures calculated dynamically from live SQLite tables</p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Filter className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-slate-500">Sort:</span>
            {(
              [
                ["visitors", "Visitors"],
                ["cac", "Lowest CAC"],
                ["showup", "Show-Up %"],
                ["spend", "Spend"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setSortKey(k)}
                className={`rounded-md px-2 py-1 font-medium ${
                  sortKey === k ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-3">Campaign</th>
                <th className="py-2.5 px-2">Owner</th>
                <th className="py-2.5 px-2 text-right">Spend / Budget</th>
                <th className="py-2.5 px-2 text-right">Leads</th>
                <th className="py-2.5 px-2 text-right">Regs (L→R)</th>
                <th className="py-2.5 px-2 text-right">Conf.</th>
                <th className="py-2.5 px-2 text-right">Visitors</th>
                <th className="py-2.5 px-2 text-right">Show-Up %</th>
                <th className="py-2.5 px-2 text-right">Opt-Out %</th>
                <th className="py-2.5 px-2 text-right">CAC</th>
                <th className="py-2.5 pl-2">Status / Tier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedCampaigns.map((c) => (
                <tr key={c.campaign_id} className="hover:bg-slate-50/80">
                  <td className="py-2.5 pr-3">
                    <div className="font-semibold text-slate-900">
                      {c.campaign_id} · {c.campaign_name}
                    </div>
                    <div className="text-[11px] text-slate-500">{c.channel}</div>
                  </td>
                  <td className="py-2.5 px-2 text-slate-700">{c.owner_name}</td>
                  <td className="py-2.5 px-2 text-right">
                    <div className="font-medium text-slate-900">{fmtINR(c.spend_inr)}</div>
                    <div className="text-[10px] text-slate-500">of {fmtINR(c.budget_inr)} ({c.budget_utilization_pct}%)</div>
                  </td>
                  <td className="py-2.5 px-2 text-right font-medium text-slate-800">{fmtNum(c.identified_leads)}</td>
                  <td className="py-2.5 px-2 text-right">
                    <span className="font-medium text-slate-900">{fmtNum(c.registrations)}</span>{" "}
                    <span className="text-[11px] text-slate-500">({c.lead_to_reg_pct}%)</span>
                  </td>
                  <td className="py-2.5 px-2 text-right text-slate-800">{fmtNum(c.confirmed)}</td>
                  <td className="py-2.5 px-2 text-right">
                    <span className="font-bold text-slate-900">{fmtNum(c.verified_visitors)}</span>
                    {c.target_visitors > 0 && (
                      <div className="text-[10px] text-slate-500">goal {fmtNum(c.target_visitors)}</div>
                    )}
                  </td>
                  <td className="py-2.5 px-2 text-right font-semibold">
                    <span className={c.conf_to_vis_pct < 65 ? "text-rose-600" : c.conf_to_vis_pct >= 85 ? "text-emerald-700" : "text-slate-800"}>
                      {c.conf_to_vis_pct}%
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-right">
                    <span className={c.opt_out_pct >= 8 ? "font-semibold text-rose-600" : "text-slate-600"}>{c.opt_out_pct}%</span>
                  </td>
                  <td className="py-2.5 px-2 text-right font-semibold text-slate-900">
                    {c.cac_per_visitor !== null ? `₹${c.cac_per_visitor.toFixed(2)}` : "—"}
                  </td>
                  <td className="py-2.5 pl-2">
                    <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${tierBadge(c.tier)}`}>
                      {c.tier}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
