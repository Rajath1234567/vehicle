import React, { useState, useEffect } from "react";
import { Job, AnalyticsSummary } from "./types";
import UploadZone from "./components/UploadZone";
import AnalyticsPanel from "./components/AnalyticsPanel";
import JobsList from "./components/JobsList";
import JobDetailsModal from "./components/JobDetailsModal";
import QueueView from "./components/QueueView";
import ArchiveView from "./components/ArchiveView";
import OcrView from "./components/OcrView";
import SystemHealthView from "./components/SystemHealthView";
import { ShieldCheck, RefreshCw, Layers, FileImage, HelpCircle } from "lucide-react";

export default function App() {
  const [currentTab, setCurrentTab] = useState<"dashboard" | "queue" | "archive" | "ocr" | "health">("dashboard");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Fetch all jobs and analytics summary
  const fetchData = async () => {
    try {
      const [jobsRes, analyticsRes] = await Promise.all([
        fetch("/api/jobs"),
        fetch("/api/analytics"),
      ]);

      if (jobsRes.ok && analyticsRes.ok) {
        const jobsData = await jobsRes.json();
        const analyticsData = await analyticsRes.json();
        setJobs(jobsData);
        setAnalytics(analyticsData);
      }
    } catch (err) {
      console.error("[Dashboard] Error fetching updates:", err);
    }
  };

  const triggerManualRefresh = async () => {
    setIsRefreshing(true);
    await fetchData();
    setTimeout(() => setIsRefreshing(false), 800);
  };

  // Poll for job status updates and live metrics every 4 seconds
  useEffect(() => {
    fetchData();
    const interval = setInterval(() => {
      fetchData();
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  // Handle upload completion - trigger refresh and set selected to view status immediately
  const handleUploadSuccess = (jobId: string) => {
    fetchData();
    setSelectedJobId(jobId); // Open modal immediately to show processing state!
  };

  // Retry job quality analysis
  const handleRetryJob = async (jobId: string) => {
    try {
      const response = await fetch(`/api/jobs/${jobId}/retry`, {
        method: "POST",
      });
      if (response.ok) {
        fetchData();
      }
    } catch (err) {
      console.error("[Dashboard] Failed to retry job:", err);
    }
  };

  // Delete a job
  const handleDeleteJob = async (jobId: string) => {
    if (confirm("Are you sure you want to delete this job and its uploaded photo from server logs?")) {
      try {
        const response = await fetch(`/api/jobs/${jobId}`, {
          method: "DELETE",
        });
        if (response.ok) {
          if (selectedJobId === jobId) {
            setSelectedJobId(null);
          }
          fetchData();
        }
      } catch (err) {
        console.error("[Dashboard] Failed to delete job:", err);
      }
    }
  };

  const pendingJobsCount = jobs.filter(j => j.status === "pending" || j.status === "processing").length;

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-slate-50 text-slate-900 font-sans" id="main-app-container">
      {/* Left Sidebar */}
      <aside className="w-full md:w-64 bg-slate-900 text-slate-300 flex flex-col shrink-0 border-b md:border-b-0 md:border-r border-slate-800">
        <div className="p-6 flex items-center gap-3 border-b border-slate-800">
          <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center text-white font-bold shadow-md shadow-indigo-500/20">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <span className="font-semibold text-white tracking-tight">VisionCheck Pro</span>
        </div>
        <nav className="flex-1 p-4 space-y-1">
          <button
            onClick={() => setCurrentTab("dashboard")}
            className={`w-full px-4 py-2 rounded-md flex items-center gap-3 font-medium text-sm transition-all cursor-pointer text-left ${
              currentTab === "dashboard"
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${currentTab === "dashboard" ? "bg-white" : "bg-indigo-400"}`}></span>
            Dashboard
          </button>
          <button
            onClick={() => setCurrentTab("queue")}
            className={`w-full px-4 py-2 rounded-md flex items-center gap-3 font-medium text-sm transition-all cursor-pointer text-left ${
              currentTab === "queue"
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${currentTab === "queue" ? "bg-white animate-pulse" : "bg-amber-400"}`}></span>
            Processing Queue
            {pendingJobsCount > 0 && (
              <span className="ml-auto text-[10px] font-black bg-amber-500 text-slate-900 px-1.5 py-0.5 rounded-full">
                {pendingJobsCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setCurrentTab("archive")}
            className={`w-full px-4 py-2 rounded-md flex items-center gap-3 font-medium text-sm transition-all cursor-pointer text-left ${
              currentTab === "archive"
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${currentTab === "archive" ? "bg-white" : "bg-emerald-400"}`}></span>
            Analysis Archive
          </button>
          <button
            onClick={() => setCurrentTab("ocr")}
            className={`w-full px-4 py-2 rounded-md flex items-center gap-3 font-medium text-sm transition-all cursor-pointer text-left ${
              currentTab === "ocr"
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${currentTab === "ocr" ? "bg-white" : "bg-blue-400"}`}></span>
            OCR Dictionary
          </button>
          <button
            onClick={() => setCurrentTab("health")}
            className={`w-full px-4 py-2 rounded-md flex items-center gap-3 font-medium text-sm transition-all cursor-pointer text-left ${
              currentTab === "health"
                ? "bg-indigo-600 text-white"
                : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${currentTab === "health" ? "bg-white" : "bg-sky-400"}`}></span>
            System Health
          </button>
        </nav>
        <div className="p-6 border-t border-slate-800 hidden md:block">
          <div className="text-xs uppercase text-slate-500 font-bold mb-2 tracking-widest">Pipeline Status</div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">Worker Limit</span>
            <span className="text-emerald-400 font-semibold">2 Active</span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="bg-white border-b border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between px-6 py-4 sm:h-16 gap-4 shrink-0 sticky top-0 z-40">
          <div>
            <h1 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              Validation Dashboard
              <span className="text-[10px] font-bold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full uppercase border border-indigo-200">
                Audit engine v1.0
              </span>
            </h1>
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
            {pendingJobsCount > 0 ? (
              <div className="flex items-center gap-2 px-3 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded-full text-xs font-medium">
                <span className="animate-pulse w-2 h-2 rounded-full bg-amber-400"></span>
                {pendingJobsCount} job{pendingJobsCount > 1 ? "s" : ""} in queue
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                Queue idle
              </div>
            )}

            <button
              onClick={triggerManualRefresh}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 border border-slate-200 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
              id="refresh-all-btn"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
              Sync Feeds
            </button>
            
            <button
              onClick={() => {
                alert(
                  "Vehicle Field Image Quality Analyzer\n\nThis application is designed to ingest uploaded vehicle photos asynchronously. It parses dimensions on the server directly from the file headers, generates secure file hashes for duplicate detection, and triggers background workers that analyze quality metrics (blur, low-light, screenshots, tamper detection, and license plate OCR) via Google's Gemini Multimodal models.\n\nAll state transitions, concurrency limits, and database writes are managed in real-time."
                );
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              title="Documentation Info"
            >
              <HelpCircle className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Dynamic Workspace Views */}
        <div className="p-6 md:p-8 flex-1 overflow-y-auto max-w-7xl w-full mx-auto">
          {currentTab === "dashboard" && (
            <div className="space-y-6">
              {/* Upload Zone Component */}
              <UploadZone onUploadSuccess={handleUploadSuccess} />

              {/* Analytics Summary Panel */}
              <AnalyticsPanel analytics={analytics} />

              {/* Jobs Feed Log Component */}
              <JobsList
                jobs={jobs}
                onSelectJob={(id) => setSelectedJobId(id)}
                onRetryJob={handleRetryJob}
                onDeleteJob={handleDeleteJob}
              />
            </div>
          )}

          {currentTab === "queue" && (
            <QueueView
              jobs={jobs}
              onSelectJob={(id) => setSelectedJobId(id)}
              onDeleteJob={handleDeleteJob}
              onRefresh={fetchData}
            />
          )}

          {currentTab === "archive" && (
            <ArchiveView
              jobs={jobs}
              onSelectJob={(id) => setSelectedJobId(id)}
              onDeleteJob={handleDeleteJob}
            />
          )}

          {currentTab === "ocr" && (
            <OcrView
              jobs={jobs}
              onSelectJob={(id) => setSelectedJobId(id)}
            />
          )}

          {currentTab === "health" && (
            <SystemHealthView />
          )}
        </div>

        {/* Elegant, humble footer */}
        <footer className="text-center py-8 text-slate-400 text-xs font-medium border-t border-slate-200 max-w-7xl w-full mx-auto px-6">
          <p>Vehicle Field Image Quality Checking Engine • Fully Asynchronous Architecture</p>
          <p className="text-[10px] text-slate-300 mt-1">
            Utilizing direct header binary dimensions evaluation and Google Gemini-powered Multimodal Quality Checking protocols
          </p>
        </footer>
      </main>

      {/* Job Inspector Modal */}
      <JobDetailsModal
        jobId={selectedJobId}
        jobs={jobs}
        onClose={() => setSelectedJobId(null)}
      />
    </div>
  );
}
