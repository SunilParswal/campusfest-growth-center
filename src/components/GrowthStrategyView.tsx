"use client";

import React, { useState } from "react";
import { Compass, Layers, ShieldAlert, Sliders, Target } from "lucide-react";
import type { AnalyticsPayload } from "./types";

interface Props {
  data: AnalyticsPayload;
  onAskAnalyst: (prompt: string) => void;
}

export default function GrowthStrategyView({ data, onAskAnalyst }: Props) {
  const mm = data.market_model;
  const [showUpSim, setShowUpSim] = useState(83.8);
  const [shiftBudget, setShiftBudget] = useState(50000);

  // Live sensitivity calculation on actual DB confirmed registrants
  const liveConf = data.overview.confirmed_external;
  const liveWalkIns = data.overview.walk_in_visitors;
  const simVisitors = Math.round(liveConf * (showUpSim / 100)) + liveWalkIns;
  const simDelta = simVisitors - data.overview.unique_verified_external_visitors;

  // Shifting ₹shiftBudget from worst CAC campaign to C04 (₹80.52)
  const c04Cac = data.campaigns.find((c) => c.campaign_id === "C04")?.cac_per_visitor || 80.52;
  const c02Cac = data.campaigns.find((c) => c.campaign_id === "C02")?.cac_per_visitor || 273.53;
  const netShiftGain = Math.round(shiftBudget / c04Cac - shiftBudget / c02Cac);

  const decisionBadge = (d: string) => {
    if (d.includes("DOUBLE")) return "bg-emerald-50 text-emerald-700 border-emerald-200";
    if (d.includes("TEST & SCALE")) return "bg-blue-50 text-blue-700 border-blue-200";
    if (d.includes("SMALL")) return "bg-amber-50 text-amber-800 border-amber-200";
    return "bg-rose-50 text-rose-700 border-rose-200";
  };

  return (
    <div className="space-y-5">
      {/* City Selection & Target Architecture (Slide 1) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-blue-600" />
            <h2 className="text-base font-bold text-slate-900">Slide 1 Strategy Model — {mm.city}</h2>
          </div>
          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            Challenge A: Attendee Growth (2026 Scale-Up)
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {mm.rationale.map((r) => (
            <div key={r.factor} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">{r.factor}</span>
                <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-600 border border-slate-200">
                  {r.sourceType}
                </span>
              </div>
              <p className="mt-1 text-slate-600 leading-relaxed">{r.evidence}</p>
            </div>
          ))}
        </div>

        {/* Scenario Comparison Table */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                <th className="py-2 pr-3">Scenario</th>
                <th className="py-2 px-3 text-right">Identified Leads</th>
                <th className="py-2 px-3 text-right">Registrations</th>
                <th className="py-2 px-3 text-right">Confirmed</th>
                <th className="py-2 px-3 text-right">Unique Visitors</th>
                <th className="py-2 px-3 text-right">Budget / Spend</th>
                <th className="py-2 px-3 text-right">Blended CAC</th>
                <th className="py-2 pl-3 text-right">Venue Load (/ 5,000 cap)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[mm.scenarios.historical_2025, mm.scenarios.base_2026, mm.scenarios.stretch_2026].map((sc) => (
                <tr key={String(sc.label)} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-3 font-bold text-slate-900">{String(sc.label)}</td>
                  <td className="py-2.5 px-3 text-right">{Number(sc.identified_leads).toLocaleString("en-IN")}</td>
                  <td className="py-2.5 px-3 text-right">{Number(sc.registrations).toLocaleString("en-IN")}</td>
                  <td className="py-2.5 px-3 text-right">{Number(sc.confirmed).toLocaleString("en-IN")}</td>
                  <td className="py-2.5 px-3 text-right font-bold text-blue-700">
                    {Number(sc.total_visitors).toLocaleString("en-IN")}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    ₹{Number(sc.budget_inr ?? sc.spend_inr).toLocaleString("en-IN")}
                  </td>
                  <td className="py-2.5 px-3 text-right">₹{Number(sc.blended_cac).toFixed(2)}</td>
                  <td className="py-2.5 pl-3 text-right">
                    {Number(sc.avg_daily_load).toLocaleString("en-IN")}/day ({Math.round((Number(sc.avg_daily_load) / mm.venue_capacity_daily) * 100)}%)
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Interactive Sensitivity Simulator */}
      <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-blue-700" />
            <h3 className="text-sm font-bold text-slate-900">Live What-If Sensitivity Sandbox (Grounded in Current SQLite DB)</h3>
          </div>
          <button
            onClick={() => onAskAnalyst("What happens if our conversion rate improves by 10%?")}
            className="text-xs font-semibold text-blue-700 hover:underline"
          >
            Run full simulation in AI Analyst →
          </button>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-blue-100 bg-white p-3.5 text-xs">
            <div className="flex justify-between font-semibold text-slate-800">
              <span>Show-Up Rate Lever (Confirmed → Visitor)</span>
              <span className="text-blue-700">{showUpSim.toFixed(1)}%</span>
            </div>
            <input
              type="range"
              min="65"
              max="95"
              step="0.5"
              value={showUpSim}
              onChange={(e) => setShowUpSim(Number(e.target.value))}
              className="mt-2 w-full accent-blue-600"
            />
            <p className="mt-2 text-slate-600">
              On live <strong>{liveConf.toLocaleString("en-IN")}</strong> confirmed regs + {liveWalkIns} walk-ins →{" "}
              <strong className="text-slate-900">{simVisitors.toLocaleString("en-IN")} visitors</strong> (
              <span className={simDelta >= 0 ? "text-emerald-700 font-semibold" : "text-rose-600 font-semibold"}>
                {simDelta >= 0 ? `+${simDelta}` : simDelta} vs current
              </span>
              ).
            </p>
          </div>

          <div className="rounded-lg border border-blue-100 bg-white p-3.5 text-xs">
            <div className="flex justify-between font-semibold text-slate-800">
              <span>Reallocate Paid Social (C02) → College Partnerships (C04)</span>
              <span className="text-blue-700">₹{shiftBudget.toLocaleString("en-IN")}</span>
            </div>
            <input
              type="range"
              min="10000"
              max="90000"
              step="5000"
              value={shiftBudget}
              onChange={(e) => setShiftBudget(Number(e.target.value))}
              className="mt-2 w-full accent-blue-600"
            />
            <p className="mt-2 text-slate-600">
              Replacing ₹{c02Cac.toFixed(0)} CAC with ₹{c04Cac.toFixed(0)} CAC yields{" "}
              <strong className="text-emerald-700">+{netShiftGain} net incremental visitors</strong> at zero extra budget.
            </p>
          </div>
        </div>
      </div>

      {/* Slide 2 & Slide 3: 5 Strategy Bets + RICE + Decision Thresholds */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Layers className="h-4 w-4 text-indigo-600" />
          <div>
            <h2 className="text-base font-bold text-slate-900">Slide 2 & 3 — 5 Prioritized Bets (RICE) & Operational Decision Guardrails</h2>
            <p className="text-xs text-slate-500">
              Total Committed: ₹5,40,000 + ₹60,000 T-4w Dynamic Reserve = ₹6,00,000 | Target: 5,000 Base Visitors (+2,950 over 2,050 baseline)
            </p>
          </div>
        </div>

        <div className="mt-4 space-y-4">
          {data.strategy_bets.map((b) => (
            <div key={b.bet_id} className="rounded-xl border border-slate-200 p-4 hover:border-slate-300">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-slate-900 px-2 py-0.5 text-[11px] font-bold text-white">Rank #{b.rank}</span>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${decisionBadge(b.decision)}`}>
                      {b.decision}
                    </span>
                    <span className="text-[11px] font-medium text-slate-500">{b.mapped_channels}</span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-bold text-slate-900">{b.title}</h3>
                </div>
                <div className="flex items-center gap-3 rounded-lg bg-slate-50 px-3 py-1.5 text-xs">
                  <div>
                    <span className="text-slate-500">RICE: </span>
                    <strong className="text-slate-900">{b.rice_score}</strong>
                  </div>
                  <div>
                    <span className="text-slate-500">Target: </span>
                    <strong className="text-blue-700">{b.target_visitors.toLocaleString("en-IN")} vis</strong>
                    <span className="text-slate-500"> (+{b.target_visitors - b.baseline_visitors})</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Budget: </span>
                    <strong className="text-slate-900">₹{b.budget_inr.toLocaleString("en-IN")}</strong>
                  </div>
                </div>
              </div>

              <p className="mt-2 text-xs text-slate-700 leading-relaxed">{b.concept}</p>

              <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-3 text-[11px]">
                <div className="rounded-lg bg-emerald-50/70 border border-emerald-200 p-2.5">
                  <div className="font-bold text-emerald-800 flex items-center gap-1">
                    <Target className="h-3 w-3" /> Leading Signals & Scale Gate
                  </div>
                  <p className="mt-1 text-slate-700"><strong>Leading:</strong> {b.leading_indicators}</p>
                  <p className="mt-1 text-emerald-900"><strong>Success:</strong> {b.success_threshold}</p>
                  <p className="mt-1 text-slate-700"><strong>Scale:</strong> {b.scale_action}</p>
                </div>

                <div className="rounded-lg bg-amber-50/70 border border-amber-200 p-2.5">
                  <div className="font-bold text-amber-800">Modify & Lagging KPI</div>
                  <p className="mt-1 text-slate-700"><strong>Lagging:</strong> {b.lagging_indicators}</p>
                  <p className="mt-1 text-slate-700"><strong>Modify:</strong> {b.modify_action}</p>
                  <p className="mt-1 text-slate-600"><strong>Timeline:</strong> {b.timeline}</p>
                </div>

                <div className="rounded-lg bg-rose-50/70 border border-rose-200 p-2.5">
                  <div className="font-bold text-rose-800 flex items-center gap-1">
                    <ShieldAlert className="h-3 w-3" /> Stop Gate & Contingency
                  </div>
                  <p className="mt-1 text-rose-900"><strong>Failure:</strong> {b.failure_threshold}</p>
                  <p className="mt-1 text-slate-700"><strong>Stop:</strong> {b.stop_action}</p>
                  <p className="mt-1 text-slate-700"><strong>Fallback:</strong> {b.contingency_plan}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
