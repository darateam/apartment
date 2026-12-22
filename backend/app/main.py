"""
행정동 상권 군집 분석 API 서버
"""
import os
import json
from pathlib import Path
from fastapi import FastAPI, UploadFile, File, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from typing import Optional
import io

from app.analysis.pipeline import run_analysis, get_dong_details, load_csv
from app.api.routes import router as api_router
from app.api.llm import router as llm_router

app = FastAPI(
    title="행정동 상권 군집 분석 API",
    description="소상공인시장진흥공단 상가정보를 기반으로 행정동별 상권 성격을 분석합니다.",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

ANALYSIS_CACHE = {}
RAW_DF_CACHE = {}

SAMPLE_OUTPUT_DIR = Path(__file__).parent.parent.parent / "sample_output"


@app.get("/")
def root():
    return {"message": "행정동 상권 군집 분석 API", "version": "1.0.0"}


@app.get("/api/health")
def health():
    return {"status": "healthy"}


@app.post("/api/analyze")
async def analyze(
    file: UploadFile = File(...),
    k: int = Query(5, ge=3, le=7, description="군집 수")
):
    """CSV 파일을 업로드하여 분석 실행"""
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="CSV 파일만 업로드 가능합니다")
    
    content = await file.read()
    result = run_analysis(content, k=k)
    
    analysis_id = hash(content) % 1000000
    raw_df = result.pop("raw_df")
    ANALYSIS_CACHE[analysis_id] = result
    RAW_DF_CACHE[analysis_id] = raw_df
    
    return {
        "analysis_id": analysis_id,
        "summary": result["summary"],
        "message": f"분석 완료: {result['summary']['total_dongs']}개 동"
    }


@app.get("/api/results/{analysis_id}")
def get_results(analysis_id: int):
    """분석 결과 전체 조회"""
    if analysis_id not in ANALYSIS_CACHE:
        raise HTTPException(status_code=404, detail="분석 결과를 찾을 수 없습니다")
    return ANALYSIS_CACHE[analysis_id]


@app.get("/api/results/{analysis_id}/dongs")
def get_dongs(analysis_id: int):
    """행정동 목록 조회"""
    if analysis_id not in ANALYSIS_CACHE:
        raise HTTPException(status_code=404, detail="분석 결과를 찾을 수 없습니다")
    return ANALYSIS_CACHE[analysis_id]["dongs"]


@app.get("/api/results/{analysis_id}/clusters")
def get_clusters(analysis_id: int):
    """군집 프로필 조회"""
    if analysis_id not in ANALYSIS_CACHE:
        raise HTTPException(status_code=404, detail="분석 결과를 찾을 수 없습니다")
    return ANALYSIS_CACHE[analysis_id]["clusters"]


@app.get("/api/results/{analysis_id}/k_comparison")
def get_k_comparison(analysis_id: int):
    """군집 수 비교 지표 조회"""
    if analysis_id not in ANALYSIS_CACHE:
        raise HTTPException(status_code=404, detail="분석 결과를 찾을 수 없습니다")
    return ANALYSIS_CACHE[analysis_id]["k_comparison"]


@app.get("/api/results/{analysis_id}/validation")
def get_validation(analysis_id: int):
    """검증 지표 조회"""
    if analysis_id not in ANALYSIS_CACHE:
        raise HTTPException(status_code=404, detail="분석 결과를 찾을 수 없습니다")
    return ANALYSIS_CACHE[analysis_id]["validation"]


@app.get("/api/results/{analysis_id}/dong/{dong_code}")
def get_dong_detail(analysis_id: int, dong_code: str):
    """동 상세 정보 조회"""
    if analysis_id not in ANALYSIS_CACHE:
        raise HTTPException(status_code=404, detail="분석 결과를 찾을 수 없습니다")
    if analysis_id not in RAW_DF_CACHE:
        raise HTTPException(status_code=404, detail="원본 데이터를 찾을 수 없습니다")
    
    dongs = ANALYSIS_CACHE[analysis_id]["dongs"]
    dong_info = next((d for d in dongs if d["행정동코드"] == dong_code), None)
    if not dong_info:
        raise HTTPException(status_code=404, detail="해당 동을 찾을 수 없습니다")
    
    details = get_dong_details(RAW_DF_CACHE[analysis_id], dong_code)
    clusters = ANALYSIS_CACHE[analysis_id]["clusters"]
    
    main_cluster = next((c for c in clusters if c["name"] == dong_info.get("대표특징")), None)
    sub_cluster = next((c for c in clusters if c["name"] == dong_info.get("보조특징")), None)
    
    return {
        "dong": dong_info,
        "details": details,
        "main_cluster": main_cluster,
        "sub_cluster": sub_cluster
    }


@app.get("/api/sample")
def get_sample_data():
    """샘플 데이터 반환 (서울 2026.09 분석 결과)"""
    try:
        result = {}
        for name in ["dongs", "clusters", "k_comparison", "validation"]:
            with open(SAMPLE_OUTPUT_DIR / f"{name}.json", "r", encoding="utf-8") as f:
                result[name] = json.load(f)
        
        result["summary"] = {
            "total_dongs": len(result["dongs"]),
            "clustered_dongs": len([d for d in result["dongs"] if d.get("대표특징") != "소규모(제외)"]),
            "small_dongs": len([d for d in result["dongs"] if d.get("대표특징") == "소규모(제외)"]),
            "k": 5
        }
        
        ANALYSIS_CACHE["sample"] = result
        return {"analysis_id": "sample", "summary": result["summary"]}
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="샘플 데이터를 찾을 수 없습니다")


app.include_router(api_router, prefix="/api")
app.include_router(llm_router, prefix="/api")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
