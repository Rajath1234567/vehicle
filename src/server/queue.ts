import fs from "fs";
import path from "path";
import { db } from "./db";
import { analyzeImageQuality } from "./analyzer";
import { JobStatus, Job } from "../types";

// Maximum retry count for transient errors (429, 5xx)
const MAX_JOB_RETRIES = 3;
// How long to wait before retrying a transient failure (base delay, exponential backoff applied)
const RETRY_BASE_DELAY_MS = 5000;

/**
 * Determines if an error is transient (retriable at queue level).
 * Checks for quota, rate limit, and server-side issues.
 */
function isTransientJobError(error: any): boolean {
  const message = error?.message || String(error) || "";
  
  // Check for Gemini API quota/rate limit errors
  if (
    message.includes("429") ||
    message.includes("quota") ||
    message.includes("rate limit") ||
    message.includes("RESOURCE_EXHAUSTED")
  ) {
    return true;
  }

  // Server-side errors (5xx)
  if (message.includes("500") || message.includes("502") || message.includes("503") || message.includes("504")) {
    return true;
  }

  // Network/timeout issues
  if (message.includes("ETIMEDOUT") || message.includes("ECONNRESET") || message.includes("socket")) {
    return true;
  }

  return false;
}

class BackgroundQueue {
  private activeCount = 0;
  private concurrencyLimit = 2; // Process 2 images in parallel to balance rate limits and hardware resources
  private queue: string[] = []; // Array of Job IDs
  // Track retry counts per job ID
  private retryCounts: Map<string, number> = new Map();
  // Track pending retry timers for cleanup
  private retryTimers: Map<string, NodeJS.Timeout> = new Map();

  constructor() {
    // Let this initialize lazily or start immediately
    setTimeout(() => this.resumeUnfinishedJobs(), 1000);
  }

  // Resume any jobs left in PENDING or PROCESSING (e.g. from a server crash or restart)
  private resumeUnfinishedJobs() {
    console.log("[Queue] Scanning for unfinished jobs from database...");
    const jobs = db.getJobs();
    
    // Find any jobs that were pending or processing
    const unfinished = jobs.filter(
      (j) => j.status === JobStatus.PENDING || j.status === JobStatus.PROCESSING
    );

    if (unfinished.length > 0) {
      console.log(`[Queue] Found ${unfinished.length} unfinished jobs. Resetting statuses to pending and re-queuing...`);
      for (const job of unfinished) {
        db.updateJob(job.id, { status: JobStatus.PENDING, startedAt: undefined, error: undefined });
        this.add(job.id);
      }
    }

    // Also retry FAILED jobs that were due to transient errors
    const failedJobs = jobs.filter(
      (j) => j.status === JobStatus.FAILED && j.error && isTransientJobError(j.error)
    );

    if (failedJobs.length > 0) {
      console.log(`[Queue] Found ${failedJobs.length} failed jobs with transient errors. Re-queuing with retry...`);
      for (const job of failedJobs) {
        this.retryCounts.set(job.id, 0);
        db.updateJob(job.id, { status: JobStatus.PENDING, startedAt: undefined, completedAt: undefined, error: undefined });
        this.add(job.id);
      }
    }
  }

  // Add a Job ID to the queue
  public add(jobId: string) {
    if (!this.queue.includes(jobId)) {
      this.queue.push(jobId);
      console.log(`[Queue] Added job ${jobId} to queue. Current queue length: ${this.queue.length}`);
      this.next();
    }
  }

  // Process next job if concurrency limits are not breached
  private async next() {
    if (this.activeCount >= this.concurrencyLimit) {
      return;
    }

    const jobId = this.queue.shift();
    if (!jobId) {
      return;
    }

    this.activeCount++;
    this.processJob(jobId)
      .catch((err) => {
        console.error(`[Queue] Critical failure in processJob for ${jobId}:`, err);
      })
      .finally(() => {
        this.activeCount--;
        this.next(); // trigger next
      });
  }

