# Fix Plan - COMPLETED

## Issues Identified
1. **Gemini API 429 Quota Errors** - No retry logic, jobs fail permanently
2. **No Queue Retry** - Transient failures not retried
3. **Port Conflicts** - Server crashes when port 3000/Vite HMR port in use
4. **Deprecated Model** - `gemini-1.5-flash` not available in API v1beta

## Steps Completed

### Step 1: Fix `src/server/analyzer.ts` ✅
- [x] Add retry logic (`withRetry`, `isTransientError`, `getRetryDelay`) with exponential backoff for Gemini API calls
- [x] Improve `response.text` handling with safety checks, block reason detection
- [x] Add missing field validation with sensible defaults
- [x] Better JSON parse error messages
- [x] Updated model from `gemini-1.5-flash` to `gemini-2.0-flash`

### Step 2: Fix `src/server/queue.ts` ✅
- [x] Add `isTransientJobError` to detect quota/rate-limit/server errors
- [x] Add retry mechanism with `retryCounts` map and exponential backoff timers
- [x] Resume failed transient jobs on server restart
- [x] Distinguish between transient vs permanent errors
- [x] Track retry state in `getQueueState()`

### Step 3: Fix `server.ts` ✅
- [x] Add `startServer()` with port fallback when 3000 in use (tries 3001, 3002, ...)
- [x] Handle Vite HMR port conflicts by using random port (port: 0)

### Step 4: Test ✅
- [x] Server starts and runs on port 3000
- [x] Health API, Jobs API, Analytics API all respond correctly
- [x] Retry logic works - detects 429, extracts delay, retries with backoff
- [x] Model name updated correctly to `gemini-2.0-flash`
- [x] TypeScript compilation passes cleanly

