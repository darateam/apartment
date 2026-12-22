# 행정동 상권 군집 분석 웹서비스

소상공인시장진흥공단 상가(상권)정보를 기반으로 행정동별 상권 성격을 분석하는 웹서비스입니다.

## 기능

- **군집 분석**: 행정동을 5개 군집(가족 주거, 생활 주거, 1인·청년 주거, 오피스 상권, 혼합 상권)으로 분류
- **대시보드**: 군집별 특징, 행정동 표, 군집 수 비교, 검증 결과 시각화
- **동 상세**: 개별 행정동의 지수, 업종 구성, 주요 건물 정보
- **동 설명 생성**: LLM을 활용한 동별 전략적 의미 분석
- **엑셀 내보내기**: 분석 결과를 엑셀 파일로 다운로드

## 기술 스택

- **Backend**: FastAPI, Python, pandas, scikit-learn
- **Frontend**: Next.js 14, React, TailwindCSS, Recharts
- **LLM**: Claude API (동 설명 생성)
- **배포**: GCP Cloud Run

## 로컬 실행

### Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

## Docker 실행

```bash
docker-compose up --build
```

- Frontend: http://localhost:3000
- Backend: http://localhost:8000

## GCP 배포

### 사전 준비

1. GCP 프로젝트 생성 (예: ai-project)
2. gcloud CLI 설치 및 로그인
3. ANTHROPIC_API_KEY 환경변수 설정

### 배포

```bash
chmod +x deploy.sh
./deploy.sh ai-project
```

또는 Cloud Build 사용:

```bash
gcloud builds submit --config cloudbuild.yaml \
  --substitutions _ANTHROPIC_API_KEY="your-key",_BACKEND_URL="https://apartment-backend-xxx.run.app"
```

## 데이터

- **출처**: [공공데이터포털 - 소상공인시장진흥공단_상가(상권)정보](https://www.data.go.kr/data/15083033/fileData.do)
- **형식**: 시도별 CSV 파일 (UTF-8)
- **샘플**: `sample_output/` 폴더에 서울 2026년 9월 분석 결과 포함

## 분석 방법

1. **업종군 정의**: 가족, 생활, 1인, 오피스, 건강 5개 업종군
2. **지수 계산**: 각 업종군의 동 내 비중 ÷ 시도 전체 비중
3. **군집화**: log 변환 → 표준화 → K-means (k=5)
4. **강도 측정**: 실루엣 계수(대표특징), 거리 비율(보조특징)

자세한 내용은 `HANDOFF.md` 참조.

## 환경변수

| 변수 | 설명 |
|------|------|
| `ANTHROPIC_API_KEY` | Claude API 키 (동 설명 생성용) |
| `NEXT_PUBLIC_API_URL` | Backend API URL (Frontend용) |

## 라이선스

MIT
