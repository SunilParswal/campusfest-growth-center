"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BarChart2,
  Bot,
  CalendarClock,
  CheckSquare,
  Compass,
  Megaphone,
  RotateCcw,
  Target,
  X,
} from "lucide-react";
import AnalyticsDashboard from "./AnalyticsDashboard";
import CampaignManager from "./CampaignManager";
import TaskManager from "./TaskManager";
import GrowthStrategyView from "./GrowthStrategyView";
import AiAnalystPanel from "./AiAnalystPanel";
import type { AnalyticsPayload } from "./types";

type TabId = "dashboard" | "campaigns" | "tasks" | "strategy";

export default function GrowthCenterApp() {
  const [tab, setTab] = useState<TabId>("dashboard");
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cutoffDate, setCutoffDate] = useState("latest");
  const [channelFilter, setChannelFilter] = useState("all");
  const [ownerFilter, setOwnerFilter] = useState("all");
  const [mobileAiOpen, setMobileAiOpen] = useState(false);
  const [externalPrompt, setExternalPrompt] = useState<{ text: string; id: number } | null>(null);
  const [resetting, setResetting] = useState(false);
  const [showTargetModal, setShowTargetModal] = useState(false);
  const [targetForm, setTargetForm] = useState({
    identified_external_people_goal: "3600",
    registration_goal: "3200",
    unique_external_visitors_goal: "2200",
    marketing_budget_inr: "300000",
    target_version: "Attendee revised plan",
  });

  const fetchAnalytics = useCallback(async () => {
    try {
      const qs = new URLSearchParams({
        cutoffDate,
        channel: channelFilter,
        ownerId: ownerFilter,
      });
      const res = await fetch(`/api/analytics?${qs.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as AnalyticsPayload;
      setData(json);
      setError(null);
      if (json.meta.active_target) {
        setTargetForm({
          identified_external_people_goal: String(json.meta.active_target.identified_external_people_goal),
          registration_goal: String(json.meta.active_target.registration_goal),
          unique_external_visitors_goal: String(json.meta.active_target.unique_external_visitors_goal),
          marketing_budget_inr: String(json.meta.active_target.marketing_budget_inr),
          target_version: json.meta.active_target.target_version,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load growth metrics");
    } finally {
      setLoading(false);
    }
  }, [cutoffDate, channelFilter, ownerFilter]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const handleAskAnalyst = (prompt: string) => {
    setExternalPrompt({ text: prompt, id: Date.now() });
    setMobileAiOpen(true);
  };

  const handleResetBaseline = async () => {
    setResetting(true);
    try {
      const res = await fetch("/api/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preserveChats: true }),
      });
      if (res.ok) {
        setCutoffDate("latest");
        setChannelFilter("all");
        setOwnerFilter("all");
        await fetchAnalytics();
      }
    } finally {
      setResetting(false);
    }
  };

  const handleSaveTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/targets", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        identified_external_people_goal: Number(targetForm.identified_external_people_goal),
        registration_goal: Number(targetForm.registration_goal),
        unique_external_visitors_goal: Number(targetForm.unique_external_visitors_goal),
        marketing_budget_inr: Number(targetForm.marketing_budget_inr),
        target_version: targetForm.target_version,
      }),
    });
    if (res.ok) {
      setShowTargetModal(false);
      await fetchAnalytics();
    }
  };

  if (loading && !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-5 text-sm font-medium text-slate-600 shadow-xs">
          Loading CampusFest Growth Center & SQLite metrics...
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="max-w-md rounded-xl border border-rose-200 bg-white p-6 text-center shadow-xs">
          <h2 className="text-base font-bold text-rose-700">Failed to load Growth Center</h2>
          <p className="mt-1 text-xs text-slate-600">{error}</p>
          <button onClick={fetchAnalytics} className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white">
            Retry
          </button>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: "dashboard", label: "Analytics Dashboard", icon: <BarChart2 className="h-4 w-4" /> },
    { id: "campaigns", label: "Campaigns & ROI", icon: <Megaphone className="h-4 w-4" />, badge: data.campaigns.length },
    {
      id: "tasks",
      label: "Tasks & Execution",
      icon: <CheckSquare className="h-4 w-4" />,
      badge: data.task_summary.overdue > 0 ? data.task_summary.overdue : data.task_summary.todo + data.task_summary.in_progress,
    },
    { id: "strategy", label: "2026 Strategy & Model", icon: <Compass className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1640px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white font-bold text-sm">
              CF
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold text-slate-900 sm:text-base">CampusFest Growth Center</h1>
                <span className="hidden sm:inline-block rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                  Challenge A · Attendee Growth
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                {String(data.meta.event_meta.event_name)} ({data.meta.active_target?.target_version}) · IST ({data.meta.event_meta.timezone})
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex items-center gap-1 overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  tab === item.id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      tab === item.id
                        ? "bg-white/20 text-white"
                        : item.id === "tasks" && data.task_summary.overdue > 0
                        ? "bg-rose-100 text-rose-700"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>

          {/* Right Global Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowTargetModal(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Target className="h-3.5 w-3.5 text-blue-600" /> Targets
            </button>
            <button
              disabled={resetting}
              onClick={handleResetBaseline}
              title="Restore untouched CampusFest 2025 historical dataset"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5 text-slate-500" /> {resetting ? "Resetting..." : "Reset Data"}
            </button>
            <button
              onClick={() => setMobileAiOpen((v) => !v)}
              className="xl:hidden inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Bot className="h-3.5 w-3.5" /> AI Analyst
            </button>
          </div>
        </div>

        {/* Filter Strip */}
        <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-2 sm:px-6">
          <div className="mx-auto flex max-w-[1640px] flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-1.5">
              <CalendarClock className="h-3.5 w-3.5 text-slate-500" />
              <span className="font-medium text-slate-600">IST Snapshot Cutoff:</span>
              <select
                value={cutoffDate}
                onChange={(e) => setCutoffDate(e.target.value)}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-800"
              >
                <option value="latest">Latest / All Records</option>
                <option value="2025-02-15">2025-02-15 (Mid-Feb)</option>
                <option value="2025-03-14">2025-03-14 (Launch Plan End)</option>
                <option value="2025-03-15">2025-03-15 (Revised Plan Start)</option>
                <option value="2025-04-11">2025-04-11 (Pre-Event Eve)</option>
                <option value="2025-04-12">2025-04-12 (Event Day 1 End)</option>
                <option value="2025-04-20">2025-04-20 (Historical Window End)</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-medium text-slate-600">Channel:</span>
              <select
                value={channelFilter}
                onChange={(e) => setChannelFilter(e.target.value)}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800"
              >
                <option value="all">All Channels</option>
                {data.meta.available_channels.map((ch) => (
                  <option key={ch} value={ch}>
                    {ch}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-medium text-slate-600">Owner:</span>
              <select
                value={ownerFilter}
                onChange={(e) => setOwnerFilter(e.target.value)}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800"
              >
                <option value="all">All Owners</option>
                {data.meta.team_members.map((tm) => (
                  <option key={tm.owner_id} value={tm.owner_id}>
                    {tm.owner_name}
                  </option>
                ))}
              </select>
            </div>

            {(cutoffDate !== "latest" || channelFilter !== "all" || ownerFilter !== "all") && (
              <button
                onClick={() => {
                  setCutoffDate("latest");
                  setChannelFilter("all");
                  setOwnerFilter("all");
                }}
                className="text-[11px] font-semibold text-blue-600 hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Split Workspace: Left Operations Modules (A/B/C/Strategy) + Right AI Analyst (D) */}
      <div className="mx-auto grid max-w-[1640px] grid-cols-1 gap-5 px-4 py-5 sm:px-6 xl:grid-cols-12">
        <main className="xl:col-span-8 min-w-0">
          {tab === "dashboard" && (
            <AnalyticsDashboard
              data={data}
              onAskAnalyst={handleAskAnalyst}
              onOpenTargetModal={() => setShowTargetModal(true)}
            />
          )}
          {tab === "campaigns" && (
            <CampaignManager data={data} onRefresh={fetchAnalytics} onAskAnalyst={handleAskAnalyst} />
          )}
          {tab === "tasks" && <TaskManager data={data} onRefresh={fetchAnalytics} />}
          {tab === "strategy" && <GrowthStrategyView data={data} onAskAnalyst={handleAskAnalyst} />}
        </main>

        {/* Desktop Embedded AI Analyst Dock */}
        <aside className="hidden xl:block xl:col-span-4">
          <div className="sticky top-[116px] h-[calc(100vh-132px)]">
            <AiAnalystPanel
              cutoffDate={cutoffDate}
              aiMode={data.ai_status.mode}
              hasGeminiKey={data.ai_status.has_gemini_key}
              externalPrompt={externalPrompt}
              onDataMutated={fetchAnalytics}
            />
          </div>
        </aside>
      </div>

      {/* Mobile / Tablet AI Drawer */}
      {mobileAiOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 xl:hidden">
          <div className="relative h-full w-full max-w-md bg-white p-3 shadow-2xl flex flex-col">
            <button
              onClick={() => setMobileAiOpen(false)}
              className="absolute right-4 top-4 z-10 rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="h-full pt-1">
              <AiAnalystPanel
                cutoffDate={cutoffDate}
                aiMode={data.ai_status.mode}
                hasGeminiKey={data.ai_status.has_gemini_key}
                externalPrompt={externalPrompt}
                onDataMutated={fetchAnalytics}
              />
            </div>
          </div>
        </div>
      )}

      {/* Edit Targets Modal */}
      {showTargetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">Edit Active Festival Targets</h3>
              <button onClick={() => setShowTargetModal(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTargets} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700">Plan Label</label>
                <input
                  value={targetForm.target_version}
                  onChange={(e) => setTargetForm({ ...targetForm, target_version: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Identified Leads Goal</label>
                  <input
                    type="number"
                    min="0"
                    value={targetForm.identified_external_people_goal}
                    onChange={(e) => setTargetForm({ ...targetForm, identified_external_people_goal: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Registrations Goal</label>
                  <input
                    type="number"
                    min="0"
                    value={targetForm.registration_goal}
                    onChange={(e) => setTargetForm({ ...targetForm, registration_goal: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Unique Visitors Goal</label>
                  <input
                    type="number"
                    min="0"
                    value={targetForm.unique_external_visitors_goal}
                    onChange={(e) => setTargetForm({ ...targetForm, unique_external_visitors_goal: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Approved Budget (INR)</label>
                  <input
                    type="number"
                    min="0"
                    value={targetForm.marketing_budget_inr}
                    onChange={(e) => setTargetForm({ ...targetForm, marketing_budget_inr: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowTargetModal(false)} className="rounded-lg border px-4 py-2 font-medium text-slate-700">
                  Cancel
                </button>
                <button type="submit" className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700">
                  Save Targets
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
