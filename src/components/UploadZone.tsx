import React, { useState, useRef } from "react";
import { Upload, FileImage, AlertCircle, CheckCircle, RefreshCw } from "lucide-react";
import { JobStatus } from "../types.js";

interface UploadZoneProps {
  onUploadSuccess: (jobId: string) => void;
}

export default function UploadZone({ onUploadSuccess }: UploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFiles = e.dataTransfer.files;
    if (droppedFiles.length > 0) {
      processFile(droppedFiles[0]);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (selectedFiles && selectedFiles.length > 0) {
      processFile(selectedFiles[0]);
    }
  };

  const processFile = (selectedFile: File) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(selectedFile.type)) {
      setErrorMessage("Only JPEG, PNG, and WebP formats are supported.");
      setStatus("error");
      return;
    }

    if (selectedFile.size > 15 * 1024 * 1024) {
      setErrorMessage("File exceeds 15MB size limit.");
      setStatus("error");
      return;
    }

    setFile(selectedFile);
    setPreviewUrl(URL.createObjectURL(selectedFile));
    setStatus("idle");
    setErrorMessage(null);
  };

  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  };

  const clearSelection = () => {
    setFile(null);
    setPreviewUrl(null);
    setStatus("idle");
    setProgress(0);
    setErrorMessage(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const uploadFile = async () => {
    if (!file) return;

    setStatus("uploading");
    setProgress(15);

    const formData = new FormData();
    formData.append("image", file);

    try {
      setProgress(40);
      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      setProgress(80);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to upload image.");
      }

      setProgress(100);
      setStatus("success");
      onUploadSuccess(data.jobId);
      
      // Auto-reset upload screen after short delay
      setTimeout(() => {
        clearSelection();
      }, 2000);
    } catch (err: any) {
      console.error("[UploadZone] Upload failed:", err);
      setErrorMessage(err?.message || "Connection failure uploading file.");
      setStatus("error");
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6 mb-8" id="upload-zone-card">
      <div className="flex flex-col md:flex-row gap-6">
        {/* Upload Drop Zone / Input */}
        <div className="flex-1">
          <h2 className="text-lg font-semibold text-slate-900 mb-2">Upload Field Photo</h2>
          <p className="text-sm text-slate-500 mb-4">
            Upload vehicle images from the field. Photos will immediately enter the background analysis queue. Max size: 15MB.
          </p>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            accept=".jpg,.jpeg,.png,.webp"
            className="hidden"
            id="image-file-input"
          />

          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={status === "idle" ? triggerFileSelect : undefined}
            className={`h-56 rounded-xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all ${
              isDragging
                ? "border-emerald-500 bg-emerald-50/40"
                : "border-slate-200 hover:border-slate-300 hover:bg-slate-50/50"
            } ${status !== "idle" && status !== "error" ? "pointer-events-none opacity-60" : ""}`}
            id="drag-drop-area"
          >
            {status === "uploading" ? (
              <div className="flex flex-col items-center">
                <div className="w-12 h-12 rounded-full bg-indigo-50 flex items-center justify-center animate-spin mb-3">
                  <RefreshCw className="h-6 w-6 text-indigo-600" />
                </div>
                <p className="text-sm font-medium text-slate-700">Uploading vehicle image...</p>
                <div className="w-48 bg-slate-100 rounded-full h-1.5 mt-3 overflow-hidden">
                  <div
                    className="bg-indigo-600 h-1.5 rounded-full transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  ></div>
                </div>
              </div>
            ) : status === "success" ? (
              <div className="flex flex-col items-center text-emerald-600">
                <CheckCircle className="h-12 w-12 mb-3 animate-bounce" />
                <p className="text-sm font-semibold">Upload Complete!</p>
                <p className="text-xs text-slate-500 mt-1">Entering async quality checking queue...</p>
              </div>
            ) : (
              <div className="flex flex-col items-center text-center p-4">
                <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 mb-3 group-hover:scale-110 transition-transform">
                  <Upload className="h-6 w-6" />
                </div>
                <p className="text-sm font-semibold text-slate-700">
                  Drag and drop image here, or <span className="text-indigo-600 underline">browse</span>
                </p>
                <p className="text-xs text-slate-400 mt-1">Supports JPEG, PNG, or WebP</p>
              </div>
            )}
          </div>
        </div>

        {/* Selected Image Preview & Operations */}
        {previewUrl && (
          <div className="w-full md:w-80 flex flex-col border border-slate-100 rounded-xl p-4 bg-slate-50/50" id="preview-panel">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Image Preview</span>
            <div className="relative aspect-video w-full rounded-lg overflow-hidden bg-slate-900 border border-slate-100 flex items-center justify-center mb-3">
              <img
                src={previewUrl}
                alt="Selected preview"
                className="max-h-full max-w-full object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            
            <div className="flex-1 flex flex-col justify-between">
              <div className="text-xs text-slate-600 mb-4 break-all">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="font-medium text-slate-400">Name:</span>
                  <span>{file?.name}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="font-medium text-slate-400">Size:</span>
                  <span>{file ? (file.size / 1024 / 1024).toFixed(2) + " MB" : "-"}</span>
                </div>
              </div>

              {status === "idle" && (
                <div className="flex gap-2">
                  <button
                    onClick={clearSelection}
                    className="flex-1 py-2 px-4 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 transition-colors"
                    id="cancel-upload-btn"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={uploadFile}
                    className="flex-1 py-2 px-4 rounded-lg text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm shadow-indigo-100 transition-all"
                    id="submit-upload-btn"
                  >
                    Analyze Photo
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Error Alert Bar */}
      {status === "error" && errorMessage && (
        <div className="mt-4 p-3 bg-rose-50 border border-rose-100 rounded-xl flex items-center gap-3 text-rose-700 text-sm" id="upload-error-alert">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span className="font-medium">{errorMessage}</span>
          <button
            onClick={clearSelection}
            className="ml-auto text-xs font-bold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}
