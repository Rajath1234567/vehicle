import React, { useState } from "react";
import { Job, JobStatus } from "../types";
import { Search, Sparkles, CheckCircle2, AlertTriangle, ShieldAlert, FileJson, ArrowUpRight, HelpCircle } from "lucide-react";

interface ArchiveViewProps {
  jobs: Job[];
  onSelectJob: (jobId: string) => void;
  onDeleteJob: (jobId: string) => void;
}

export default function ArchiveView({ jobs, onSelectJob, onDeleteJob }: ArchiveViewProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [qualityFilter, setQualityFilter] = useState("all");

  const completedJobs = jobs.filter(
    (j) => j.status === JobStatus.COMPLETED || j.status === JobStatus.FAILED
  );

  const filteredJobs = completedJobs.filter((job) => {
    // 1. Search term
    const matchesSearch =
      job.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      job.metadata.originalName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (job.analysis?.licensePlateText &&
        job.analysis.licensePlateText.toLowerCase().includes(searchTerm.toLowerCase()));

    // 2. Quality defect filters
    let matchesQuality = true;
    if (qualityFilter !== "all" && job.status === JobStatus.COMPLETED && job.analysis) {
      const { isBlurry, isLowLight, isScreenshotOrPhotoOfPhoto, isEditedOrTampered, isPlateFormatValid, exactDuplicateOfId } = job.analysis;
      if (qualityFilter === "blurry") matchesQuality = isBlurry;
      else if (qualityFilter === "low_light") matchesQuality = isLowLight;
      else if (qualityFilter === "screenshot") matchesQuality = isScreenshotOrPhotoOfPhoto;
      else if (qualityFilter === "tampered") matchesQuality = isEditedOrTampered;
      else if (qualityFilter === "invalid_plate") matchesQuality = !isPlateFormatValid;
      else if (qualityFilter === "duplicate") matchesQuality = !!exactDuplicateOfId;
      else if (qualityFilter === "clean") {
        matchesQuality = !isBlurry && !isLowLight && !isScreenshotOrPhotoOfPhoto && !isEditedOrTampered && isPlateFormatValid;
      }
    } else if (qualityFilter !== "all" && job.status !== JobStatus.COMPLETED) {
      matchesQuality = false;
    }

    return matchesSearch && matchesQuality;
  });

  const downloadJsonArchive = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(filteredJobs, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `visioncheck_archive_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="space-y-6" id="archive-view-container">
      {/* Search and filter row */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-slate-800 text-sm">Cognitive Audit Archive</h3>
          <p className="text-xs text-slate-400">Query and download analysis history of audited field photos</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Search bar */}
          <div className="relative w-full md:w-64">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 pointer-events-none">
              <Search className="h-4 w-4" />
            </span>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search plate, ID, file..."
              className="w-full pl-9 pr-4 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-700 bg-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          {/* Quality dropdown */}
          <select
            value={qualityFilter}
            onChange={(e) => setQualityFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 bg-white focus:outline-none"
          >
            <option value="all">All Audits</option>
            <option value="clean">Clean (Passed All)</option>
            <option value="blurry">Blurry Only</option>
            <option value="low_light">Low Light Only</option>
            <option value="screenshot">Screenshot Only</option>
            <option value="tampered">Photoshop/Tampered</option>
            <option value="duplicate">Duplicates Only</option>
            <option value="invalid_plate">Invalid Plate Formatting</option>
          </select>

          {/* Export JSON */}
          <button
            onClick={downloadJsonArchive}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors cursor-pointer shadow-sm shadow-indigo-500/10"
          >
            <FileJson className="h-3.5 w-3.5" />
            Export Audit Logs
          </button>
        </div>
      </div>

      {/* Main archive grid/table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {filteredJobs.length === 0 ? (
          <div className="p-12 text-center max-w-md mx-auto">
            <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center mx-auto text-slate-400 mb-3 border border-slate-200/50">
              <Search className="h-5 w-5" />
            </div>
            <h4 className="text-sm font-bold text-slate-800">No matching archived records</h4>
            <p className="text-xs text-slate-400 mt-1">
              Could not find any audited jobs fitting the search parameters or filter flags. Try loosening your criteria or upload files.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 text-slate-500 text-[10px] uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3 font-semibold">Audit Job ID</th>
                  <th className="px-6 py-3 font-semibold">Original Filename</th>
                  <th className="px-6 py-3 font-semibold">Plates Read</th>
                  <th className="px-6 py-3 font-semibold">Confidence</th>
                  <th className="px-6 py-3 font-semibold">Defect Badges Raised</th>
                  <th className="px-6 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredJobs.map((job) => {
                  const isCompleted = job.status === JobStatus.COMPLETED;
                  const analysis = job.analysis;

                  // Collect raised defects
                  const defects: string[] = [];
                  let isClean = false;
                  if (isCompleted && analysis) {
                    if (analysis.isBlurry) defects.push("Blurry");
                    if (analysis.isLowLight) defects.push("Low Light");
                    if (analysis.isScreenshotOrPhotoOfPhoto) defects.push("Screenshot");
                    if (analysis.isEditedOrTampered) defects.push("Tampered");
                    if (analysis.exactDuplicateOfId) defects.push("Duplicate");
                    if (!analysis.isPlateFormatValid) defects.push("Plate Pattern");
                    
                    if (defects.length === 0) isClean = true;
                  }

                  return (
                    <tr key={job.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4 font-mono font-bold text-slate-500">{job.id}</td>
                      <td className="px-6 py-4">
                        <div className="font-semibold text-slate-700">{job.metadata.originalName}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Size: {(job.metadata.size / 1024).toFixed(0)} KB • {new Date(job.completedAt || job.queuedAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        {isCompleted && analysis?.licensePlateText ? (
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono bg-indigo-50 border border-indigo-200 text-indigo-700 px-2 py-0.5 rounded font-bold text-[11px] uppercase tracking-wide">
                              {analysis.licensePlateText}
                            </span>
                            {!analysis.isPlateFormatValid && (
                              <span className="text-[9px] font-bold text-amber-600 bg-amber-50 border border-amber-200 rounded px-1" title="Invalid RTO state standard sequence">
                                Format Alert
                              </span>
                            )}
                          </div>
                        ) : job.status === JobStatus.FAILED ? (
                          <span className="text-red-500 font-medium">Worker Crash</span>
                        ) : (
                          <span className="text-slate-400">N/A</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {isCompleted && analysis ? (
                          <div className="flex items-center gap-1">
                            <span className={`font-bold ${analysis.overallConfidenceScore > 0.85 ? "text-emerald-600" : "text-slate-600"}`}>
                              {(analysis.overallConfidenceScore * 100).toFixed(0)}%
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1">
                          {isClean && (
                            <span className="flex items-center gap-0.5 px-1.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded text-[10px] font-bold uppercase">
                              <CheckCircle2 className="h-2.5 w-2.5 shrink-0" />
                              Clean Pass
                            </span>
                          )}
                          {defects.map((def, idx) => (
                            <span
                              key={idx}
                              className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                def === "Tampered"
                                  ? "bg-red-50 text-red-700 border border-red-100"
                                  : "bg-amber-50 text-amber-700 border border-amber-100"
                              }`}
                            >
                              <ShieldAlert className="h-2.5 w-2.5 shrink-0" />
                              {def}
                            </span>
                          ))}
                          {job.status === JobStatus.FAILED && (
                            <span className="px-1.5 py-0.5 bg-red-50 text-red-700 border border-red-100 rounded text-[10px] font-bold uppercase">
                              Analysis Failed
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => onSelectJob(job.id)}
                            className="flex items-center gap-0.5 px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 text-slate-700 hover:text-indigo-700 rounded transition-colors font-bold text-[10px] cursor-pointer"
                          >
                            Details
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
