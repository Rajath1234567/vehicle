export enum JobStatus {
  PENDING = "pending",
  PROCESSING = "processing",
  COMPLETED = "completed",
  FAILED = "failed",
}

export interface ImageMetadata {
  filename: string;
  originalName: string;
  size: number;
  mimeType: string;
  width?: number;
  height?: number;
}

export interface QualityAnalysis {
  // exact file hash duplicate check
  exactDuplicateOfId: string | null;
  
  // blur evaluation
  blurScore: number; // 0 (crisp) to 1 (extremely blurry)
  isBlurry: boolean;
  blurDetails: string;

  // light evaluation
  brightnessScore: number; // 0 (black) to 1 (pure white)
  isLowLight: boolean;
  lowLightDetails: string;

  // device heuristics
  isScreenshotOrPhotoOfPhoto: boolean;
  screenshotDetails: string;

  // tampering heuristics
  isEditedOrTampered: boolean;
  tamperedDetails: string;

  // OCR and Validation
  licensePlateText: string | null;
  isPlateFormatValid: boolean;
  plateValidationDetails: string;

  // confidence score
  overallConfidenceScore: number; // 0 to 1
}

export interface Job {
  id: string;
  status: JobStatus;
  metadata: ImageMetadata;
  hash: string;
  queuedAt: string;
  startedAt?: string;
  completedAt?: string;
  analysis?: QualityAnalysis;
  error?: string;
}

export interface AnalyticsSummary {
  totalCount: number;
  statusCounts: Record<JobStatus, number>;
  averageConfidence: number;
  failedQualityChecks: {
    blurryCount: number;
    lowLightCount: number;
    duplicateCount: number;
    screenshotCount: number;
    tamperedCount: number;
    invalidPlateCount: number;
  };
  recentActivities: {
    timestamp: string;
    message: string;
    type: "info" | "success" | "warning" | "error";
  }[];
}
