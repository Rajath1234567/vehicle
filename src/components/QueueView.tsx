import React from "react";
import { Job, JobStatus } from "../types";
import { Loader2, Play, Hourglass, ShieldCheck, Cpu, RefreshCw, Layers } from "lucide-react";

interface QueueViewProps {
  jobs: Job[];
  onSelectJob: (jobId: string) => void;
  onDeleteJob: (jobId: string) => void;
  onRefresh: () => void;
}

export default function QueueView({ jobs, onSelectJob, onDeleteJob, onRefresh }: QueueViewProps) {
  const queueJobs = jobs.filter(
    (j) => j.status === JobStatus.PENDING || j.status === JobStatus.PROCESSING
  );

  const activeJobs = queueJobs.filter((j) => j.status === JobStatus.PROCESSING);
  const pendingJobs = queueJobs.filter((j) => j.status === JobStatus.PENDING);

  return (
    <div className="space-y-6" id="queue-view-container">
      {/* Queue Header Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Queue Length</div>
          <div className="text-3xl font-black mt-1 text-slate-900 flex items-baseline gap-2">
            {queueJobs.length}
            <span className="text-xs font-medium text-slate-400">jobs pending</span>
          </div>
          <div className="mt-2 text-xs text-slate-400 font-medium">Asynchronous FIFO Order</div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Active Workers</div>
          <div className="text-3xl font-black mt-1 text-indigo-600 flex items-baseline gap-2">
            {activeJobs.length} / 2
            <span className="text-xs font-medium text-slate-400">active threads</span>
          </div>
          <div className="mt-2 text-xs text-slate-400 font-medium">Auto-regulated load limits</div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Processor Engine</div>
          <div className="text-lg font-bold mt-1 text-slate-800 flex items-center gap-1.5">
            <Cpu className="h-4 w-4 text-indigo-500" />
            Gemini 3.5 Flash
          </div>
          <div className="mt-3 text-xs text-slate-400 font-medium">Low-latency multimodal agent</div>
        </div>
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-slate-500 text-xs font-semibold uppercase tracking-wider">System State</div>
          <div className="text-lg font-bold mt-1 text-slate-800 flex items-center gap-2">
            {activeJobs.length > 0 ? (
              <>
                <span className="flex h-2.5 w-2.5 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500"></span>
                </span>
                <span className="text-amber-700">Executing Checks</span>
              </>
            ) : (
              <>
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
                <span className="text-emerald-700">Idle / Ready</span>
              </>
            )}
          </div>
          <button
            onClick={onRefresh}
            className="mt-2 flex items-center gap-1 text-[10px] text-indigo-600 hover:text-indigo-800 font-bold uppercase tracking-wider cursor-pointer transition-colors"
          >
            <RefreshCw className="h-3 w-3 animate-spin-slow" />
            Force Feed Sync
          </button>
        </div>
      </div>

      {/* Main Queue Workspace */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-800 text-sm">Background Thread Queue</h3>
            <p className="text-xs text-slate-400">Monitoring real-time quality check pipelines and state machine transitions</p>
          </div>
          <span className="text-xs font-medium text-slate-400">
            {activeJobs.length} processing • {pendingJobs.length} waiting
          </span>
        </div>

        {queueJobs.length === 0 ? (
          <div className="p-12 text-center max-w-md mx-auto">
            <div className="w-12 h-12 rounded-full bg-indigo-50 flex items-center justify-center mx-auto text-indigo-500 mb-4">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h4 className="text-sm font-bold text-slate-800">Queue is completely empty</h4>
            <p className="text-xs text-slate-400 mt-1">
              There are no pending or active inspections at the moment. All submitted field vehicle images have been checked. Use the dashboard to upload images.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {queueJobs.map((job) => {
              const isActive = job.status === JobStatus.PROCESSING;
              return (
                <div key={job.id} className="p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 hover:bg-slate-50/50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${isActive ? "bg-amber-50 text-amber-600" : "bg-slate-100 text-slate-400"}`}>
                      {isActive ? (
                        <Loader2 className="h-5 w-5 animate-spin" />
                      ) : (
                        <Hourglass className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-slate-500">{job.id}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                          isActive ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-600"
                        }`}>
                          {job.status}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-slate-700 mt-0.5">{job.metadata.originalName}</div>
                      <div className="text-xs text-slate-400 flex items-center gap-2 mt-1">
                        <span>Size: {(job.metadata.size / 1024).toFixed(1)} KB</span>
                        <span>•</span>
                        <span>MIME: {job.metadata.mimeType}</span>
                        <span>•</span>
                        <span>Queued at: {new Date(job.queuedAt).toLocaleTimeString()}</span>
                      </div>
                    </div>
                  </div>

                  {/* Flow Steps */}
                  <div className="flex items-center gap-1 bg-slate-50 p-2 rounded-lg border border-slate-200/50 text-[11px] text-slate-500 font-medium">
                    <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 rounded font-bold">1. Header Parse</span>
                    <span className="text-slate-300">→</span>
                    <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 rounded font-bold">2. Hash Dedupe</span>
                    <span className="text-slate-300">→</span>
                    <span className={`px-1.5 py-0.5 rounded ${isActive ? "bg-amber-100 text-amber-700 font-bold animate-pulse" : "bg-slate-200/80 text-slate-400"}`}>
                      3. Cognitive Audit
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => onSelectJob(job.id)}
                      className="px-3 py-1.5 bg-white border border-slate-200 hover:border-indigo-300 text-slate-700 hover:text-indigo-600 rounded-lg text-xs font-bold transition-all shadow-sm cursor-pointer"
                    >
                      Inspect Feed
                    </button>
                    <button
                      onClick={() => onDeleteJob(job.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      title="De-queue Job"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
