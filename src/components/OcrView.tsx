import React, { useState } from "react";
import { Job, JobStatus } from "../types";
import { Search, MapPin, Eye, FileSpreadsheet, CheckCircle2, ShieldAlert } from "lucide-react";

interface OcrViewProps {
  jobs: Job[];
  onSelectJob: (jobId: string) => void;
}

export default function OcrView({ jobs, onSelectJob }: OcrViewProps) {
  const [searchTerm, setSearchTerm] = useState("");

  // Filter completed jobs that have valid licensePlateText
  const plateRecords = jobs
    .filter((j) => j.status === JobStatus.COMPLETED && j.analysis && j.analysis.licensePlateText)
    .map((j) => ({
      jobId: j.id,
      originalName: j.metadata.originalName,
      plateText: j.analysis!.licensePlateText!,
      isValid: j.analysis!.isPlateFormatValid,
      details: j.analysis!.plateValidationDetails,
      confidence: j.analysis!.overallConfidenceScore,
      completedAt: j.completedAt || j.queuedAt,
    }));

  const filteredPlates = plateRecords.filter((record) =>
    record.plateText.toLowerCase().includes(searchTerm.toLowerCase()) ||
    record.jobId.toLowerCase().includes(searchTerm.toLowerCase()) ||
    record.originalName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Helper to extract the state code (e.g. MH, DL, KA) from the license plate text
  const getStateFromPlate = (text: string) => {
    const match = text.trim().match(/^[A-Za-z]{2}/);
    return match ? match[0].toUpperCase() : "Unknown";
  };

  const getRtoDetails = (stateCode: string) => {
    const rtoMap: Record<string, string> = {
      MH: "Maharashtra (e.g., Mumbai, Pune)",
      DL: "Delhi NCT Region",
      KA: "Karnataka (e.g., Bengaluru)",
      HR: "Haryana (e.g., Gurugram)",
      UP: "Uttar Pradesh (e.g., Noida)",
      TS: "Telangana (e.g., Hyderabad)",
      TN: "Tamil Nadu (e.g., Chennai)",
      GJ: "Gujarat (e.g., Ahmedabad)",
      AP: "Andhra Pradesh",
      KL: "Kerala (e.g., Kochi)",
      WB: "West Bengal (e.g., Kolkata)",
      BR: "Bihar State",
      MP: "Madhya Pradesh",
      RJ: "Rajasthan State",
      PN: "Punjab State",
    };
    return rtoMap[stateCode] || "Standard RTO Territory Code";
  };

  return (
    <div className="space-y-6" id="ocr-view-container">
      {/* Search Header Banner */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-slate-800 text-sm">License Plate OCR Dictionary</h3>
          <p className="text-xs text-slate-400">Database index of audited license plates, state codes, and RTO standard layouts</p>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative w-full md:w-80">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 pointer-events-none">
              <Search className="h-4 w-4" />
            </span>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search Plate ID, State Code..."
              className="w-full pl-9 pr-4 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-700 bg-white focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>
      </div>

      {/* Plate Cards Grid */}
      {filteredPlates.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-xl border border-slate-200 max-w-md mx-auto">
          <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center mx-auto text-slate-400 mb-3 border border-slate-200/50">
            <Search className="h-5 w-5" />
          </div>
          <h4 className="text-sm font-bold text-slate-800">No License Plates found</h4>
          <p className="text-xs text-slate-400 mt-1">
            There are currently no audited vehicle images matching the plate search criteria. Use the main tab to upload vehicle photos containing readable plates.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {filteredPlates.map((record) => {
            const stateCode = getStateFromPlate(record.plateText);
            const rtoName = getRtoDetails(stateCode);

            return (
              <div key={record.jobId} className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 hover:shadow-md transition-all flex flex-col justify-between">
                <div>
                  {/* Visual plate design */}
                  <div className="bg-amber-50 border-2 border-amber-400/70 p-3 rounded-lg text-center font-mono relative shadow-inner overflow-hidden mb-4">
                    {/* Blue strip like European/Indian new high-security plates */}
                    <div className="absolute left-0 top-0 bottom-0 w-2.5 bg-blue-600 flex flex-col justify-between py-1 text-[5px] text-white font-sans font-black">
                      <span>IND</span>
                    </div>
                    <span className="text-lg font-black tracking-widest text-slate-900 block pl-2 uppercase">
                      {record.plateText}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between border-b border-slate-100 pb-1.5">
                      <span className="text-slate-400 font-medium">State / RTO Agency</span>
                      <span className="font-semibold text-slate-700 flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                        {stateCode} - {rtoName.split(" ")[0]}
                      </span>
                    </div>

                    <div className="flex justify-between border-b border-slate-100 pb-1.5">
                      <span className="text-slate-400 font-medium">RTO Format Check</span>
                      <span className={`font-semibold flex items-center gap-1 ${record.isValid ? "text-emerald-600" : "text-amber-600"}`}>
                        {record.isValid ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Standard Format
                          </>
                        ) : (
                          <>
                            <ShieldAlert className="h-3.5 w-3.5" />
                            Alert Layout
                          </>
                        )}
                      </span>
                    </div>

                    <div className="flex justify-between border-b border-slate-100 pb-1.5">
                      <span className="text-slate-400 font-medium">OCR Confidence</span>
                      <span className="font-semibold text-slate-700">{(record.confidence * 100).toFixed(0)}%</span>
                    </div>

                    <p className="text-[10px] text-slate-400 italic leading-relaxed mt-1">
                      "{record.details || "Format matches standard RTO layout guidelines."}"
                    </p>
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div className="text-[10px] text-slate-400 font-medium">
                    ID: {record.jobId}
                  </div>
                  <button
                    onClick={() => onSelectJob(record.jobId)}
                    className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Eye className="h-3 w-3" />
                    Inspect Photo
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
