"""
LLM 기반 동 설명 생성 API
"""
import os
import json
from pathlib import Path
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, Dict, Any

router = APIRouter()

PROMPTS_DIR = Path(__file__).parent.parent.parent.parent / "prompts"


def get_system_prompt() -> str:
    """시스템 프롬프트 로드"""
    try:
        with open(PROMPTS_DIR / "dong_explainer.md", "r", encoding="utf-8") as f:
            content = f.read()
        
        if "## 시스템 프롬프트" in content:
            parts = content.split("## 시스템 프롬프트")
            if len(parts) > 1:
                system_part = parts[1].split("## 사용자 프롬프트")[0]
                return system_part.strip()
        return content
    except FileNotFoundError:
        return """당신은 HY(에치와이, 한국야쿠르트)의 지역 영업 전략 분석가다.
주어진 행정동의 상권 분석 결과를 읽고, 이 동이 어떤 동네이고, 그래서 정기구독·FM 활동을 어떻게 해야 하는지 설명한다.
숫자를 나열하지 않는다. 숫자는 근거로만 쓰고, 설명의 중심은 전략적 의미다.
특징마다 "특징 → 그래서 → 근거" 순서로 쓴다.
데이터로 확인되지 않는 추정은 반드시 "가설 (○○ 필요) : 내용" 형식으로 쓴다."""


class DongExplainRequest(BaseModel):
    dong: Dict[str, Any]
    main_cluster: Optional[Dict[str, Any]] = None
    sub_cluster: Optional[Dict[str, Any]] = None
    top_subcategories: Optional[Dict[str, int]] = None
    top_buildings: Optional[list] = None


@router.post("/explain-dong")
async def explain_dong(request: DongExplainRequest):
    """동 설명 생성 (Claude API 사용)"""
    api_key = os.environ.get("ANTHROPIC_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=500,
            detail="ANTHROPIC_API_KEY 환경변수가 설정되지 않았습니다"
        )
    
    try:
        import anthropic
        client = anthropic.Anthropic(api_key=api_key)
    except ImportError:
        raise HTTPException(status_code=500, detail="anthropic 패키지가 설치되지 않았습니다")
    
    system_prompt = get_system_prompt()
    
    user_prompt = f"""다음 행정동을 설명해줘.

[동 정보]
{json.dumps(request.dong, ensure_ascii=False, indent=2)}

지수 1 = 시도 평균. 2 = 시도 평균의 2배.

[대표특징 군집 프로필]
{json.dumps(request.main_cluster, ensure_ascii=False, indent=2) if request.main_cluster else "없음"}

[보조특징 군집 프로필]
{json.dumps(request.sub_cluster, ensure_ascii=False, indent=2) if request.sub_cluster else "없음"}

[업종 상위 15개]
{json.dumps(request.top_subcategories, ensure_ascii=False, indent=2) if request.top_subcategories else "없음"}

[업소가 많이 모인 건물 상위 5개]
{json.dumps(request.top_buildings, ensure_ascii=False, indent=2) if request.top_buildings else "없음"}
"""

    try:
        message = client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=2000,
            system=system_prompt,
            messages=[{"role": "user", "content": user_prompt}]
        )
        
        return {
            "explanation": message.content[0].text,
            "dong_code": request.dong.get("행정동코드"),
            "dong_name": f"{request.dong.get('시군구', '')} {request.dong.get('행정동', '')}"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"LLM 호출 실패: {str(e)}")


@router.get("/example-explanation")
def get_example_explanation():
    """예시 동 설명 반환 (가락1동)"""
    try:
        with open(PROMPTS_DIR / "example_garak1.md", "r", encoding="utf-8") as f:
            return {"example": f.read()}
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail="예시 파일을 찾을 수 없습니다")
