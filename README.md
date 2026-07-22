# Vehicle Field Image Quality Checking & Validation System

An asynchronous full-stack platform designed to ingest, queue, and audit vehicle images uploaded by field agents. The system utilizes local binary header-parsing heuristics for instant dimension extraction, cryptographically secure file hashing for absolute duplicate detection, and Google's **Gemini Multimodal Vision API** for deep, multi-criteria cognitive inspections (blur, low-light, screenshots, tamper detection, and standard license plate format verification).

---

## 🌟 Architecture & Design Choices

The application is built on a clean, decoupled, event-resilient full-stack architecture combining a robust Node.js/Express backend with a React SPA frontend:

```
[Field Agent App/Client] -> POST /api/upload (Multipart Image) -> [Express Server]
                                                                        |
                                       +--------------------------------+
                                       |
                                       v
                     [File Hash / Dimensions Extractor] (Instant Heuristics)
                                       |
                                       v
                    [Database Entry (Pending)] -> [Local Queue] -> (FIFO Queue)
                                                                        |
                               +----------------------------------------+
                               |
                               v
                     [Active Task Workers] (Max Concurrency: 2)
                               |
            +------------------+------------------+
            |                                     |
    (Hash Match Found)                   (New / Unique File)
            |                                     |
            v                                     v
[Duplicate Bypass Cache]              [Multimodal Gemini Analysis]
- Clone previous analysis             - Blur, Exposure, screenshot,
- Link duplicate of JobID              tampering, OCR reading, etc.
            |                                     |
            +------------------+------------------+
                               |
                               v
               [Database Entry (Completed)]
```

### 1. Unified Full-Stack Entry (`server.ts`)
We use a full-stack entry point utilizing Express and Vite's dev server middleware in development mode, and static HTML serving in production. All secure API keys (such as `GEMINI_API_KEY`) remain hidden on the server, safely isolated from client browsers.

### 2. ACID-like File Database (`src/server/db.ts`)
To ensure high speed, Zero-Config portability, and prevent runtime binary compilation crashes (which are common when installing heavy relational database modules like `better-sqlite3` in standard containers), we designed a memory-first, synchronous file-persisted JSON index database.
- **Write safety**: Writes are performed atomically. The database first serializes to a temporary `.tmp` file, then renames it using a blocking `fs.renameSync` which acts as an atomic transaction on typical POSIX file systems.
- **Indexing**: All records are indexed instantly by unique job ID and file SHA-256 hash, enabling fast $O(1)$ exact-duplicate lookups.

### 3. Concurrency-Controlled Background Queue (`src/server/queue.ts`)
A customized in-memory background processing queue processes uploaded field images sequentially.
- **Concurrency control**: Configured to run up to 2 concurrent analysis workers in parallel, balancing CPU utilization and preventing Gemini API rate-limit exhaustion.
- **Self-Healing on Crash/Restart**: During server booting, the queue automatically queries the database for any jobs left in `pending` or `processing` states (e.g., due to an abrupt container restart or crash) and re-enqueues them, ensuring 100% processing reliability.

### 4. Direct Binary Header Heuristics (`src/server/analyzer.ts`)
Before invoking heavy AI models, the server performs lightweight native heuristics.
- **Direct Header Dimension Reading**: Instead of using heavy C++ native libraries (like `sharp`) which often break during cross-platform container builds, we wrote custom, low-level binary parser helpers for JPEG and PNG formats. By reading the precise JPEG Start-of-Frame (SOF) markers or PNG `IHDR` chunks directly from buffer offsets, we extract physical width and height instantly in pure JS.
- **SHA-256 Deduplication**: Identifies absolute duplicates in $O(1)$ by hashing the file buffer. If the exact same file was previously completed, the queue bypasses Gemini entirely and copies the old analysis, saving API costs and database space.

---

## 🔍 Quality Checks & Cognitive Vision

The system implements 5 highly robust, multi-criteria checks:

| Check | Method | Description / Flags Raised |
| :--- | :--- | :--- |
| **Exact Duplicate Check** | Cryptographic (SHA-256) | Scans DB for identical checksums; clones previous quality logs to save costs. |
| **Blur Detection** | Cognitive Multimodal | Evaluates motion blur, camera shake, and readability score (0 to 1). |
| **Exposure/Low-Light** | Cognitive Multimodal | Evaluates average visual exposure. Flags dark, underexposed, or headlight-glare photos. |
| **Device & Screenshot Heuristic** | Cognitive Multimodal | Flags phone status bars (battery, cellular indicators), browser borders, reflection highlights, and screen moiré patterns. |
| **Tamper / Authenticity Check** | Cognitive Multimodal | Flags mismatched fonts, cloned numbers, white block-out boxes, or suspicious Photoshop anomalies. |
| **Plate OCR & Verification** | Cognitive Multimodal | Extracts alphanumeric plate characters (e.g. `MH12AB1234`) and validates standard RTO format alignment. |

---

