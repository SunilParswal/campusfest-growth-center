"use client";

import React, { useState } from "react";
import { AlertCircle, Calendar, CheckSquare, Clock, Plus, Search, Trash2, X } from "lucide-react";
import type { AnalyticsPayload, TaskItem } from "./types";

interface Props {
  data: AnalyticsPayload;
  onRefresh: () => Promise<void>;
}

export default function TaskManager({ data, onRefresh }: Props) {
  const [statusFilter, setStatusFilter] = useState<"all" | "overdue" | "todo" | "in_progress" | "done">("all");
  const [campaignFilter, setCampaignFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState("");
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    campaign_id: data.campaigns[0]?.campaign_id || "C04",
    owner_id: data.meta.team_members[0]?.owner_id || "T03",
    priority: "high" as TaskItem["priority"],
    status: "todo" as TaskItem["status"],
    deadline: data.meta.today_ist,
    execution_notes: "",
  });

  const filteredTasks = data.tasks.filter((t) => {
    if (statusFilter === "overdue" && !t.is_overdue) return false;
    if (statusFilter !== "all" && statusFilter !== "overdue" && t.status !== statusFilter) return false;
    if (campaignFilter !== "all" && t.campaign_id !== campaignFilter) return false;
    if (search.trim()) {
      const s = search.toLowerCase();
      return (
        t.title.toLowerCase().includes(s) ||
        t.owner_name.toLowerCase().includes(s) ||
        (t.campaign_name || "").toLowerCase().includes(s) ||
        t.task_id.toLowerCase().includes(s)
      );
    }
    return true;
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          campaign_id: form.campaign_id === "none" ? null : form.campaign_id,
        }),
      });
      if (res.ok) {
        setShowCreate(false);
        setForm({ ...form, title: "", description: "", execution_notes: "" });
        await onRefresh();
      }
    } finally {
      setBusy(false);
    }
  };

  const updateTask = async (taskId: string, patch: Partial<TaskItem>) => {
    setBusy(true);
    try {
      await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const deleteTask = async (taskId: string) => {
    setBusy(true);
    try {
      await fetch(`/api/tasks/${taskId}`, { method: "DELETE" });
      await onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const priorityBadge = (p: TaskItem["priority"]) => {
    switch (p) {
      case "critical":
        return "bg-rose-50 text-rose-700 border-rose-200";
      case "high":
        return "bg-amber-50 text-amber-800 border-amber-200";
      case "medium":
        return "bg-blue-50 text-blue-700 border-blue-200";
      case "low":
        return "bg-slate-100 text-slate-600 border-slate-200";
    }
  };

  return (
    <div className="space-y-5">
      {/* Task KPI Summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Total Tasks", value: data.task_summary.total, cls: "text-slate-900" },
          { label: "To Do", value: data.task_summary.todo, cls: "text-slate-800" },
          { label: "In Progress", value: data.task_summary.in_progress, cls: "text-blue-700" },
          { label: "Completed", value: data.task_summary.done, cls: "text-emerald-700" },
          { label: "Overdue", value: data.task_summary.overdue, cls: "text-rose-600" },
          { label: "Due ≤ 7 Days", value: data.task_summary.upcoming_7d, cls: "text-amber-700" },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <div className="text-[11px] font-medium text-slate-500">{item.label}</div>
            <div className={`mt-1 text-xl font-bold ${item.cls}`}>{item.value}</div>
          </div>
        ))}
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks, owners..."
              className="rounded-lg border border-slate-200 pl-8 pr-3 py-1.5 text-xs text-slate-800"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="all">All Statuses</option>
            <option value="overdue">Overdue Only ({data.task_summary.overdue})</option>
            <option value="todo">To Do</option>
            <option value="in_progress">In Progress</option>
            <option value="done">Done</option>
          </select>
          <select
            value={campaignFilter}
            onChange={(e) => setCampaignFilter(e.target.value)}
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700"
          >
            <option value="all">All Campaigns</option>
            {data.campaigns.map((c) => (
              <option key={c.campaign_id} value={c.campaign_id}>
                {c.campaign_id} · {c.campaign_name}
              </option>
            ))}
          </select>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" /> Create Task
        </button>
      </div>

      {/* Task List */}
      <div className="space-y-3">
        {filteredTasks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
            No tasks match your active filters.
          </div>
        ) : (
          filteredTasks.map((t) => (
            <div
              key={t.task_id}
              className={`rounded-xl border bg-white p-4 shadow-xs transition-colors ${
                t.is_overdue ? "border-rose-300 bg-rose-50/20" : "border-slate-200"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex-1 min-w-[240px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-slate-500">{t.task_id}</span>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${priorityBadge(t.priority)}`}>
                      {t.priority}
                    </span>
                    {t.campaign_id && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {t.campaign_id} · {t.campaign_name}
                      </span>
                    )}
                    {t.source === "ai_copilot" && (
                      <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                        AI Proposed & Approved
                      </span>
                    )}
                    {t.is_overdue && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        <AlertCircle className="h-3 w-3" /> {Math.abs(t.days_until_due)}d overdue
                      </span>
                    )}
                  </div>
                  <h4 className={`mt-1.5 text-sm font-bold ${t.status === "done" ? "line-through text-slate-400" : "text-slate-900"}`}>
                    {t.title}
                  </h4>
                  {t.description && <p className="mt-1 text-xs text-slate-600">{t.description}</p>}

                  {/* Execution Notes */}
                  <div className="mt-2.5 rounded-lg bg-slate-50 p-2.5 text-xs">
                    {editingNotesId === t.task_id ? (
                      <div className="flex gap-2">
                        <input
                          value={notesDraft}
                          onChange={(e) => setNotesDraft(e.target.value)}
                          className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs"
                          placeholder="Add execution notes..."
                        />
                        <button
                          disabled={busy}
                          onClick={async () => {
                            await updateTask(t.task_id, { execution_notes: notesDraft });
                            setEditingNotesId(null);
                          }}
                          className="rounded bg-slate-900 px-2.5 py-1 font-semibold text-white"
                        >
                          Save
                        </button>
                        <button onClick={() => setEditingNotesId(null)} className="rounded border px-2 py-1 text-slate-600">
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-slate-700">
                          <span className="font-semibold text-slate-500">Notes: </span>
                          {t.execution_notes || <span className="italic text-slate-400">No execution notes yet</span>}
                        </div>
                        <button
                          onClick={() => {
                            setEditingNotesId(t.task_id);
                            setNotesDraft(t.execution_notes || "");
                          }}
                          className="shrink-0 text-[11px] font-semibold text-blue-600 hover:underline"
                        >
                          Edit note
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Controls */}
                <div className="flex flex-col items-end gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <select
                      disabled={busy}
                      value={t.status}
                      onChange={(e) => updateTask(t.task_id, { status: e.target.value as TaskItem["status"] })}
                      className={`rounded-lg border px-2.5 py-1 font-semibold ${
                        t.status === "done"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : t.status === "in_progress"
                          ? "border-blue-200 bg-blue-50 text-blue-700"
                          : "border-slate-200 bg-white text-slate-700"
                      }`}
                    >
                      <option value="todo">To Do</option>
                      <option value="in_progress">In Progress</option>
                      <option value="done">Done</option>
                    </select>
                    <button
                      disabled={busy}
                      onClick={() => deleteTask(t.task_id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Delete task"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <CheckSquare className="h-3 w-3 text-slate-400" /> {t.owner_name}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3 text-slate-400" />
                      <input
                        type="date"
                        value={t.deadline}
                        onChange={(e) => updateTask(t.task_id, { deadline: e.target.value })}
                        className="rounded border border-transparent hover:border-slate-200 bg-transparent px-1 py-0.5 text-[11px]"
                      />
                    </span>
                    {!t.is_overdue && t.status !== "done" && (
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Clock className="h-3 w-3" /> {t.days_until_due === 0 ? "Due today" : `in ${t.days_until_due}d`}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create Task Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">Create Execution Task</h3>
              <button onClick={() => setShowCreate(false)} className="rounded p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700">Task Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  placeholder="e.g., Launch WhatsApp waitlist recovery blast"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700">Linked Campaign</label>
                  <select
                    value={form.campaign_id}
                    onChange={(e) => setForm({ ...form, campaign_id: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  >
                    <option value="none">General / Cross-Campaign</option>
                    {data.campaigns.map((c) => (
                      <option key={c.campaign_id} value={c.campaign_id}>
                        {c.campaign_id} · {c.campaign_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Owner</label>
                  <select
                    value={form.owner_id}
                    onChange={(e) => setForm({ ...form, owner_id: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  >
                    {data.meta.team_members.map((tm) => (
                      <option key={tm.owner_id} value={tm.owner_id}>
                        {tm.owner_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Priority</label>
                  <select
                    value={form.priority}
                    onChange={(e) => setForm({ ...form, priority: e.target.value as TaskItem["priority"] })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700">Deadline</label>
                  <input
                    type="date"
                    required
                    value={form.deadline}
                    onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-700">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700">Execution Notes</label>
                <input
                  value={form.execution_notes}
                  onChange={(e) => setForm({ ...form, execution_notes: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg border px-4 py-2 font-medium text-slate-700">
                  Cancel
                </button>
                <button disabled={busy} type="submit" className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700">
                  {busy ? "Creating..." : "Create Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
