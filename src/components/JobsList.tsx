import React, { useState } from "react";
import { Job, JobStatus } from "../types.js";
import { Search, RotateCcw, Trash2, Eye, ShieldAlert, Sparkles, SlidersHorizontal, ImageOff, HelpCircle } from "lucide-react";

interface JobsListProps {
  jobs: Job[];
  onSelectJob: (jobId: string) => void;
  onRetryJob: (jobId: string) => void;
  onDeleteJob: (jobId: string) => void;
}

export default function JobsList({ jobs, onSelectJob, onRetryJob, onDeleteJob }: JobsListProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [defectFilter, setDefectFilter] = useState<string>("all");

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value);
  };

  const filteredJobs = jobs.filter((job) => {
    // 1. Search filter
    const matchesSearch =
      job.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      job.metadata.originalName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (job.analysis?.licensePlateText &&
        job.analysis.licensePlateText.toLowerCase().includes(searchTerm.toLowerCase()));

    // 2. Status filter
    const matchesStatus = statusFilter === "all" || job.status === statusFilter;

    // 3. Defect/Quality filters
    let matchesDefect = true;
    if (defectFilter !== "all" && job.status === JobStatus.COMPLETED && job.analysis) {
      const analysis = job.analysis;
      if (defectFilter === "blurry") matchesDefect = analysis.isBlurry;
      else if (defectFilter === "low_light") matchesDefect = analysis.isLowLight;
      else if (defectFilter === "screenshot") matchesDefect = analysis.isScreenshotOrPhotoOfPhoto;
      else if (defectFilter === "tampered") matchesDefect = analysis.isEditedOrTampered;
      else if (defectFilter === "duplicate") matchesDefect = !!analysis.exactDuplicateOfId;
      else if (defectFilter === "invalid_plate") matchesDefect = !analysis.isPlateFormatValid;
    } else if (defectFilter !== "all" && job.status !== JobStatus.COMPLETED) {
      matchesDefect = false; // defect checks only apply to completed jobs
    }

    return matchesSearch && matchesStatus && matchesDefect;
  });

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden" id="jobs-list-card">
      {/* Header & Filter Row */}
      <div className="p-5 border-b border-slate-100 bg-slate-50/50">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">Field Upload Log</h2>
            <p className="text-xs text-slate-500">Live feed and detailed inspection log of all field vehicle uploads</p>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative w-full md:w-60">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 pointer-events-none">
                <Search className="h-4 w-4" />
              </span>
              <input
                type="text"
                value={searchTerm}
                onChange={handleSearchChange}
                placeholder="Search Plate ID, File Name..."
                className="w-full pl-9 pr-4 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-700 bg-white placeholder-slate-400 focus:outline-none focus:border-indigo-500"
                id="jobs-search-bar"
              />
            </div>

            {/* Filter Dropdowns */}
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 bg-white focus:outline-none"
                id="status-filter"
              >
                <option value="all">All Statuses</option>
                <option value={JobStatus.PENDING}>Pending</option>
                <option value={JobStatus.PROCESSING}>Processing</option>
                <option value={JobStatus.COMPLETED}>Completed</option>
                <option value={JobStatus.FAILED}>Failed</option>
              </select>

              <select
                value={defectFilter}
                onChange={(e) => setDefectFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 bg-white focus:outline-none"
                id="quality-filter"
              >
                <option value="all">All Quality Checks</option>
                <option value="blurry">Blurry Only</option>
                <option value="low_light">Low Light Only</option>
                <option value="duplicate">Duplicates Only</option>
                <option value="screenshot">Screenshots Only</option>
                <option value="tampered">Tampered Only</option>
                <option value="invalid_plate">Invalid Plate Only</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Table Section */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse" id="jobs-table">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100 text-xs font-bold text-slate-400 uppercase tracking-wider">
              <th className="py-3.5 px-5">Image Preview</th>
              <th className="py-3.5 px-4">Processing ID</th>
              <th className="py-3.5 px-4">Uploaded File</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4">Detected Plate</th>
              <th className="py-3.5 px-4">Quality Flags</th>
              <th className="py-3.5 px-5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm text-slate-600">
            {filteredJobs.length > 0 ? (
              filteredJobs.map((job) => {
                const analysis = job.analysis;
                const hasFlags = analysis && (
                  analysis.isBlurry ||
                  analysis.isLowLight ||
                  analysis.isScreenshotOrPhotoOfPhoto ||
                  analysis.isEditedOrTampered ||
                  analysis.exactDuplicateOfId ||
                  !analysis.isPlateFormatValid
                );

                return (
                  <tr key={job.id} className="hover:bg-slate-50/50 transition-colors" id={`job-row-${job.id}`}>
                    {/* Thumbnail */}
                    <td className="py-3 px-5 shrink-0">
                      <div className="w-16 h-10 rounded-md bg-slate-900 border border-slate-200 overflow-hidden flex items-center justify-center relative">
                        {job.metadata.filename ? (
                          <img
                            src={`/uploads/${job.metadata.filename}`}
                            alt="Vehicle Preview"
                            className="max-h-full max-w-full object-contain"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <ImageOff className="h-4 w-4 text-slate-400" />
                        )}
                      </div>
                    </td>

                    {/* Job ID */}
                    <td className="py-3 px-4">
                      <span className="font-mono text-xs font-semibold text-indigo-600 bg-indigo-50/50 px-2 py-0.5 rounded-md">
                        {job.id}
                      </span>
                    </td>

                    {/* File Info */}
                    <td className="py-3 px-4">
                      <div className="flex flex-col">
                        <span className="text-xs font-semibold text-slate-800 max-w-44 truncate" title={job.metadata.originalName}>
                          {job.metadata.originalName}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {(job.metadata.size / 1024 / 1024).toFixed(2)} MB • {job.metadata.width && job.metadata.height ? `${job.metadata.width}x${job.metadata.height}` : "No size details"}
                        </span>
                      </div>
                    </td>

                    {/* Status Badge */}
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                          job.status === JobStatus.COMPLETED
                            ? "bg-emerald-50 text-emerald-700"
                            : job.status === JobStatus.FAILED
                            ? "bg-rose-50 text-rose-700"
                            : job.status === JobStatus.PROCESSING
                            ? "bg-blue-50 text-blue-700 animate-pulse"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {job.status.charAt(0).toUpperCase() + job.status.slice(1)}
                      </span>
                    </td>

                    {/* License Plate */}
                    <td className="py-3 px-4">
                      {job.status === JobStatus.COMPLETED && analysis ? (
                        analysis.licensePlateText ? (
                          <div className="flex flex-col">
                            <span className="font-mono text-xs font-bold text-slate-900 border border-slate-300 bg-amber-50 px-2 py-0.5 rounded tracking-wide shadow-sm max-w-fit">
                              {analysis.licensePlateText}
                            </span>
                            <span className={`text-[10px] mt-0.5 font-medium ${analysis.isPlateFormatValid ? "text-emerald-600" : "text-rose-500"}`}>
                              {analysis.isPlateFormatValid ? "Format Verified" : "Bad Format"}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs italic text-slate-400">Not detected</span>
                        )
                      ) : job.status === JobStatus.FAILED ? (
                        <span className="text-xs text-rose-400">Analysis failed</span>
                      ) : (
                        <span className="text-xs italic text-slate-400 animate-pulse">Waiting...</span>
                      )}
                    </td>

                    {/* Quality Indicators */}
                    <td className="py-3 px-4">
                      {job.status === JobStatus.COMPLETED && analysis ? (
                        hasFlags ? (
                          <div className="flex flex-wrap gap-1">
                            {analysis.isBlurry && (
                              <span className="text-[9px] font-bold uppercase bg-rose-50 text-rose-600 border border-rose-100 px-1.5 py-0.5 rounded-md" title={analysis.blurDetails}>
                                Blurry
                              </span>
                            )}
                            {analysis.isLowLight && (
                              <span className="text-[9px] font-bold uppercase bg-rose-100 text-rose-700 border border-rose-200 px-1.5 py-0.5 rounded-md" title={analysis.lowLightDetails}>
                                Low Light
                              </span>
                            )}
                            {analysis.exactDuplicateOfId && (
                              <span className="text-[9px] font-bold uppercase bg-blue-50 text-blue-600 border border-blue-100 px-1.5 py-0.5 rounded-md" title={`Exact duplicate of Job ID ${analysis.exactDuplicateOfId}`}>
                                Duplicate
                              </span>
                            )}
                            {analysis.isScreenshotOrPhotoOfPhoto && (
                              <span className="text-[9px] font-bold uppercase bg-amber-50 text-amber-600 border border-amber-100 px-1.5 py-0.5 rounded-md" title={analysis.screenshotDetails}>
                                Screen
                              </span>
                            )}
                            {analysis.isEditedOrTampered && (
                              <span className="text-[9px] font-bold uppercase bg-purple-50 text-purple-600 border border-purple-100 px-1.5 py-0.5 rounded-md" title={analysis.tamperedDetails}>
                                Tampered
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                            <Sparkles className="h-3 w-3 shrink-0" />
                            Pristine
                          </span>
                        )
                      ) : (
                        <span className="text-xs text-slate-400">-</span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => onSelectJob(job.id)}
                          className="p-1.5 rounded-lg border border-slate-100 hover:border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition-colors"
                          title="Inspect Details"
                          id={`inspect-job-btn-${job.id}`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => onRetryJob(job.id)}
                          disabled={job.status === JobStatus.PROCESSING}
                          className="p-1.5 rounded-lg border border-slate-100 hover:border-slate-200 bg-white hover:bg-slate-50 text-slate-600 disabled:opacity-50 transition-colors"
                          title="Re-run analysis"
                          id={`retry-job-btn-${job.id}`}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => onDeleteJob(job.id)}
                          className="p-1.5 rounded-lg border border-rose-50 hover:bg-rose-50 text-rose-500 transition-colors"
                          title="Delete log"
                          id={`delete-job-btn-${job.id}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={7} className="py-12 text-center">
                  <div className="flex flex-col items-center">
                    <span className="text-slate-300 mb-2">
                      <HelpCircle className="h-10 w-10 stroke-1" />
                    </span>
                    <span className="text-sm font-semibold text-slate-400">No vehicle uploads match search criteria</span>
                    <span className="text-xs text-slate-400 mt-1">Upload a field photo above to populate the feed</span>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
