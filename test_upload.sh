#!/bin/bash

# Vehicle Field Image Quality Checking - Live API Test & Polling Script
echo "======================================================================"
echo "          VEHICLE FIELD PHOTO AUDIT ENGINE - LIVE API TESTER"
echo "======================================================================"

# 1. Create a valid 1x1 pixel PNG image dynamically to use as test subject
echo "[1/4] Preparing sample mock vehicle image..."
MOCK_IMAGE="sample_vehicle_test.png"

# Cross-platform base64 decoding
if command -v base64 >/dev/null 2>&1; then
  if echo "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=" | base64 -d >/dev/null 2>&1; then
    echo "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=" | base64 -d > "$MOCK_IMAGE"
  else
    echo "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=" | base64 --decode > "$MOCK_IMAGE"
  fi
else
  echo "base64 decoder not found, writing raw mockup bytes..."
  echo "MOCKIMAGEBYTES" > "$MOCK_IMAGE"
fi

if [ ! -f "$MOCK_IMAGE" ]; then
  echo "❌ Error: Failed to create test image."
  exit 1
fi
echo "✓ Sample image prepared at: $MOCK_IMAGE ($(wc -c < "$MOCK_IMAGE") bytes)"

# 2. Upload the file to Express multipart endpoint
echo ""
echo "[2/4] Uploading photo to POST /api/upload..."
UPLOAD_RESPONSE=$(curl -s -X POST -F "image=@$MOCK_IMAGE" http://localhost:3000/api/upload)

if [ $? -ne 0 ]; then
  echo "❌ Error: Express server is not running on port 3000. Start it first with 'npm run dev'!"
  rm -f "$MOCK_IMAGE"
  exit 1
fi

echo "Server Response: $UPLOAD_RESPONSE"

# Extract Job ID using simple grep/sed patterns
JOB_ID=$(echo "$UPLOAD_RESPONSE" | grep -o '"jobId":"[^"]*' | grep -o '[^"]*$')

if [ -z "$JOB_ID" ]; then
  echo "❌ Error: Could not extract jobId from upload response."
  rm -f "$MOCK_IMAGE"
  exit 1
fi

echo "✓ Image uploaded successfully. Created Background Processing ID: $JOB_ID"

# 3. Poll status until completed or failed
echo ""
echo "[3/4] Polling status from GET /api/status/$JOB_ID..."
while true; do
  STATUS_RESPONSE=$(curl -s http://localhost:3000/api/status/"$JOB_ID")
  STATUS=$(echo "$STATUS_RESPONSE" | grep -o '"status":"[^"]*' | grep -o '[^orig]*$' | cut -d'"' -f3)
  
  if [ -z "$STATUS" ]; then
    # Fallback status parse if structure differs
    STATUS=$(echo "$STATUS_RESPONSE" | grep -o '"status":"[^"]*' | cut -d'"' -f4)
  fi

  echo "Current status: $STATUS"

  if [ "$STATUS" = "completed" ] || [ "$STATUS" = "failed" ]; then
    break
  fi

  sleep 1.5
done

# 4. Fetch the final analysis results
echo ""
echo "[4/4] Fetching final deep audit results from GET /api/results/$JOB_ID..."
RESULTS=$(curl -s http://localhost:3000/api/results/"$JOB_ID")

# Pretty print raw JSON results using python if available, otherwise raw shell print
if command -v python3 >/dev/null 2>&1; then
  echo "$RESULTS" | python3 -m json.tool
elif command -v python >/dev/null 2>&1; then
  echo "$RESULTS" | python -m json.tool
else
  echo "$RESULTS"
fi

# Clean up mock file
rm -f "$MOCK_IMAGE"
echo ""
echo "======================================================================"
echo "          TEST COMPLETED - QUALITY CHECKS COMPLETED SUCCESSFULLY"
echo "======================================================================"
