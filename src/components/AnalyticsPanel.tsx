import React from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from "recharts";
import { AnalyticsSummary, JobStatus } from "../types.js";
import { ShieldCheck, ShieldAlert, Image, Activity, AlertTriangle } from "lucide-react";

interface AnalyticsPanelProps {
  analytics: AnalyticsSummary | null;
}

const COLORS = ["#10b981", "#ef4444", "#3b82f6", "#f59e0b"];

export default function AnalyticsPanel({ analytics }: AnalyticsPanelProps) {
  if (!analytics) {
    return (
      <div className="h-64 flex items-center justify-center bg-slate-50 border border-slate-100 rounded-2xl animate-pulse">
        <span className="text-slate-400 text-sm font-medium">Computing live field metrics...</span>
      </div>
    );
  }

  // Bar chart data for quality check failures
  const qualityBarData = [
    { name: "Blurry", count: analytics.failedQualityChecks.blurryCount, color: "#3b82f6" },
    { name: "Low Light", count: analytics.failedQualityChecks.lowLightCount, color: "#6366f1" },
    { name: "Duplicate", count: analytics.failedQualityChecks.duplicateCount, color: "#8b5cf6" },
    { name: "Screenshot", count: analytics.failedQualityChecks.screenshotCount, color: "#ec4899" },
    { name: "Tampered", count: analytics.failedQualityChecks.tamperedCount, color: "#f43f5e" },
    { name: "Bad Plate", count: analytics.failedQualityChecks.invalidPlateCount, color: "#f59e0b" },
  ];

  // Pie chart data for status splits
  const statusPieData = [
    { name: "Completed", value: analytics.statusCounts[JobStatus.COMPLETED] || 0, color: "#10b981" },
    { name: "Failed", value: analytics.statusCounts[JobStatus.FAILED] || 0, color: "#f43f5e" },
    { name: "Processing", value: analytics.statusCounts[JobStatus.PROCESSING] || 0, color: "#3b82f6" },
    { name: "Pending", value: analytics.statusCounts[JobStatus.PENDING] || 0, color: "#f59e0b" },
  ].filter(item => item.value > 0);

  // Calculate pass rates (e.g. Completed jobs with no major visual issues and a valid plate)
  const totalCompleted = analytics.statusCounts[JobStatus.COMPLETED] || 0;
  const standardPassCount = Math.max(0, totalCompleted - Object.values(analytics.failedQualityChecks).reduce((a, b) => Math.max(a, b), 0));
  const passRate = totalCompleted > 0 ? Math.round((standardPassCount / totalCompleted) * 100) : 100;
  const confidencePercent = Math.round(analytics.averageConfidence * 100);
  const totalIssues = Object.values(analytics.failedQualityChecks).reduce((sum, count) => sum + count, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8" id="analytics-section">
      {/* KPI Stats Cards */}
      <div className="lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        {/* Total Uploads */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-indigo-50/40 to-transparent rounded-bl-full pointer-events-none transition-all group-hover:scale-110"></div>
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Field Uploads</span>
              <h3 className="text-3xl font-black text-slate-800 mt-1 tracking-tight">{analytics.totalCount}</h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center transition-transform group-hover:scale-105 shadow-sm shadow-indigo-100">
              <Image className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-1.5 text-xs text-slate-400 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
            Deduplicated active stream
          </div>
        </div>

        {/* Audit Pass Rate */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between relative overflow-hidden group">
          <div className={`absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl pointer-events-none transition-all group-hover:scale-110 rounded-bl-full ${
            passRate >= 80 ? "from-emerald-50/40" : passRate >= 50 ? "from-amber-50/40" : "from-rose-50/40"
          }`}></div>
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Audit Pass Rate</span>
              <h3 className={`text-3xl font-black mt-1 tracking-tight ${
                passRate >= 80 ? "text-emerald-600" : passRate >= 50 ? "text-amber-500" : "text-rose-600"
              }`}>
                {passRate}%
              </h3>
            </div>
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105 shadow-sm ${
              passRate >= 80 
                ? "bg-emerald-50 text-emerald-600 shadow-emerald-100" 
                : passRate >= 50 
                  ? "bg-amber-50 text-amber-500 shadow-amber-100" 
                  : "bg-rose-50 text-rose-600 shadow-rose-100"
            }`}>
              {passRate >= 80 ? <ShieldCheck className="h-5 w-5" /> : <ShieldAlert className="h-5 w-5" />}
            </div>
          </div>
          <div className="mt-4 space-y-1.5">
            <div className="w-full bg-slate-100 h-1 rounded-full overflow-hidden">
              <div 
                className={`h-full rounded-full transition-all duration-1000 ${
                  passRate >= 80 ? "bg-emerald-500" : passRate >= 50 ? "bg-amber-500" : "bg-rose-500"
                }`}
                style={{ width: `${passRate}%` }}
              ></div>
            </div>
            <div className="flex items-center justify-between text-[10px] font-semibold">
              <span className={passRate >= 80 ? "text-emerald-600" : passRate >= 50 ? "text-amber-600" : "text-rose-600"}>
                {passRate >= 80 ? "Compliant State" : passRate >= 50 ? "Inspection Warning" : "Action Required"}
              </span>
              <span className="text-slate-400">{passRate}/100</span>
            </div>
          </div>
        </div>

        {/* Avg Confidence */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-violet-50/40 to-transparent rounded-bl-full pointer-events-none transition-all group-hover:scale-110"></div>
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Avg Trust Confidence</span>
              <h3 className="text-3xl font-black text-slate-800 mt-1 tracking-tight">{confidencePercent}%</h3>
            </div>
            <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center transition-transform group-hover:scale-105 shadow-sm shadow-violet-100">
              <Activity className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 space-y-1.5">
            <div className="w-full bg-slate-100 h-1 rounded-full overflow-hidden">
              <div 
                className="h-full bg-violet-500 rounded-full transition-all duration-1000"
                style={{ width: `${confidencePercent}%` }}
              ></div>
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
              <span>Threshold: &gt;85%</span>
              <span className="font-semibold text-violet-600">Model verified</span>
            </div>
          </div>
        </div>

        {/* Flagged Issues */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/60 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between relative overflow-hidden group">
          <div className={`absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl pointer-events-none transition-all group-hover:scale-110 rounded-bl-full ${
            totalIssues > 0 ? "from-rose-50/40" : "from-emerald-50/40"
          }`}></div>
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Flagged Visual Issues</span>
              <h3 className={`text-3xl font-black mt-1 tracking-tight ${totalIssues > 0 ? "text-rose-500" : "text-emerald-600"}`}>
                {totalIssues}
              </h3>
            </div>
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105 shadow-sm ${
              totalIssues > 0 ? "bg-rose-50 text-rose-500 shadow-rose-100" : "bg-emerald-50 text-emerald-600 shadow-emerald-100"
            }`}>
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold">
            <span className={`w-1.5 h-1.5 rounded-full ${totalIssues > 0 ? "bg-rose-500 animate-pulse" : "bg-emerald-500"}`}></span>
            <span className={totalIssues > 0 ? "text-rose-600" : "text-emerald-600"}>
              {totalIssues > 0 ? `${totalIssues} defects recorded` : "Inspection completely clean"}
            </span>
          </div>
        </div>
      </div>

      {/* Visual Defect Types Bar Chart */}
      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm md:col-span-1 lg:col-span-2">
        <h3 className="text-sm font-semibold text-slate-900 mb-1">Visual Defects & Quality Flag Distributions</h3>
        <p className="text-xs text-slate-500 mb-6">Total occurrences of failed checks amongst completed analyses</p>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={qualityBarData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" tickLine={false} tick={{ fill: "#64748b", fontSize: 12 }} />
              <YAxis tickLine={false} tick={{ fill: "#64748b", fontSize: 12 }} allowDecimals={false} />
              <Tooltip
                cursor={{ fill: "#f8fafc" }}
                contentStyle={{ background: "#1e293b", borderRadius: "10px", color: "#fff", border: "none", fontSize: "12px" }}
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {qualityBarData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Job processing states Pie/List */}
      <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 mb-1">Processing Status Breakdown</h3>
          <p className="text-xs text-slate-500 mb-6">Current active queue and status summary</p>
          <div className="h-44 flex items-center justify-center">
            {statusPieData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {statusPieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: "#1e293b", borderRadius: "10px", color: "#fff", border: "none", fontSize: "12px" }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <span className="text-xs text-slate-400 font-medium">No uploads evaluated yet</span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mt-4 border-t border-slate-100 pt-4">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"></span>
            <span className="text-xs text-slate-600 font-medium">
              Completed ({analytics.statusCounts[JobStatus.COMPLETED] || 0})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0"></span>
            <span className="text-xs text-slate-600 font-medium">
              Failed ({analytics.statusCounts[JobStatus.FAILED] || 0})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0"></span>
            <span className="text-xs text-slate-600 font-medium">
              Processing ({analytics.statusCounts[JobStatus.PROCESSING] || 0})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0"></span>
            <span className="text-xs text-slate-600 font-medium">
              Pending ({analytics.statusCounts[JobStatus.PENDING] || 0})
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
