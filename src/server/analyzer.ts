import crypto from "crypto";
import { GoogleGenAI, Type } from "@google/genai";
import { QualityAnalysis } from "../types";

// Helper: sleep for a given number of milliseconds
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Retry configuration for Gemini API calls
const MAX_RETRIES = 3;
const INITIAL_RETRY_DELAY_MS = 2000; // 2 seconds
const MAX_RETRY_DELAY_MS = 30000; // 30 seconds

/**
 * Determines if an error is transient (retriable) based on its message or status code.
 * Handles 429 (quota) and 5xx (server) errors.
 */
function isTransientError(error: any): boolean {
  const message = error?.message || String(error) || "";
  const status = error?.status || error?.code || 0;

  // Gemini API errors can be nested inside error.error structure
  const nestedError = error?.error;
  const nestedStatus = nestedError?.status || "";
  const nestedMessage = nestedError?.message || "";

  // 429 Too Many Requests (quota exceeded) - retriable
  if (status === 429 || nestedStatus === "RESOURCE_EXHAUSTED" || message.includes("429") || message.includes("quota")) {
    return true;
  }

  // 5xx Server errors - retriable
  if (status >= 500 || message.includes("5") || message.includes("internal")) {
    return true;
  }

  // Check for rate limit / quota messages
  if (message.includes("rate limit") || message.includes("quota") || nestedMessage.includes("rate limit") || nestedMessage.includes("quota")) {
    return true;
  }

  // Check for network/timeout errors
  if (message.includes("ETIMEDOUT") || message.includes("ECONNRESET") || message.includes("socket") || message.includes("timeout")) {
    return true;
  }

  return false;
}

/**
 * Extract retry delay from Gemini API error response if available.
 * Otherwise compute using exponential backoff.
 */
function getRetryDelay(error: any, attempt: number): number {
  // Check if the error contains a retryDelay hint
  try {
    const message = error?.message || String(error) || "";
    const retryMatch = message.match(/retry in (\d+(?:\.\d+)?)s/i);
    if (retryMatch) {
      const suggestedDelay = parseFloat(retryMatch[1]) * 1000;
      return Math.min(suggestedDelay + 1000, MAX_RETRY_DELAY_MS);
    }
  } catch {
    // ignore parse errors
  }

  // Exponential backoff: 2s, 4s, 8s, ...
  return Math.min(INITIAL_RETRY_DELAY_MS * Math.pow(2, attempt), MAX_RETRY_DELAY_MS);
}

/**
 * Wraps an async function with retry logic for transient errors.
 */
async function withRetry<T>(fn: () => Promise<T>, context: string): Promise<T> {
  let lastError: any;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;

      if (attempt < MAX_RETRIES && isTransientError(error)) {
        const delay = getRetryDelay(error, attempt);
        console.warn(`[Analyzer] ${context} failed (attempt ${attempt + 1}/${MAX_RETRIES + 1}), retrying in ${delay}ms...`);
        console.warn(`[Analyzer] Error: ${error?.message || String(error)}`);
        await sleep(delay);
      } else {
        // Non-transient error or exhausted retries
        if (attempt >= MAX_RETRIES && isTransientError(error)) {
          console.error(`[Analyzer] ${context} failed after ${MAX_RETRIES + 1} attempts. Giving up.`);
        }
        throw error;
      }
    }
  }

  throw lastError;
}

