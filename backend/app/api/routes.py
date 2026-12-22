"""
추가 API 라우트
"""
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pathlib import Path
import json
import io

router = APIRouter()

REFERENCE_DIR = Path(__file__).parent.parent.parent.parent / "reference"


@router.get("/cluster-descriptions")
def get_cluster_descriptions():
    """군집별 특징 설명 반환"""
    try:
        with open(REFERENCE_DIR / "cluster_descriptions.md", "r", encoding="utf-8") as f:
            content = f.read()
        
        clusters = {}
        current = None
        lines = []
        
        for line in content.split("\n"):
            if line.startswith("## ") and "—" in line:
                if current:
                    clusters[current] = "\n".join(lines)
                parts = line[3:].split("—")
                current = parts[0].strip()
                lines = [line]
            elif current:
                lines.append(line)
        
        if current:
            clusters[current] = "\n".join(lines)
        
        return {"clusters": clusters, "raw": content}
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="군집 설명 파일을 찾을 수 없습니다")


@router.get("/export/{analysis_id}")
def export_excel(analysis_id: str):
    """엑셀 내보내기"""
    from app.main import ANALYSIS_CACHE
    import pandas as pd
    from openpyxl import Workbook
    from openpyxl.styles import PatternFill, Font, Alignment, Border, Side
    from openpyxl.utils.dataframe import dataframe_to_rows
    from openpyxl.formatting.rule import ColorScaleRule
    
    if analysis_id not in ANALYSIS_CACHE and analysis_id != "sample":
        raise HTTPException(status_code=404, detail="분석 결과를 찾을 수 없습니다")
    
    result = ANALYSIS_CACHE.get(analysis_id) or ANALYSIS_CACHE.get("sample")
    if not result:
        raise HTTPException(status_code=404, detail="분석 결과를 찾을 수 없습니다")
    
    wb = Workbook()
    
    ws1 = wb.active
    ws1.title = "행정동 표"
    
    dongs_df = pd.DataFrame(result["dongs"])
    cols = ["시군구", "행정동", "행정동코드", "대표특징", "대표특징 강도", "보조특징", "보조특징 강도",
            "업소수", "가족 업종 업소수", "생활 업종 업소수", "1인 업종 업소수", "오피스 업종 업소수", "건강 업종 업소수",
            "가족지수", "생활지수", "1인지수", "오피스지수", "건강지수"]
    cols = [c for c in cols if c in dongs_df.columns]
    dongs_df = dongs_df[cols]
    
    for r_idx, row in enumerate(dataframe_to_rows(dongs_df, index=False, header=True), 1):
        for c_idx, value in enumerate(row, 1):
            ws1.cell(row=r_idx, column=c_idx, value=value)
    
    header_fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True)
    for cell in ws1[1]:
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center")
    
    ws2 = wb.create_sheet("군집 개요")
    clusters_df = pd.DataFrame(result["clusters"])
    for r_idx, row in enumerate(dataframe_to_rows(clusters_df, index=False, header=True), 1):
        for c_idx, value in enumerate(row, 1):
            cell_value = json.dumps(value, ensure_ascii=False) if isinstance(value, (dict, list)) else value
            ws2.cell(row=r_idx, column=c_idx, value=cell_value)
    
    for cell in ws2[1]:
        cell.fill = header_fill
        cell.font = header_font
    
    ws3 = wb.create_sheet("군집 수 비교")
    kcmp_df = pd.DataFrame(result["k_comparison"])
    for r_idx, row in enumerate(dataframe_to_rows(kcmp_df, index=False, header=True), 1):
        for c_idx, value in enumerate(row, 1):
            ws3.cell(row=r_idx, column=c_idx, value=value)
    
    for cell in ws3[1]:
        cell.fill = header_fill
        cell.font = header_font
    
    output = io.BytesIO()
    wb.save(output)
    output.seek(0)
    
    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=cluster_analysis.xlsx"}
    )
