import "dotenv/config";
import express from "express";
import path from "path";
import fs from "fs";
import multer from "multer";
import { createServer as createViteServer } from "vite";
import { db, UPLOADS_DIR } from "./src/server/db";
import { queue } from "./src/server/queue";
import { computeSHA256, getImageDimensions } from "./src/server/analyzer";
import { JobStatus, Job, AnalyticsSummary } from "./src/types";

// Custom light ID generator
const generateId = () => "job_" + Date.now().toString(36) + Math.random().toString(36).substring(2, 6);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Multer in-memory storage configuration
  const storage = multer.memoryStorage();
  const upload = multer({
    storage: storage,
    limits: {
      fileSize: 15 * 1024 * 1024, // 15MB limit
    },
    fileFilter: (req, file, cb) => {
      const allowed = ["image/jpeg", "image/png", "image/jpg", "image/webp"];
      if (allowed.includes(file.mimetype)) {
        cb(null, true);
      } else {
        cb(new Error("Invalid file format. Only JPEG, PNG, and WebP images are allowed."));
      }
    },
  });

  // Server static uploads directory
  app.use("/uploads", express.static(UPLOADS_DIR));

  // --- API Endpoints ---

  // 1. Upload API
  app.post("/api/upload", upload.single("image"), (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No image file provided in 'image' field." });
      }

      const fileBuffer = req.file.buffer;
      const originalName = req.file.originalname;
      const mimeType = req.file.mimetype;
      const size = req.file.size;

      // Compute SHA-256 hash immediately
      const fileHash = computeSHA256(fileBuffer);

      // Attempt to extract dimensions locally
      const dims = getImageDimensions(fileBuffer);

      // Generate unique ID
      const jobId = generateId();
      const fileExt = path.extname(originalName) || ".jpg";
      const filename = `${jobId}${fileExt}`;

      // Save physical file to uploads folder
      const targetPath = path.join(UPLOADS_DIR, filename);
      fs.writeFileSync(targetPath, fileBuffer);

      // Construct metadata
      const job: Job = {
        id: jobId,
        status: JobStatus.PENDING,
        hash: fileHash,
        queuedAt: new Date().toISOString(),
        metadata: {
          filename,
          originalName,
          size,
          mimeType,
          width: dims?.width,
          height: dims?.height,
        },
      };

      // Store metadata in DB
      db.createJob(job);

      // Queue the background quality analysis
      queue.add(jobId);

      // Return immediately
      return res.status(202).json({
        message: "Image uploaded and queued for processing.",
        jobId: jobId,
        status: JobStatus.PENDING,
      });
    } catch (error: any) {
      console.error("[API] Upload failed:", error);
      return res.status(500).json({ error: error?.message || "Internal server error during upload." });
    }
  });

  // 2. Fetch Job Status
  app.get("/api/status/:id", (req, res) => {
    const id = req.params.id;
    const job = db.getJob(id);
    if (!job) {
      return res.status(404).json({ error: "Job not found." });
    }
    return res.json({
      id: job.id,
      status: job.status,
      queuedAt: job.queuedAt,
      startedAt: job.startedAt,
      completedAt: job.completedAt,
    });
  });

  // 3. Fetch Complete Job Analysis Results
  app.get("/api/results/:id", (req, res) => {
    const id = req.params.id;
    const job = db.getJob(id);
    if (!job) {
      return res.status(404).json({ error: "Job not found." });
    }
    return res.json(job);
  });

  // 4. List all recent jobs
  app.get("/api/jobs", (req, res) => {
    const jobs = db.getJobs();
    return res.json(jobs);
  });

  // 5. Retry quality analysis
  app.post("/api/jobs/:id/retry", (req, res) => {
    const id = req.params.id;
    const job = db.getJob(id);
    if (!job) {
      return res.status(404).json({ error: "Job not found." });
    }

    const updated = db.updateJob(id, {
      status: JobStatus.PENDING,
      startedAt: undefined,
      completedAt: undefined,
      analysis: undefined,
      error: undefined,
    });

    queue.add(id);

    return res.json({
      message: "Job analysis re-queued.",
      jobId: id,
      status: updated.status,
    });
  });

  // 6. Delete a job
  app.delete("/api/jobs/:id", (req, res) => {
    const id = req.params.id;
    const success = db.deleteJob(id);
    if (!success) {
      return res.status(404).json({ error: "Job not found or already deleted." });
    }
    return res.json({ success: true, message: "Job and file deleted successfully." });
  });

  // 7. Fetch Analytics Summary
  app.get("/api/analytics", (req, res) => {
    const jobs = db.getJobs();
    
    const totalCount = jobs.length;
    const statusCounts = {
      [JobStatus.PENDING]: 0,
      [JobStatus.PROCESSING]: 0,
      [JobStatus.COMPLETED]: 0,
      [JobStatus.FAILED]: 0,
    };

    let totalConfidence = 0;
    let completedCountWithConfidence = 0;

    let blurryCount = 0;
    let lowLightCount = 0;
    let duplicateCount = 0;
    let screenshotCount = 0;
    let tamperedCount = 0;
    let invalidPlateCount = 0;

    for (const job of jobs) {
      statusCounts[job.status]++;

      if (job.status === JobStatus.COMPLETED && job.analysis) {
        const analysis = job.analysis;
        
        // Accumulate confidence
        totalConfidence += analysis.overallConfidenceScore;
        completedCountWithConfidence++;

        // Visual defects
        if (analysis.isBlurry) blurryCount++;
        if (analysis.isLowLight) lowLightCount++;
        if (analysis.exactDuplicateOfId) duplicateCount++;
        if (analysis.isScreenshotOrPhotoOfPhoto) screenshotCount++;
        if (analysis.isEditedOrTampered) tamperedCount++;
        if (!analysis.isPlateFormatValid || !analysis.licensePlateText) invalidPlateCount++;
      }
    }

    const averageConfidence = completedCountWithConfidence > 0 
      ? Number((totalConfidence / completedCountWithConfidence).toFixed(2)) 
      : 1.0;

    // Generate recent activity alerts
    const recentActivities: any[] = [];
    const recentJobs = jobs.slice(0, 10);
    
    for (const j of recentJobs) {
      if (j.status === JobStatus.COMPLETED && j.analysis) {
        const issues = [];
        if (j.analysis.isBlurry) issues.push("Blurry");
        if (j.analysis.isLowLight) issues.push("Low Light");
        if (j.analysis.exactDuplicateOfId) issues.push("Duplicate");
        if (j.analysis.isScreenshotOrPhotoOfPhoto) issues.push("Screenshot");
        if (j.analysis.isEditedOrTampered) issues.push("Tampered");

        if (issues.length > 0) {
          recentActivities.push({
            timestamp: j.completedAt || j.queuedAt,
            message: `Vehicle photo ${j.id} completed with issues: ${issues.join(", ")}`,
            type: "warning",
          });
        } else {
          recentActivities.push({
            timestamp: j.completedAt || j.queuedAt,
            message: `Vehicle photo ${j.id} cleared standard quality checklist. Plate: ${j.analysis.licensePlateText || "Unknown"}`,
            type: "success",
          });
        }
      } else if (j.status === JobStatus.FAILED) {
        recentActivities.push({
          timestamp: j.completedAt || j.queuedAt,
          message: `Job ${j.id} failed: ${j.error || "Unknown analysis failure"}`,
          type: "error",
        });
      } else if (j.status === JobStatus.PROCESSING) {
        recentActivities.push({
          timestamp: j.startedAt || j.queuedAt,
          message: `Job ${j.id} is currently being evaluated...`,
          type: "info",
        });
      }
    }

    const analytics: AnalyticsSummary = {
      totalCount,
      statusCounts,
      averageConfidence,
      failedQualityChecks: {
        blurryCount,
        lowLightCount,
        duplicateCount,
        screenshotCount,
        tamperedCount,
        invalidPlateCount,
      },
      recentActivities,
    };

    return res.json(analytics);
  });

  // 8. Health and Diagnostics status endpoint
  app.get("/api/health", (req, res) => {
    try {
      const dbPath = path.join(process.cwd(), "data", "database.json");
      let dbSize = 0;
      if (fs.existsSync(dbPath)) {
        dbSize = fs.statSync(dbPath).size;
      }

      let uploadsCount = 0;
      if (fs.existsSync(UPLOADS_DIR)) {
        uploadsCount = fs.readdirSync(UPLOADS_DIR).length;
      }

      const qState = queue.getQueueState();

      return res.json({
        status: "healthy",
        uptime: process.uptime(),
        geminiConfigured: !!process.env.GEMINI_API_KEY,
        geminiKeyLength: process.env.GEMINI_API_KEY ? process.env.GEMINI_API_KEY.length : 0,
        dbSize,
        uploadsCount,
        activeQueueCount: qState.activeWorkers,
        waitingQueueCount: qState.queuedJobsCount,
        concurrencyLimit: qState.concurrencyLimit,
        nodeVersion: process.version,
        memoryUsage: process.memoryUsage(),
      });
    } catch (err: any) {
      return res.status(500).json({ error: "Failed to extract diagnostics: " + err.message });
    }
  });

  // Error handling middleware for multer / file size limits
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ error: "Image file is too large. Max allowed is 15MB." });
      }
      return res.status(400).json({ error: err.message });
    } else if (err) {
      return res.status(400).json({ error: err.message || "Bad request" });
    }
    next();
  });

// Vite middleware setup
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        hmr: {
          // Use a random available port for HMR to avoid conflicts
          port: 0,
        },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  // Try to listen on the configured port, fallback to next available port
  const startServer = (port: number): Promise<number> => {
    return new Promise((resolve, reject) => {
      const server = app.listen(port, "0.0.0.0", () => {
        console.log(`[Server] Vehicle Quality Analyzer running on http://localhost:${port}`);
        resolve(port);
      });

      server.on("error", (err: NodeJS.ErrnoException) => {
        if (err.code === "EADDRINUSE") {
          console.warn(`[Server] Port ${port} is already in use, trying port ${port + 1}...`);
          server.close(() => {
            resolve(startServer(port + 1));
          });
        } else {
          reject(err);
        }
      });
    });
  };

  const actualPort = await startServer(PORT);
  // If we ended up on a different port, update the PORT for any downstream use
  if (actualPort !== PORT) {
    console.log(`[Server] Using port ${actualPort} instead of ${PORT}`);
  }
}

startServer().catch((err) => {
  console.error("[Server] Critical startup failure:", err);
});