// Helper to compute SHA-256 hash of a buffer
export function computeSHA256(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

// Pure JS reader to extract width and height of PNG or JPEG images safely
export function getImageDimensions(buffer: Buffer): { width: number; height: number } | undefined {
  try {
    // PNG validation & dimension check
    if (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    ) {
      const width = buffer.readUInt32BE(16);
      const height = buffer.readUInt32BE(20);
      return { width, height };
    }

    // JPEG validation & dimension check
    if (buffer[0] === 0xff && buffer[1] === 0xd8) {
      let offset = 2;
      while (offset < buffer.length - 8) {
        const marker = buffer.readUInt16BE(offset);
        if (marker === 0xffc0 || marker === 0xffc2) {
          // Start Of Frame segments
          const height = buffer.readUInt16BE(offset + 5);
          const width = buffer.readUInt16BE(offset + 7);
          return { width, height };
        }
        // Segment size
        const segmentSize = buffer.readUInt16BE(offset + 2);
        offset += segmentSize + 2;
      }
    }
  } catch (err) {
    console.warn("[Heuristic] Image dimension extraction failed or not supported format:", err);
  }
  return undefined;
}

// Gemini Client - Lazy Initialization
let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY environment variable is not defined. Please set it in Settings > Secrets.");
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// Multi-criteria quality analysis engine using Gemini Multimodal model
export async function analyzeImageQuality(
  imageBuffer: Buffer,
  mimeType: string
): Promise<QualityAnalysis> {
  const ai = getAiClient();
  const base64Image = imageBuffer.toString("base64");

  const prompt = `You are a professional quality assurance inspector analyzing a field image upload of a vehicle.
Analyze this image thoroughly and verify its quality across 4 key categories:
1. Brightness & Light Level: Is it underexposed, too dark, low light, or pitch black? Provide a brightness score (0 to 1).
2. Sharpness & Blur: Is it blurry, shaken, out-of-focus? Provide a blur score (0 to 1).
3. Screenshot / Photo-of-Photo Detection: Check if the image contains phone status indicators, battery levels, browser elements, reflections on a screen, or moiré patterns suggesting a photo of a screen.
4. Tampering & Spurious Edits: Look for suspicious edits, cloned license plate numbers, white boxes, or font changes.
5. OCR & Plate Format validation: Identify any vehicle license plate text (such as Indian plate MH12AB1234 or international variants) and validate if it matches the standard pattern for vehicle plates.

Provide your feedback in strict JSON format.`;

  const imagePart = {
    inlineData: {
      mimeType,
      data: base64Image,
    },
  };

  const textPart = {
    text: prompt,
  };

  try {
    console.log("[Analyzer] Querying Gemini model for deep quality inspection...");
    
    // Wrap the Gemini API call with retry logic to handle transient errors (429, 5xx)
    const response = await withRetry(async () => {
      return await ai.models.generateContent({
        model: "gemini-2.0-flash",
        contents: { parts: [imagePart, textPart] },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              brightnessScore: {
                type: Type.NUMBER,
                description: "0 to 1 brightness rating. 0 is black, 1 is fully white."
              },
              isLowLight: {
                type: Type.BOOLEAN,
                description: "True if the image is too dark, taken in pitch black without headlights/flash, or underexposed."
              },
              lowLightDetails: {
                type: Type.STRING,
                description: "Brief reasoning for the low light assessment."
              },
              blurScore: {
                type: Type.NUMBER,
                description: "0 to 1 blur rating. 0 is sharp, 1 is unreadable or blurry."
              },
              isBlurry: {
                type: Type.BOOLEAN,
                description: "True if the image contains motion blur or is out-of-focus."
              },
              blurDetails: {
                type: Type.STRING,
                description: "Brief reasoning for the blur assessment."
              },
              isScreenshotOrPhotoOfPhoto: {
                type: Type.BOOLEAN,
                description: "True if there are screen borders, phone status bars, reflection highlights, or moire patterns."
              },
              screenshotDetails: {
                type: Type.STRING,
                description: "Details of screenshot/photo-of-photo signs found, or 'None'."
              },
              isEditedOrTampered: {
                type: Type.BOOLEAN,
                description: "True if license plate has cloned/pasted digits, blurred portions, or font mismatching."
              },
              tamperedDetails: {
                type: Type.STRING,
                description: "Details on tampered evidence, or 'None'."
              },
              licensePlateText: {
                type: Type.STRING,
                description: "Detected plate text (e.g. MH12AB1234). Provide letters and numbers only. Set to null if plate cannot be read."
              },
              isPlateFormatValid: {
                type: Type.BOOLEAN,
                description: "True if the plate format matches standard vehicle layouts (e.g., standard Indian MH12AB1234 layout) or robust international structures."
              },
              plateValidationDetails: {
                type: Type.STRING,
                description: "Explains standard matching checks (e.g. 'Matches Indian MH12AB1234 standard' or 'Invalid spacing/letters' or 'No plate detected')."
              },
              overallConfidenceScore: {
                type: Type.NUMBER,
                description: "0 to 1 overall trust confidence score. High score means a crisp, authentic, properly lit original photograph."
              }
            },
            required: [
              "brightnessScore", "isLowLight", "lowLightDetails",
              "blurScore", "isBlurry", "blurDetails",
              "isScreenshotOrPhotoOfPhoto", "screenshotDetails",
              "isEditedOrTampered", "tamperedDetails",
              "isPlateFormatValid", "plateValidationDetails",
              "overallConfidenceScore"
            ]
          }
        }
      });
    }, "Gemini generateContent");

    // Safely access response.text - it can be undefined if model returns empty/blocked response
    const jsonText = response.text;
    if (!jsonText) {
      // Check if the response was blocked due to safety
      const blockReason = response.promptFeedback?.blockReason;
      if (blockReason) {
        throw new Error(`Gemini request was blocked. Reason: ${blockReason}`);
      }
      throw new Error("Received empty response from Gemini API. The request may have been filtered or blocked.");
    }

    let result: QualityAnalysis;
    try {
      result = JSON.parse(jsonText.trim()) as QualityAnalysis;
    } catch (parseError: any) {
      console.error("[Analyzer] Failed to parse Gemini response as JSON:", jsonText.substring(0, 500));
      throw new Error(`Failed to parse Gemini analysis result: ${parseError?.message}. Raw response: ${jsonText.substring(0, 200)}`);
    }
    
    // Validate required fields
    const requiredFields = [
      "brightnessScore", "isLowLight", "lowLightDetails",
      "blurScore", "isBlurry", "blurDetails",
      "isScreenshotOrPhotoOfPhoto", "screenshotDetails",
      "isEditedOrTampered", "tamperedDetails",
      "isPlateFormatValid", "plateValidationDetails",
      "overallConfidenceScore"
    ];
    
    for (const field of requiredFields) {
      if ((result as any)[field] === undefined) {
        console.warn(`[Analyzer] Missing required field "${field}" in Gemini response. Using default values.`);
        // Set sensible defaults for missing fields
        switch (field) {
          case "brightnessScore": result.brightnessScore = 1.0; break;
          case "blurScore": result.blurScore = 0; break;
          case "overallConfidenceScore": result.overallConfidenceScore = 0.5; break;
          case "isLowLight": result.isLowLight = false; break;
          case "isBlurry": result.isBlurry = false; break;
          case "isScreenshotOrPhotoOfPhoto": result.isScreenshotOrPhotoOfPhoto = false; break;
          case "isEditedOrTampered": result.isEditedOrTampered = false; break;
          case "isPlateFormatValid": result.isPlateFormatValid = false; break;
          default: (result as any)[field] = ""; break;
        }
      }
    }
    
    // exactDuplicateOfId is managed by database lookup, so return a base value
    result.exactDuplicateOfId = null;
    
    // Ensure the plate format validation is coherent with whether plate text was found
    if (result.licensePlateText === undefined) {
      result.licensePlateText = null;
    }

    console.log("[Analyzer] Gemini inspection completed successfully.");
    return result;
  } catch (error) {
    console.error("[Analyzer] Deep Gemini analysis failed:", error);
    throw error;
  }
}
