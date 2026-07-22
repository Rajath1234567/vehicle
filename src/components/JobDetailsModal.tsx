import React, { useState } from "react";
import { Job, JobStatus } from "../types.js";
import { X, CheckCircle, AlertTriangle, AlertOctagon, FileText, Info, ShieldAlert, ShieldCheck } from "lucide-react";

interface JobDetailsModalProps {
  jobId: string | null;
  onClose: () => void;
  jobs: Job[];
}

export default function JobDetailsModal({ jobId, onClose, jobs }: JobDetailsModalProps) {
  const [showRawJson, setShowRawJson] = useState(false);
  
  if (!jobId) return null;

  const job = jobs.find((j) => j.id === jobId);
  if (!job) return null;

  const analysis = job.analysis;

  // Confidence rating helpers
  const getConfidenceColor = (score: number) => {
    if (score >= 0.8) return "text-emerald-600 bg-emerald-50 border-emerald-100";
    if (score >= 0.5) return "text-amber-600 bg-amber-50 border-amber-100";
    return "text-rose-600 bg-rose-50 border-rose-100";
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto" id="job-details-modal">
      <div className="bg-white rounded-3xl border border-slate-100 shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col my-8">
        
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">Job Inspection View</h2>
              <span className="font-mono text-[10px] font-bold text-slate-500 bg-slate-200/60 px-2 py-0.5 rounded">
                {job.id}
              </span>
            </div>
            <p className="text-xs text-slate-500">Deep audit and multi-criteria quality validation logs</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-200/60 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
            id="close-modal-btn"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content Panel - Single column layout */}
        <div className="p-6 md:p-8 overflow-y-auto max-h-[75vh] space-y-6">
          
          {/* Section: Field Photo */}
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Field Photo</h3>
          
          {/* Main Image */}
          <div className="aspect-video w-full rounded-2xl bg-slate-950 border border-slate-100 flex items-center justify-center relative overflow-hidden group shadow-inner">
            {job.metadata.filename ? (
              <img
                src={`/uploads/${job.metadata.filename}`}
                alt="Vehicle Field Upload"
                className="max-h-full max-w-full object-contain"
                referrerPolicy="no-referrer"
              />
            ) : (
              <span className="text-sm text-slate-500">No physical file found</span>
            )}
          </div>

          {/* Section: Physical Heuristics & Hash Logs */}
          <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100">
            <h4 className="text-xs font-bold text-slate-800 mb-3 flex items-center gap-1.5">
              <Info className="h-4 w-4 text-slate-400" />
              Physical Heuristics & Hash Logs
            </h4>
            <div className="space-y-2 text-xs text-slate-600 font-mono">
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-400 font-sans font-medium">Original File:</span>
                <span className="text-slate-800 font-semibold truncate max-w-56" title={job.metadata.originalName}>
                  {job.metadata.originalName}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-400 font-sans font-medium">MIME Format:</span>
                <span className="text-slate-800 font-semibold">{job.metadata.mimeType}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-400 font-sans font-medium">File Size:</span>
                <span className="text-slate-800 font-semibold">{(job.metadata.size / 1024 / 1024).toFixed(3)} MB</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-400 font-sans font-medium">Dimensions (Binary Header):</span>
                <span className="text-slate-800 font-semibold">
                  {job.metadata.width && job.metadata.height ? `${job.metadata.width} x ${job.metadata.height} px` : "Header Unreadable"}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-400 font-sans font-medium">SHA-256 Checksum:</span>
                <span className="text-slate-700 bg-white border border-slate-200 px-1.5 py-0.5 rounded text-[10px] tracking-tight max-w-44 truncate" title={job.hash}>
                  {job.hash}
                </span>
              </div>
            </div>
          </div>

          {/* Separator */}
          <hr className="border-slate-100" />

          {/* Section: Overall Quality & Trust Score */}
          {job.status === JobStatus.COMPLETED && analysis ? (
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Overall Quality</h3>
                <div className={`inline-flex items-center gap-1 px-3 py-1 rounded-full border text-xs font-bold ${
                  analysis.overallConfidenceScore >= 0.70 
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700" 
                    : "bg-rose-50 border-rose-200 text-rose-700"
                }`}>
                  {analysis.overallConfidenceScore >= 0.70 ? <ShieldCheck className="h-4 w-4 shrink-0" /> : <ShieldAlert className="h-4 w-4 shrink-0" />}
                  {analysis.overallConfidenceScore >= 0.70 ? "PASSED QUALITY AUDIT" : "FLAGGED FOR MANUAL REVIEW"}
                </div>
              </div>

              <div className="text-right">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block mb-1">Trust Score</span>
                <span className={`inline-block border font-mono text-xl font-extrabold px-3 py-1 rounded-2xl ${getConfidenceColor(analysis.overallConfidenceScore)}`}>
                  {Math.round(analysis.overallConfidenceScore * 100)}%
                </span>
              </div>
            </div>
          ) : (
            <div>
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Job Status</h3>
              <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                job.status === JobStatus.FAILED ? "bg-rose-50 text-rose-700 border border-rose-200" : "bg-blue-50 text-blue-700 border border-blue-200 animate-pulse"
              }`}>
                {job.status}
              </span>
            </div>
          )}

          {/* Indian Style license plate render */}
          {job.status === JobStatus.COMPLETED && analysis && (
            <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5 flex flex-col items-center justify-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-3">License Plate Reading (OCR)</span>
              {analysis.licensePlateText ? (
                <div className="flex flex-col items-center">
                  {/* Embossed metal Indian license plate style */}
                  <div className="border-[3px] border-slate-800 bg-amber-400 px-8 py-3.5 rounded-xl shadow-md flex items-center gap-4 relative select-all select-none">
                    <div className="absolute left-1.5 top-1/2 -translate-y-1/2 flex flex-col items-center text-[8px] leading-tight font-sans text-slate-700 font-black border-r border-slate-700 pr-1.5 uppercase">
                      <span>IND</span>
                      <span className="text-[6px] tracking-wider">🔵</span>
                    </div>
                    <span className="font-mono text-2xl font-black text-slate-900 tracking-wider pl-4">
                      {analysis.licensePlateText.toUpperCase()}
                    </span>
                  </div>
                  <span className={`text-xs mt-3 font-semibold ${analysis.isPlateFormatValid ? "text-emerald-600" : "text-rose-500"}`}>
                    {analysis.isPlateFormatValid ? "Standard format verification passed" : "Malformed vehicle format flags raised"}
                  </span>
                  <p className="text-xs text-slate-500 mt-1 text-center font-sans max-w-sm">
                    {analysis.plateValidationDetails}
                  </p>
                </div>
              ) : (
                <div className="text-center py-4">
                  <span className="text-xs italic text-slate-400">OCR failed to identify any license plate letters or digits.</span>
                </div>
              )}
            </div>
          )}

          {/* Multi-Criteria Audit Logs */}
          {job.status === JobStatus.COMPLETED && analysis && (
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Multi-Criteria Audit Logs</h3>

              {/* 1. Blur Check */}
              <div className={`p-4 rounded-xl border flex gap-3 ${analysis.isBlurry ? "bg-rose-50/50 border-rose-100 text-rose-900" : "bg-emerald-50/20 border-emerald-100 text-emerald-950"}`}>
                <div className="shrink-0 mt-0.5">
                  {analysis.isBlurry ? <AlertTriangle className="h-4 w-4 text-rose-500" /> : <CheckCircle className="h-4 w-4 text-emerald-500" />}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold">Sharpness & Blur:</span>
                    <span className="text-[10px] font-mono font-bold">Score: {Math.round((1 - analysis.blurScore) * 100)}% Sharp</span>
                  </div>
                  <p className="text-xs mt-1 text-slate-600">{analysis.blurDetails}</p>
                </div>
              </div>

              {/* 2. Light Check */}
              <div className={`p-4 rounded-xl border flex gap-3 ${analysis.isLowLight ? "bg-rose-50/50 border-rose-100 text-rose-900" : "bg-emerald-50/20 border-emerald-100 text-emerald-950"}`}>
                <div className="shrink-0 mt-0.5">
                  {analysis.isLowLight ? <AlertTriangle className="h-4 w-4 text-rose-500" /> : <CheckCircle className="h-4 w-4 text-emerald-500" />}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold">Brightness & Exposure:</span>
                    <span className="text-[10px] font-mono font-bold">Score: {Math.round(analysis.brightnessScore * 100)}% Light</span>
                  </div>
                  <p className="text-xs mt-1 text-slate-600">{analysis.lowLightDetails}</p>
                </div>
              </div>

              {/* 3. Screen Heuristic (Screenshot/PhotoOfPhoto) */}
              <div className={`p-4 rounded-xl border flex gap-3 ${analysis.isScreenshotOrPhotoOfPhoto ? "bg-rose-50/50 border-rose-100 text-rose-900" : "bg-emerald-50/20 border-emerald-100 text-emerald-950"}`}>
                <div className="shrink-0 mt-0.5">
                  {analysis.isScreenshotOrPhotoOfPhoto ? <AlertTriangle className="h-4 w-4 text-rose-500" /> : <CheckCircle className="h-4 w-4 text-emerald-500" />}
                </div>
                <div>
                  <span className="text-xs font-bold block">Screenshot / Photo-of-Photo Check:</span>
                  <p className="text-xs mt-1 text-slate-600">{analysis.screenshotDetails}</p>
                </div>
              </div>

              {/* 4. Tampering & Photo Edits */}
              <div className={`p-4 rounded-xl border flex gap-3 ${analysis.isEditedOrTampered ? "bg-rose-50/50 border-rose-100 text-rose-900" : "bg-emerald-50/20 border-emerald-100 text-emerald-950"}`}>
                <div className="shrink-0 mt-0.5">
                  {analysis.isEditedOrTampered ? <AlertTriangle className="h-4 w-4 text-rose-500" /> : <CheckCircle className="h-4 w-4 text-emerald-500" />}
                </div>
                <div>
                  <span className="text-xs font-bold block">Authenticity & Tamper Check:</span>
                  <p className="text-xs mt-1 text-slate-600">{analysis.tamperedDetails}</p>
                </div>
              </div>

              {/* 5. Exact Hash Duplication */}
              <div className={`p-4 rounded-xl border flex gap-3 ${analysis.exactDuplicateOfId ? "bg-rose-50/50 border-rose-100 text-rose-900" : "bg-emerald-50/20 border-emerald-100 text-emerald-950"}`}>
                <div className="shrink-0 mt-0.5">
                  {analysis.exactDuplicateOfId ? <AlertTriangle className="h-4 w-4 text-rose-500" /> : <CheckCircle className="h-4 w-4 text-emerald-500" />}
                </div>
                <div>
                  <span className="text-xs font-bold block">Perfect Duplicate Integrity:</span>
                  <p className="text-xs mt-1 text-slate-600">
                    {analysis.exactDuplicateOfId 
                      ? `A mathematically identical file was previously analyzed under Job ID ${analysis.exactDuplicateOfId}. Deep duplicate analysis completed successfully.` 
                      : "No mathematically identical duplicate uploads detected in the system records."}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* If failed state */}
          {job.status === JobStatus.FAILED && (
            <div className="bg-rose-50 border border-rose-100 rounded-2xl p-5 flex flex-col gap-3">
              <div className="flex items-center gap-2 text-rose-700">
                <AlertOctagon className="h-5 w-5" />
                <span className="text-sm font-bold">Analysis Engine Failed</span>
              </div>
              <p className="text-xs text-rose-600 bg-white p-3 rounded-xl border border-rose-100 font-mono leading-relaxed max-h-48 overflow-y-auto">
                {job.error || "No specific error logs reported by worker process."}
              </p>
              <span className="text-[10px] text-slate-400 font-medium">
                {"Recommendation: Double check if your GEMINI_API_KEY is configured in Settings > Secrets and retry the job."}
              </span>
            </div>
          )}

          {/* Render Raw JSON Button */}
          {job.status === JobStatus.COMPLETED && (
            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setShowRawJson(!showRawJson)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 bg-white hover:bg-slate-50 transition-colors cursor-pointer"
                id="toggle-raw-json-btn"
              >
                <FileText className="h-3.5 w-3.5" />
                {showRawJson ? "Hide Model Response" : "View Raw Response"}
              </button>
            </div>
          )}

          {/* JSON collapse display */}
          {showRawJson && analysis && (
            <div>
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Raw JSON Payload</h4>
              <pre className="text-[11px] text-slate-700 bg-slate-900 border border-slate-800 p-4 rounded-2xl font-mono overflow-auto max-h-56 leading-relaxed select-all">
                {JSON.stringify(analysis, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

