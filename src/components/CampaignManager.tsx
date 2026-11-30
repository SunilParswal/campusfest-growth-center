"use client";

import React, { useState } from "react";
import { BarChart3, Edit3, Plus, Trash2, TrendingUp, X, GitCompare } from "lucide-react";
import type { AnalyticsPayload, CampaignMetric } from "./types";

interface Props {
  data: AnalyticsPayload;
  onRefresh: () => Promise<void>;
  onAskAnalyst: (prompt: string) => void;
}

const fmtINR = (n: number | null | undefined) =>
  n === null || n === undefined ? "—" : `₹${Math.round(n).toLocaleString("en-IN")}`;

export default function CampaignManager({ data, onRefresh, onAskAnalyst }: Props) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<CampaignMetric | null>(null);
  const [metricsModalCamp, setMetricsModalCamp] = useState<CampaignMetric | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>(["C04", "C02"]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    campaign_name: "",
    channel: "college_partners",
    target_audience: "",
    objective: "",
    owner_id: "T03",
    budget_inr: "50000",
    target_registrations: "400",
    target_visitors: "320",
    status: "active",
    planned_start_at: data.meta.today_ist,
    planned_end_at: "2026-12-31",
    strategy_bet: "",
    notes: "",
  });

  const [perfForm, setPerfForm] = useState({
    activity_date: data.meta.today_ist,
    marketing_spend_inr: "10000",
    impressions: "15000",
    clicks: "600",
    landing_page_sessions: "480",
    registration_starts: "150",
    incremental_leads: "110",
    incremental_registrations: "95",
    incremental_confirmed: "88",
    incremental_visitors: "78",
  });

  const openCreate = () => {
    setEditing(null);
    setError(null);
    setForm({
      campaign_name: "",
      channel: "college_partners",
      target_audience: "Bengaluru engineering & management student clubs",
      objective: "Acquire high-intent student squads with >=85% show-up",
      owner_id: data.meta.team_members[0]?.owner_id || "T03",
      budget_inr: "50000",
      target_registrations: "400",
      target_visitors: "340",
      status: "active",
      planned_start_at: data.meta.today_ist,
      planned_end_at: "2026-12-31",
      strategy_bet: "Strategy 1: Club Cohort & Ambassador Pods",
      notes: "",
    });
    setShowForm(true);
  };

  const openEdit = (c: CampaignMetric) => {
    setEditing(c);
    setError(null);
    setForm({
      campaign_name: c.campaign_name,
      channel: c.channel,
      target_audience: c.target_audience,
      objective: c.objective,
      owner_id: c.owner_id,
      budget_inr: String(c.budget_inr),
      target_registrations: String(c.target_registrations),
      target_visitors: String(c.target_visitors),
      status: c.status,
      planned_start_at: c.planned_start_at.slice(0, 10),
      planned_end_at: c.planned_end_at.slice(0, 10),
      strategy_bet: c.strategy_bet || "",
      notes: c.notes || "",
    });
    setShowForm(true);
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const payload = {
        ...form,
        budget_inr: Number(form.budget_inr || 0),
        target_registrations: Number(form.target_registrations || 0),
        target_visitors: Number(form.target_visitors || 0),
        planned_start_at: `${form.planned_start_at}T09:00:00+05:30`,
        planned_end_at: `${form.planned_end_at}T20:00:00+05:30`,
      };
      const url = editing ? `/api/campaigns/${editing.campaign_id}` : "/api/campaigns";
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to save campaign");
      setShowForm(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save campaign");
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/campaigns/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete campaign");
      setConfirmDeleteId(null);
      setCompareIds((prev) => prev.filter((x) => x !== id));
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  };

  const handleRecordMetrics = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!metricsModalCamp) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/campaigns/${metricsModalCamp.campaign_id}/metrics`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activity_date: perfForm.activity_date,
          marketing_spend_inr: Number(perfForm.marketing_spend_inr || 0),
          impressions: Number(perfForm.impressions || 0),
          clicks: Number(perfForm.clicks || 0),
          landing_page_sessions: Number(perfForm.landing_page_sessions || 0),
          registration_starts: Number(perfForm.registration_starts || 0),
          incremental_leads: Number(perfForm.incremental_leads || 0),
          incremental_registrations: Number(perfForm.incremental_registrations || 0),
          incremental_confirmed: Number(perfForm.incremental_confirmed || 0),
          incremental_visitors: Number(perfForm.incremental_visitors || 0),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to log performance");
      setMetricsModalCamp(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record performance");
    } finally {
      setBusy(false);
    }
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 3 ? [...prev.slice(1), id] : [...prev, id]
    );
  };

  const comparedCampaigns = data.campaigns.filter((c) => compareIds.includes(c.campaign_id));

  return (
    <div className="space-y-5">
      {/* Header & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Campaign Management & ROI Comparison</h2>
          <p className="text-xs text-slate-500">
            Create, edit, delete campaigns, assign owners & budgets, log new daily performance, and compare unit economics.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
        >
          <Plus className="h-4 w-4" /> New Campaign
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">{error}</div>
      )}

      {/* Campaign Cards Grid */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {data.campaigns.map((c) => {
          const isSelectedCompare = compareIds.includes(c.campaign_id);
          return (
            <div key={c.campaign_id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        {c.campaign_id}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          c.status === "active"
                            ? "bg-emerald-50 text-emerald-700"
                            : c.status === "paused"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {c.status}
                      </span>
                      {c.is_custom === 1 && (
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">Custom</span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-slate-900">{c.campaign_name}</h3>
                    <p className="text-[11px] text-slate-500">
                      Channel: <strong>{c.channel}</strong> · Owner: <strong>{c.owner_name}</strong> ·{" "}
                      {c.planned_start_at.slice(0, 10)} → {c.planned_end_at.slice(0, 10)}
                    </p>
                  </div>
                  <button
                    onClick={() => toggleCompare(c.campaign_id)}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                      isSelectedCompare
                        ? "border-blue-600 bg-blue-50 text-blue-700"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {isSelectedCompare ? "Comparing" : "Compare"}
                  </button>
                </div>

                <p className="mt-2 text-xs text-slate-600 line-clamp-2">{c.target_audience}</p>

                <div className="mt-3 grid grid-cols-4 gap-2 rounded-lg bg-slate-50 p-2.5 text-center">
                  <div>
                    <div className="text-[10px] text-slate-500">Spend / Budget</div>
                    <div className="text-xs font-bold text-slate-900">{fmtINR(c.spend_inr)}</div>
                    <div className="text-[10px] text-slate-500">/ {fmtINR(c.budget_inr)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">Registrations</div>
                    <div className="text-xs font-bold text-slate-900">{c.registrations}</div>
                    <div className="text-[10px] text-slate-500">goal {c.target_registrations}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">Visitors</div>
                    <div className="text-xs font-bold text-slate-900">{c.verified_visitors}</div>
                    <div className="text-[10px] text-slate-500">goal {c.target_visitors}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500">CAC / Show-Up</div>
                    <div className="text-xs font-bold text-slate-900">
                      {c.cac_per_visitor !== null ? `₹${c.cac_per_visitor.toFixed(0)}` : "—"}
                    </div>
                    <div className="text-[10px] text-slate-500">{c.conf_to_vis_pct}% show</div>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => openEdit(c)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => {
                      setError(null);
                      setMetricsModalCamp(c);
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100"
                  >
                    <TrendingUp className="h-3.5 w-3.5" /> Record Metrics
                  </button>
                </div>

                {confirmDeleteId === c.campaign_id ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      disabled={busy}
                      onClick={() => handleDelete(c.campaign_id)}
                      className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                    >
                      Confirm Delete
                    </button>
                    <button
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmDeleteId(c.campaign_id)}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Side-by-Side Campaign Comparison Panel */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitCompare className="h-4 w-4 text-blue-600" />
            <h3 className="text-sm font-semibold text-slate-900">Side-by-Side Campaign ROI Comparison</h3>
          </div>
          {comparedCampaigns.length >= 2 && (
            <button
              onClick={() =>
                onAskAnalyst(
                  `Compare ${comparedCampaigns.map((c) => `${c.campaign_id} (${c.campaign_name})`).join(" vs ")} and recommend budget adjustments.`
                )
              }
              className="text-xs font-semibold text-blue-600 hover:text-blue-700"
            >
              Ask AI to Compare →
            </button>
          )}
        </div>
        {comparedCampaigns.length === 0 ? (
          <p className="text-xs text-slate-500">Select up to 3 campaigns above using the &ldquo;Compare&rdquo; buttons.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                  <th className="py-2 pr-4">Metric</th>
                  {comparedCampaigns.map((c) => (
                    <th key={c.campaign_id} className="py-2 px-3">
                      {c.campaign_id} · {c.campaign_name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  ["Spend / Budget", (c: CampaignMetric) => `${fmtINR(c.spend_inr)} / ${fmtINR(c.budget_inr)} (${c.budget_utilization_pct}%)`],
                  ["Impressions → Clicks (CTR)", (c: CampaignMetric) => `${c.impressions.toLocaleString("en-IN")} → ${c.clicks.toLocaleString("en-IN")} (${c.ctr_pct}%)`],
                  ["Identified Leads → Regs", (c: CampaignMetric) => `${c.identified_leads} → ${c.registrations} (${c.lead_to_reg_pct}%)`],
                  ["Confirmed → Visitors", (c: CampaignMetric) => `${c.confirmed} → ${c.verified_visitors} (${c.conf_to_vis_pct}%)`],
                  ["CAC per Verified Visitor", (c: CampaignMetric) => (c.cac_per_visitor !== null ? `₹${c.cac_per_visitor.toFixed(2)}` : "—")],
                  ["Efficiency Ratio (Vis% / Spend%)", (c: CampaignMetric) => (c.efficiency_ratio !== null ? `${c.efficiency_ratio}x` : "—")],
                  ["Opt-Out Rate", (c: CampaignMetric) => `${c.opt_out_pct}% (${c.opt_outs})`],
                  ["Target Attainment", (c: CampaignMetric) => (c.target_attainment_pct !== null ? `${c.target_attainment_pct}%` : "—")],
                ].map(([label, fn]) => (
                  <tr key={String(label)}>
                    <td className="py-2 pr-4 font-medium text-slate-700">{String(label)}</td>
                    {comparedCampaigns.map((c) => (
                      <td key={c.campaign_id} className="py-2 px-3 font-semibold text-slate-900">
                        {(fn as (x: CampaignMetric) => string)(c)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Campaign Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editing ? `Edit Campaign ${editing.campaign_id}` : "Create New Campaign"}
              </h3>
              <button onClick={() => setShowForm(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCampaign} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="font-semibold text-slate-700">Campaign Name *</label>
                  <input
                    required
                    value={form.campaign_name}
                    onChange={(e) => setForm({ ...form, campaign_name: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-slate-900"
                    placeholder="e.g., Bengaluru Squad Pass Sprint"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Channel *</label>
                  <input
                    required
                    value={form.channel}
                    onChange={(e) => setForm({ ...form, channel: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-slate-900"
                    placeholder="referrals, college_partners, whatsapp..."
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Owner</label>
                  <select
                    value={form.owner_id}
                    onChange={(e) => setForm({ ...form, owner_id: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-slate-900"
                  >
                    {data.meta.team_members.map((tm) => (
                      <option key={tm.owner_id} value={tm.owner_id}>
                        {tm.owner_name} ({tm.owner_id})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-slate-900"
                  >
                    <option value="active">Active</option>
                    <option value="planned">Planned</option>
                    <option value="paused">Paused</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Budget (INR)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.budget_inr}
                    onChange={(e) => setForm({ ...form, budget_inr: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-slate-900"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-semibold text-slate-700">Reg Goal</label>
                    <input
                      type="number"
                      min="0"
                      value={form.target_registrations}
                      onChange={(e) => setForm({ ...form, target_registrations: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700">Visitor Goal</label>
                    <input
                      type="number"
                      min="0"
                      value={form.target_visitors}
                      onChange={(e) => setForm({ ...form, target_visitors: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-slate-900"
                    />
                  </div>
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Start Date</label>
                  <input
                    type="date"
                    value={form.planned_start_at}
                    onChange={(e) => setForm({ ...form, planned_start_at: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-slate-900"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">End Date</label>
                  <input
                    type="date"
                    value={form.planned_end_at}
                    onChange={(e) => setForm({ ...form, planned_end_at: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-700">Target Audience</label>
                <input
                  value={form.target_audience}
                  onChange={(e) => setForm({ ...form, target_audience: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-slate-900"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700">Objective</label>
                <input
                  value={form.objective}
                  onChange={(e) => setForm({ ...form, objective: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-slate-900"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700">Notes</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-slate-200 px-4 py-2 font-medium text-slate-700">
                  Cancel
                </button>
                <button disabled={busy} type="submit" className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700">
                  {busy ? "Saving..." : editing ? "Save Changes" : "Create Campaign"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Performance Metrics Modal */}
      {metricsModalCamp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Log Performance — {metricsModalCamp.campaign_id} ({metricsModalCamp.campaign_name})
                </h3>
              </div>
              <button onClick={() => setMetricsModalCamp(null)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleRecordMetrics} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Activity Date</label>
                  <input
                    type="date"
                    required
                    value={perfForm.activity_date}
                    onChange={(e) => setPerfForm({ ...perfForm, activity_date: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Marketing Spend (INR)</label>
                  <input
                    type="number"
                    value={perfForm.marketing_spend_inr}
                    onChange={(e) => setPerfForm({ ...perfForm, marketing_spend_inr: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Impressions</label>
                  <input
                    type="number"
                    min="0"
                    value={perfForm.impressions}
                    onChange={(e) => setPerfForm({ ...perfForm, impressions: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Clicks</label>
                  <input
                    type="number"
                    min="0"
                    value={perfForm.clicks}
                    onChange={(e) => setPerfForm({ ...perfForm, clicks: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Identified Leads (+)</label>
                  <input
                    type="number"
                    min="0"
                    value={perfForm.incremental_leads}
                    onChange={(e) => setPerfForm({ ...perfForm, incremental_leads: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Registrations (+)</label>
                  <input
                    type="number"
                    min="0"
                    value={perfForm.incremental_registrations}
                    onChange={(e) => setPerfForm({ ...perfForm, incremental_registrations: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Confirmed Regs (+)</label>
                  <input
                    type="number"
                    min="0"
                    value={perfForm.incremental_confirmed}
                    onChange={(e) => setPerfForm({ ...perfForm, incremental_confirmed: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Verified Visitors (+)</label>
                  <input
                    type="number"
                    min="0"
                    value={perfForm.incremental_visitors}
                    onChange={(e) => setPerfForm({ ...perfForm, incremental_visitors: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setMetricsModalCamp(null)} className="rounded-lg border border-slate-200 px-4 py-2 font-medium text-slate-700">
                  Cancel
                </button>
                <button disabled={busy} type="submit" className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700">
                  {busy ? "Recording..." : "Save Metrics"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
