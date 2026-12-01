#!/usr/bin/env bash
set -euo pipefail

# Production deployment script for Google Cloud Run (Low-cost MVP setup)
PROJECT_ID="${FIREBASE_PROJECT_ID:?Set FIREBASE_PROJECT_ID}"
REGION="${CLOUD_RUN_REGION:-us-central1}"
API_SERVICE="street-racing-api"
MP_SERVICE="street-racing-multiplayer"

echo "Building & deploying API service to Cloud Run ($REGION)..."
gcloud builds submit --tag "gcr.io/$PROJECT_ID/$API_SERVICE" -f infrastructure/Dockerfile.api .
gcloud run deploy "$API_SERVICE" \
  --image "gcr.io/$PROJECT_ID/$API_SERVICE" \
  --platform managed \
  --region "$REGION" \
  --allow-unauthenticated \
  --min-instances 0 \
  --max-instances 3 \
  --memory 512Mi \
  --set-env-vars "ENABLE_ADMIN_FIRESTORE=true,FIREBASE_PROJECT_ID=$PROJECT_ID"

echo "Building & deploying Multiplayer WebSocket service to Cloud Run ($REGION)..."
gcloud builds submit --tag "gcr.io/$PROJECT_ID/$MP_SERVICE" -f infrastructure/Dockerfile.multiplayer .
gcloud run deploy "$MP_SERVICE" \
  --image "gcr.io/$PROJECT_ID/$MP_SERVICE" \
  --platform managed \
  --region "$REGION" \
  --allow-unauthenticated \
  --session-affinity \
  --timeout 3600 \
  --min-instances 1 \
  --max-instances 1 \
  --memory 1Gi \
  --set-env-vars "ENABLE_ADMIN_FIRESTORE=true,FIREBASE_PROJECT_ID=$PROJECT_ID"

echo "Deployment complete."
