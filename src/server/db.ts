import fs from "fs";
import path from "path";
import { Job, JobStatus } from "../types";

const DB_FILE = path.join(process.cwd(), "data", "database.json");
const UPLOADS_DIR = path.join(process.cwd(), "data", "uploads");

// Ensure directories exist
if (!fs.existsSync(path.dirname(DB_FILE))) {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

class FileDatabase {
  private jobs: Map<string, Job> = new Map();
  private hashIndex: Map<string, string[]> = new Map(); // hash -> jobIds[]

  constructor() {
    this.load();
  }

  private load() {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, "utf-8");
        const parsed = JSON.parse(raw) as Job[];
        for (const job of parsed) {
          this.jobs.set(job.id, job);
          this.indexHash(job.id, job.hash);
        }
        console.log(`[Database] Loaded ${this.jobs.size} jobs from disk.`);
      } else {
        console.log("[Database] Initializing empty database.");
        this.save();
      }
    } catch (error) {
      console.error("[Database] Failed to load database file:", error);
    }
  }

  private save() {
    try {
      const data = Array.from(this.jobs.values());
      const tempFile = `${DB_FILE}.tmp`;
      fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), "utf-8");
      fs.renameSync(tempFile, DB_FILE); // Atomic write
    } catch (error) {
      console.error("[Database] Failed to persist database to disk:", error);
    }
  }

  private indexHash(jobId: string, hash: string) {
    if (!hash) return;
    const existing = this.hashIndex.get(hash) || [];
    if (!existing.includes(jobId)) {
      existing.push(jobId);
      this.hashIndex.set(hash, existing);
    }
  }

  private deindexHash(jobId: string, hash: string) {
    if (!hash) return;
    const existing = this.hashIndex.get(hash);
    if (existing) {
      const updated = existing.filter((id) => id !== jobId);
      if (updated.length > 0) {
        this.hashIndex.set(hash, updated);
      } else {
        this.hashIndex.delete(hash);
      }
    }
  }

  public getJob(id: string): Job | undefined {
    return this.jobs.get(id);
  }

  public getJobs(): Job[] {
    // Sort descending by queuedAt
    return Array.from(this.jobs.values()).sort(
      (a, b) => new Date(b.queuedAt).getTime() - new Date(a.queuedAt).getTime()
    );
  }

  public findJobsByHash(hash: string): Job[] {
    const ids = this.hashIndex.get(hash) || [];
    return ids
      .map((id) => this.jobs.get(id))
      .filter((job): job is Job => job !== undefined);
  }

  public findCompletedDuplicate(hash: string, excludeJobId: string): Job | null {
    const matchJobs = this.findJobsByHash(hash);
    for (const job of matchJobs) {
      if (job.id !== excludeJobId && job.status === JobStatus.COMPLETED && job.analysis) {
        return job;
      }
    }
    return null;
  }

  public createJob(job: Job): void {
    this.jobs.set(job.id, job);
    this.indexHash(job.id, job.hash);
    this.save();
  }

  public updateJob(id: string, updates: Partial<Job>): Job {
    const job = this.jobs.get(id);
    if (!job) {
      throw new Error(`Job with ID ${id} not found.`);
    }

    const updatedJob: Job = {
      ...job,
      ...updates,
      metadata: {
        ...job.metadata,
        ...(updates.metadata || {}),
      },
    };

    // If hash was updated (highly unlikely, but for completeness)
    if (updates.hash && updates.hash !== job.hash) {
      this.deindexHash(id, job.hash);
      this.indexHash(id, updates.hash);
    }

    this.jobs.set(id, updatedJob);
    this.save();
    return updatedJob;
  }

  public deleteJob(id: string): boolean {
    const job = this.jobs.get(id);
    if (!job) return false;

    // Delete associated image file if it exists
    const imagePath = path.join(UPLOADS_DIR, job.metadata.filename);
    try {
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }
    } catch (error) {
      console.error(`[Database] Failed to delete image file ${imagePath}:`, error);
    }

    this.deindexHash(id, job.hash);
    const deleted = this.jobs.delete(id);
    this.save();
    return deleted;
  }

  public getUploadsDirectory(): string {
    return UPLOADS_DIR;
  }
}

export const db = new FileDatabase();
export { UPLOADS_DIR };
