#!/bin/bash
# GCP Cloud Run 배포 스크립트
# 사용법: ./deploy.sh [PROJECT_ID]

PROJECT_ID=${1:-ai-project}
REGION="asia-northeast3"

echo "=== 행정동 상권 군집 분석 웹앱 배포 ==="
echo "Project: $PROJECT_ID"
echo "Region: $REGION"

# 프로젝트 설정
gcloud config set project $PROJECT_ID

# API 활성화
echo "필요한 API 활성화..."
gcloud services enable cloudbuild.googleapis.com
gcloud services enable run.googleapis.com
gcloud services enable containerregistry.googleapis.com

# Backend 배포
echo "Backend 빌드 및 배포..."
cd backend
gcloud builds submit --tag gcr.io/$PROJECT_ID/apartment-backend
gcloud run deploy apartment-backend \
  --image gcr.io/$PROJECT_ID/apartment-backend \
  --region $REGION \
  --platform managed \
  --allow-unauthenticated \
  --memory 1Gi \
  --set-env-vars "ANTHROPIC_API_KEY=$ANTHROPIC_API_KEY"
cd ..

# Backend URL 가져오기
BACKEND_URL=$(gcloud run services describe apartment-backend --region $REGION --format 'value(status.url)')
echo "Backend URL: $BACKEND_URL"

# Frontend 배포
echo "Frontend 빌드 및 배포..."
cd frontend
gcloud builds submit --tag gcr.io/$PROJECT_ID/apartment-frontend
gcloud run deploy apartment-frontend \
  --image gcr.io/$PROJECT_ID/apartment-frontend \
  --region $REGION \
  --platform managed \
  --allow-unauthenticated \
  --memory 512Mi \
  --set-env-vars "NEXT_PUBLIC_API_URL=$BACKEND_URL"
cd ..

# Frontend URL 가져오기
FRONTEND_URL=$(gcloud run services describe apartment-frontend --region $REGION --format 'value(status.url)')

echo ""
echo "=== 배포 완료 ==="
echo "Frontend: $FRONTEND_URL"
echo "Backend: $BACKEND_URL"
