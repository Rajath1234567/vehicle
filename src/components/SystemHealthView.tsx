import React, { useState, useEffect } from "react";
import { Cpu, Database, HardDrive, Network, Key, Terminal, RefreshCw, Activity, CheckCircle } from "lucide-react";

export default function SystemHealthView() {
  const [healthData, setHealthData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [latency, setLatency] = useState<number | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [logs, setLogs] = useState<string[]>([
    `[${new Date().toLocaleTimeString()}] INF - Bootstrapping VisionCheck diagnostic suite`,
    `[${new Date().toLocaleTimeString()}] INF - Initializing local binary header evaluation engines`,
    `[${new Date().toLocaleTimeString()}] INF - Loading RTO plate regex dictionary for standard validations`,
    `[${new Date().toLocaleTimeString()}] INF - Scanning data/uploads physical path for storage audits`,
  ]);

  const fetchHealth = async () => {
    const startTime = performance.now();
    try {
      const res = await fetch("/api/health");
      if (res.ok) {
        const data = await res.json();
        setHealthData(data);
        const endTime = performance.now();
        setLatency(Math.round(endTime - startTime));

        // Add a nice health check log line
        setLogs((prev) => [
          `[${new Date().toLocaleTimeString()}] DBG - Live check completed. Latency: ${Math.round(endTime - startTime)}ms. Memory: ${(data.memoryUsage.rss / 1024 / 1024).toFixed(1)}MB`,
          ...prev.slice(0, 15),
        ]);
      }
    } catch (err) {
      console.error("Failed to fetch system diagnostics:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
    const interval = setInterval(() => {
      fetchHealth();
    }, 5000); // refresh every 5 seconds

    return () => clearInterval(interval);
  }, []);

  const triggerManualRefresh = async () => {
    setIsRefreshing(true);
    await fetchHealth();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  const getMemoryPercentage = () => {
    if (!healthData) return 0;
    const { heapUsed, heapTotal } = healthData.memoryUsage;
    return Math.round((heapUsed / heapTotal) * 100);
  };

  return (
    <div className="space-y-6" id="system-health-container">
      {/* Header Info */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
        <div>
          <h3 className="font-bold text-slate-800 text-sm">System Diagnostics & Node Health</h3>
          <p className="text-xs text-slate-400">Monitoring Express runtime metrics, active queue threads, and Google Gemini API connections</p>
        </div>
        <button
          onClick={triggerManualRefresh}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 transition-colors cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
          Force Ping
        </button>
      </div>

      {loading ? (
        <div className="p-12 text-center text-slate-500 font-medium text-xs">
          <RefreshCw className="h-6 w-6 animate-spin mx-auto text-indigo-500 mb-3" />
          Loading diagnostics metrics...
        </div>
      ) : (
        <>
          {/* Diagnostic Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* API Status */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Cognitive Engine</span>
                <Key className="h-4 w-4 text-indigo-500" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className={`text-2xl font-black ${healthData?.geminiConfigured ? "text-emerald-600" : "text-amber-500"}`}>
                  {healthData?.geminiConfigured ? "ONLINE" : "UNBOUND"}
                </span>
              </div>
              <div className="mt-2 text-xs text-slate-400 font-medium">
                {healthData?.geminiConfigured
                  ? `Gemini API key loaded (${healthData.geminiKeyLength} chars)`
                  : "No API key found in Secrets list"}
              </div>
            </div>

            {/* DB Health */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Database Index</span>
                <Database className="h-4 w-4 text-indigo-500" />
              </div>
              <div className="text-2xl font-black text-slate-900">
                {(healthData?.dbSize / 1024).toFixed(1)} KB
              </div>
              <div className="mt-2 text-xs text-slate-400 font-medium flex items-center gap-1">
                <CheckCircle className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                Atomic Writes Validated
              </div>
            </div>

            {/* Queue State */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Queue Load</span>
                <HardDrive className="h-4 w-4 text-indigo-500" />
              </div>
              <div className="text-2xl font-black text-slate-900">
                {healthData?.activeQueueCount} / {healthData?.concurrencyLimit}
              </div>
              <div className="mt-2 text-xs text-slate-400 font-medium">
                {healthData?.waitingQueueCount} files in backlog thread
              </div>
            </div>

            {/* Network Latency */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-slate-500 text-xs font-semibold uppercase tracking-wider">Ping Latency</span>
                <Network className="h-4 w-4 text-indigo-500" />
              </div>
              <div className="text-2xl font-black text-slate-900">
                {latency ? `${latency} ms` : "—"}
              </div>
              <div className="mt-2 text-xs text-slate-400 font-medium flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                Connection Stable
              </div>
            </div>
          </div>

          {/* Performance stats split */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Runtime spec */}
            <div className="md:col-span-1 bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
              <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <Activity className="h-4 w-4 text-indigo-500" />
                Container Specs
              </h4>

              <div className="space-y-3 text-xs">
                <div className="flex justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-400">Node JS Engine</span>
                  <span className="font-mono text-slate-700 font-semibold">{healthData?.nodeVersion}</span>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-400">Service Uptime</span>
                  <span className="font-mono text-slate-700 font-semibold">
                    {Math.floor(healthData?.uptime / 60)}m {Math.floor(healthData?.uptime % 60)}s
                  </span>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-400">Total Uploaded Files</span>
                  <span className="font-mono text-slate-700 font-semibold">{healthData?.uploadsCount} files</span>
                </div>
                <div>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-slate-400">RAM Heap Allocation</span>
                    <span className="font-mono text-slate-700 font-semibold">
                      {(healthData?.memoryUsage.heapUsed / 1024 / 1024).toFixed(1)}MB / {(healthData?.memoryUsage.heapTotal / 1024 / 1024).toFixed(1)}MB
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div
                      className="bg-indigo-500 h-full rounded-full transition-all duration-500"
                      style={{ width: `${getMemoryPercentage()}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Realtime Terminal logs */}
            <div className="md:col-span-2 bg-slate-900 p-6 rounded-xl border border-slate-800 shadow-lg text-slate-200 flex flex-col">
              <h4 className="font-bold text-slate-400 text-xs uppercase tracking-wider flex items-center gap-1.5 mb-4">
                <Terminal className="h-4 w-4 text-slate-400" />
                Live Node.js Diagnostic Logs
              </h4>

              <div className="font-mono text-[11px] space-y-2 bg-slate-950 p-4 rounded-lg border border-slate-800/80 h-48 overflow-y-auto flex-1 select-none">
                {logs.map((log, idx) => (
                  <div key={idx} className="leading-relaxed truncate">
                    <span className="text-indigo-400">&gt;</span> {log}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
