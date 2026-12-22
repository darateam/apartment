"""
원본 상가정보 CSV → dong_details.json (동 설명 도구용 사전 집계)

원본 55만 행을 서비스에 올리지 않고, 도구 4개가 쓰는 값만 행정동별로 미리 집계한다.

사용: python build_dong_details.py <원본 csv> [출력 json]
기본 출력: backend/data/dong_details.json
"""
import sys
import json
from pathlib import Path

import numpy as np
import pandas as pd

SCRIPT_DIR = Path(__file__).resolve().parent
DATA_DIR = SCRIPT_DIR.parent / "data"

GROUPS = {
    "가족": ["입시·교과학원", "미술학원", "음악학원", "태권도/무술학원", "내과/소아과 의원", "유아용 의류 소매업", "장난감 소매업"],
    "생활": ["슈퍼마켓", "세탁소", "미용실", "반찬/식료품 소매업", "정육점", "채소/과일 소매업"],
    "1인": ["기숙사/고시원", "셀프 빨래방", "편의점", "독서실/스터디 카페"],
    "건강": ["요가/필라테스 학원", "헬스장", "건강보조식품 소매업", "약국", "체형/비만 관리"],
}


def build(csv_path: str) -> dict:
    """
    원본 CSV에서 행정동별 도구용 데이터 집계
    
    Returns:
        dict: 행정동코드 → {시군구, 행정동, total_stores, center, top_subcategories, ...}
    """
    use = [
        "행정동코드", "행정동명", "시군구명", "건물명", "건물관리번호", "도로명주소",
        "상권업종대분류명", "상권업종중분류명", "상권업종소분류명", "경도", "위도"
    ]
    
    print(f"CSV 읽는 중: {csv_path}")
    df = pd.read_csv(csv_path, dtype=str, usecols=use)
    df["상권업종중분류명"] = df["상권업종중분류명"].str.strip()
    df["상권업종소분류명"] = df["상권업종소분류명"].str.strip()
    print(f"총 {len(df):,}행 로드")
    
    out = {}
    dong_groups = df.groupby("행정동코드")
    total = len(dong_groups)
    
    for i, (code, s) in enumerate(dong_groups, 1):
        if i % 50 == 0 or i == total:
            print(f"  처리 중: {i}/{total} 행정동", end="\r")
        
        n = len(s)
        
        top = s["상권업종소분류명"].value_counts().head(30)
        top_subcategories = [
            {"name": name, "count": int(cnt), "share_pct": round(cnt / n * 100, 1)}
            for name, cnt in top.items()
        ]
        
        major_categories = {k: int(v) for k, v in s["상권업종대분류명"].value_counts().items()}
        
        groups = {}
        for group_name, keywords in GROUPS.items():
            matched = s[s["상권업종소분류명"].isin(keywords)]
            counts = matched["상권업종소분류명"].value_counts()
            groups[group_name] = {name: int(cnt) for name, cnt in counts.items()}
        
        office = s[(s["상권업종대분류명"] == "과학·기술") & (s["상권업종소분류명"] != "동물병원")]
        groups["오피스"] = {
            name: int(cnt) 
            for name, cnt in office["상권업종소분류명"].value_counts().head(10).items()
        }
        
        s2 = s.assign(key=s["건물명"].fillna(s["건물관리번호"]))
        buildings_by_id = []
        
        sorted_buildings = sorted(s2.groupby("key"), key=lambda x: -len(x[1]))[:10]
        for key, g in sorted_buildings:
            names = g["건물명"].dropna()
            building_name = names.mode().iloc[0] if len(names.mode()) > 0 else None
            
            addresses = g["도로명주소"].dropna()
            address = addresses.iloc[0] if len(addresses) > 0 else None
            
            top_cats = {
                name: int(cnt)
                for name, cnt in g["상권업종소분류명"].value_counts().head(5).items()
            }
            
            buildings_by_id.append({
                "building": building_name,
                "address": address,
                "stores": len(g),
                "share_pct": round(len(g) / n * 100, 1),
                "top_categories": top_cats
            })
        
        named = s.dropna(subset=["건물명"]).groupby("건물명").size().sort_values(ascending=False).head(10)
        buildings_by_name = [
            {"building": name, "stores": int(cnt), "share_pct": round(cnt / n * 100, 1)}
            for name, cnt in named.items()
        ]
        
        lon_vals = pd.to_numeric(s["경도"], errors="coerce")
        lat_vals = pd.to_numeric(s["위도"], errors="coerce")
        center = {
            "lon": round(float(lon_vals.mean()), 6) if lon_vals.notna().any() else None,
            "lat": round(float(lat_vals.mean()), 6) if lat_vals.notna().any() else None
        }
        
        out[code] = {
            "시군구": s["시군구명"].iloc[0],
            "행정동": s["행정동명"].iloc[0],
            "total_stores": n,
            "center": center,
            "top_subcategories": top_subcategories,
            "major_categories": major_categories,
            "group_breakdown": groups,
            "buildings_by_id": buildings_by_id,
            "buildings_by_name": buildings_by_name,
        }
    
    print()
    return out


def main():
    if len(sys.argv) < 2:
        print("사용법: python build_dong_details.py <원본 csv> [출력 json]")
        print("예시: python build_dong_details.py data/raw/서울_202609.csv")
        sys.exit(1)
    
    csv_path = sys.argv[1]
    output_path = sys.argv[2] if len(sys.argv) > 2 else str(DATA_DIR / "dong_details.json")
    
    if not Path(csv_path).exists():
        print(f"오류: CSV 파일을 찾을 수 없습니다: {csv_path}")
        sys.exit(1)
    
    data = build(csv_path)
    
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    
    file_size = Path(output_path).stat().st_size / 1024 / 1024
    print(f"행정동 {len(data)}개 → {output_path} ({file_size:.2f} MB)")
    
    if "11710631" in data:
        garak1 = data["11710631"]
        print("\n[검증] 가락1동(11710631) 건물 상위:")
        for b in garak1["buildings_by_name"][:3]:
            print(f"  - {b['building']}: {b['stores']}곳 ({b['share_pct']}%)")


if __name__ == "__main__":
    main()