## 🛠️ API Documentation

### 1. Upload Field Image
* **Route:** `POST /api/upload`
* **Content-Type:** `multipart/form-data`
* **Request Body:**
  * `image`: Binary file (JPEG, PNG, WebP)
* **Response (Immediate Accept):**
  ```json
  {
    "message": "Image uploaded and queued for processing.",
    "jobId": "job_lcol2skj0a8b",
    "status": "pending"
  }
  ```

### 2. Fetch Status
* **Route:** `GET /api/status/:id`
* **Response:**
  ```json
  {
    "id": "job_lcol2skj0a8b",
    "status": "processing",
    "queuedAt": "2026-07-20T23:10:00.000Z",
    "startedAt": "2026-07-20T23:10:01.000Z"
  }
  ```

### 3. Fetch Complete Analysis Results
* **Route:** `GET /api/results/:id`
* **Response:**
  ```json
  {
    "id": "job_lcol2skj0a8b",
    "status": "completed",
    "hash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "queuedAt": "2026-07-20T23:10:00.000Z",
    "startedAt": "2026-07-20T23:10:01.000Z",
    "completedAt": "2026-07-20T23:10:04.000Z",
    "metadata": {
      "filename": "job_lcol2skj0a8b.png",
      "originalName": "mh12_plate.png",
      "size": 154020,
      "mimeType": "image/png",
      "width": 1280,
      "height": 720
    },
    "analysis": {
      "exactDuplicateOfId": null,
      "blurScore": 0.05,
      "isBlurry": false,
      "blurDetails": "Image is perfectly sharp with crisp license plate edges.",
      "brightnessScore": 0.85,
      "isLowLight": false,
      "lowLightDetails": "Bright daytime lighting with optimal contrast.",
      "isScreenshotOrPhotoOfPhoto": false,
      "screenshotDetails": "None.",
      "isEditedOrTampered": false,
      "tamperedDetails": "None.",
      "licensePlateText": "MH12AB1234",
      "isPlateFormatValid": true,
      "plateValidationDetails": "Matches Indian standard layout (2-letter state code MH, 2-digit RTO, letters, 4-digit number).",
      "overallConfidenceScore": 0.98
    }
  }
  ```

---

## 🦾 AI Usage Disclosure & Verification

### 1. Where AI Was Used
AI was used to drive the cognitive multimodal auditing engine. Specifically, we leveraged the state-of-the-art **Gemini 3.5 Flash** model (the exact recommended model for cost-effective, high-speed vision-language tasks) using the modern `@google/genai` TypeScript SDK.

### 2. Where AI Generated Code Was Validated & Fixed
* **JSX Parser Failures**: The initial AI-generated React modal text included raw `>` symbols within text blocks representing "Settings > Secrets". The TypeScript compiler instantly flagged this. We resolved it by wrapping the raw text in JSX expression containers `{"Settings > Secrets"}`.
* **Module Resolution Mismatch**: When creating standard import paths, the AI-generated code included `.js`/`.jsx` extension suffixes. Because our workspace utilizes modern Vite with bundler-style resolution parameters (`"moduleResolution": "bundler"`), we migrated all module references to clean, extensionless imports.
* **Typing validation**: Verified that the returned JSON strictly aligned with our custom TypeScript contracts in `src/types.ts` via the linter.

---

## 📈 Trade-offs & Scalability

### 1. Simplified Components
* **In-Memory Queue**: We chose an in-memory task runner rather than SQS or BullMQ. This ensures the application is completely self-contained and ready to run locally out-of-the-box with zero third-party brokers (like Redis). *With more time, we would implement BullMQ + Redis for distributed worker scaling.*
* **Local File Storage**: Uploaded images are stored inside `data/uploads` on the container's disk. *In production, we would stream uploads directly to Google Cloud Storage or AWS S3 buckets to support multi-instance stateless servers.*

### 2. Scalability & API Rate Limits
* Because image analysis takes ~2-3 seconds per file via the Gemini API, a sudden flood of uploads could bottleneck processing. The queue enforces a concurrency limit of `2` to serialize load. In high-volume production, we would deploy multiple stateless worker nodes pulling from a durable RabbitMQ/Cloud Tasks system.

---

## 🚀 Running Instructions

Running the application is incredibly simple and requires no database or broker setup:

### Prerequisites
- Node.js (v18 or higher)
- A Google Gemini API Key (Configure in AI Studio Secrets panel, or run with `GEMINI_API_KEY="..."`)

### Installation & Run
1. Run dependencies installation:
   ```bash
   npm install
   ```
2. Start the development server (both Node.js backend and Vite frontend run simultaneously on port 3000):
   ```bash
   npm run dev
   ```
3. Open your browser to `http://localhost:3000` to interact with the visual dashboard!

### Seed/Test Script
We provided a complete, native shell script `test_upload.sh` to test the APIs from the terminal. Run it with:
```bash
chmod +x test_upload.sh
./test_upload.sh
```