  // Individual job processing logic
  private async processJob(jobId: string) {
    console.log(`[Queue] Starting analysis for Job ${jobId}...`);
    const job = db.getJob(jobId);
    if (!job) {
      console.error(`[Queue] Job ${jobId} was queued but not found in the database.`);
      return;
    }

    db.updateJob(jobId, {
      status: JobStatus.PROCESSING,
      startedAt: new Date().toISOString(),
    });

    const uploadsDir = db.getUploadsDirectory();
    const imagePath = path.join(uploadsDir, job.metadata.filename);

    try {
      if (!fs.existsSync(imagePath)) {
        throw new Error(`Uploaded physical file not found at ${imagePath}`);
      }

      const buffer = fs.readFileSync(imagePath);

      // Check 1: Perfect Duplicate Check against database
      // Check if another COMPLETED job has the exact same SHA-256 hash.
      const existingDuplicate = db.findCompletedDuplicate(job.hash, jobId);

      if (existingDuplicate && existingDuplicate.analysis) {
        console.log(`[Queue] Exact duplicate detected of Job ${existingDuplicate.id}! Cloning quality analysis...`);
        
        // Clone analysis result and mark duplicate ID
        const duplicatedAnalysis = {
          ...existingDuplicate.analysis,
          exactDuplicateOfId: existingDuplicate.id,
        };

        db.updateJob(jobId, {
          status: JobStatus.COMPLETED,
          completedAt: new Date().toISOString(),
          analysis: duplicatedAnalysis,
        });
        
        // Clear retry tracking on success
        this.retryCounts.delete(jobId);
        return;
      }

      // Check 2-5: Deep Quality Inspection using Gemini Multimodal
      const analysisResult = await analyzeImageQuality(buffer, job.metadata.mimeType);

      // Save complete analysis to database
      db.updateJob(jobId, {
        status: JobStatus.COMPLETED,
        completedAt: new Date().toISOString(),
        analysis: analysisResult,
      });

      // Clear retry tracking on success
      this.retryCounts.delete(jobId);

      console.log(`[Queue] Job ${jobId} completed successfully.`);
    } catch (error: any) {
      const errorMessage = error?.message || String(error) || "Unknown quality analysis error";
      
      // Check if this is a transient error that can be retried
      if (isTransientJobError(error)) {
        const currentRetryCount = this.retryCounts.get(jobId) || 0;
        
        if (currentRetryCount < MAX_JOB_RETRIES) {
          const nextRetryCount = currentRetryCount + 1;
          this.retryCounts.set(jobId, nextRetryCount);
          
          // Exponential backoff: 5s, 10s, 20s
          const delay = RETRY_BASE_DELAY_MS * Math.pow(2, currentRetryCount);
          
          console.warn(`[Queue] Job ${jobId} failed with transient error (attempt ${nextRetryCount}/${MAX_JOB_RETRIES + 1}). Re-queuing in ${delay}ms...`);
          console.warn(`[Queue] Error: ${errorMessage}`);
          
          // Update job back to PENDING state for retry
          db.updateJob(jobId, {
            status: JobStatus.PENDING,
            startedAt: undefined,
            error: `[Retry ${nextRetryCount}/${MAX_JOB_RETRIES + 1}] ${errorMessage}`,
          });

          // Schedule retry with delay
          const timer = setTimeout(() => {
            this.retryTimers.delete(jobId);
            this.add(jobId);
          }, delay);
          
          this.retryTimers.set(jobId, timer);
          return; // Don't mark as permanently failed yet
        } else {
          console.error(`[Queue] Job ${jobId} failed after ${MAX_JOB_RETRIES + 1} retry attempts. Marking as permanently failed.`);
        }
      } else {
        // Non-transient error (e.g., file not found, invalid format, permanent API error)
        console.error(`[Queue] Job ${jobId} failed with non-transient error:`, error);
      }
      
      // Mark as permanently failed
      db.updateJob(jobId, {
        status: JobStatus.FAILED,
        completedAt: new Date().toISOString(),
        error: errorMessage,
      });
      
      // Clean up retry tracking
      this.retryCounts.delete(jobId);
    }
  }

  // Get current state of queue
  public getQueueState() {
    return {
      activeWorkers: this.activeCount,
      concurrencyLimit: this.concurrencyLimit,
      queuedJobsCount: this.queue.length,
      queuedJobIds: [...this.queue],
      retryCounts: Object.fromEntries(this.retryCounts),
    };
  }
}

export const queue = new BackgroundQueue();
