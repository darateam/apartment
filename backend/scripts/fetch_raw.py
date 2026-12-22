"""
공공데이터포털 소상공인시장진흥공단_상가(상권)정보 CSV 다운로드

출처: https://www.data.go.kr/data/15083033/fileData.do
분기 갱신, 시도별 CSV 제공

사용: python fetch_raw.py [시도명]
기본값: 서울

주의: 공공데이터포털은 활용신청이 필요할 수 있음.
      자동 다운로드 실패 시 직접 다운로드 필요.
"""
import os
import sys
import re
import json
from pathlib import Path
from datetime import datetime

try:
    import requests
    from bs4 import BeautifulSoup
except ImportError:
    print("필요한 패키지 설치: pip install requests beautifulsoup4")
    sys.exit(1)

SCRIPT_DIR = Path(__file__).resolve().parent
RAW_DIR = SCRIPT_DIR.parent / "data" / "raw"
RAW_DIR.mkdir(parents=True, exist_ok=True)

DATA_GO_KR_URL = "https://www.data.go.kr/data/15083033/fileData.do"


def fetch_raw(sido: str = "서울") -> dict:
    """
    공공데이터포털에서 상가정보 CSV 다운로드 시도
    
    Returns:
        dict: {"success": bool, "file_path": str, "yearmonth": str, "message": str}
    """
    print(f"공공데이터포털 접속 중... ({DATA_GO_KR_URL})")
    
    try:
        session = requests.Session()
        session.headers.update({
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
        })
        
        resp = session.get(DATA_GO_KR_URL, timeout=30)
        resp.raise_for_status()
        
        soup = BeautifulSoup(resp.text, "html.parser")
        
        download_links = soup.find_all("a", href=True)
        csv_link = None
        yearmonth = None
        
        for link in download_links:
            href = link.get("href", "")
            text = link.get_text()
            
            if sido in text and (".csv" in href.lower() or "download" in href.lower()):
                csv_link = href
                match = re.search(r"(\d{6})", text + href)
                if match:
                    yearmonth = match.group(1)
                break
        
        if not csv_link:
            return {
                "success": False,
                "file_path": None,
                "yearmonth": None,
                "message": f"""
자동 다운로드 실패: 공공데이터포털에서 직접 다운로드가 필요합니다.

1. {DATA_GO_KR_URL} 접속
2. 로그인 (필요 시 회원가입)
3. 활용신청 (필요 시)
4. '{sido}' CSV 파일 다운로드
5. 다운로드한 파일을 다음 경로에 저장:
   {RAW_DIR}/

파일명 예시: 소상공인시장진흥공단_상가_상권_정보_서울_202609.csv
"""
            }
        
        if not csv_link.startswith("http"):
            csv_link = "https://www.data.go.kr" + csv_link
        
        print(f"CSV 다운로드 중: {csv_link}")
        csv_resp = session.get(csv_link, timeout=120, stream=True)
        
        if csv_resp.status_code == 403 or "login" in csv_resp.url.lower():
            return {
                "success": False,
                "file_path": None,
                "yearmonth": yearmonth,
                "message": f"""
로그인 또는 활용신청이 필요합니다.

1. {DATA_GO_KR_URL} 접속
2. 로그인
3. 활용신청 (필요 시)
4. '{sido}' CSV 파일 다운로드
5. 다운로드한 파일을 다음 경로에 저장:
   {RAW_DIR}/
"""
            }
        
        csv_resp.raise_for_status()
        
        if not yearmonth:
            yearmonth = datetime.now().strftime("%Y%m")
        
        filename = f"소상공인시장진흥공단_상가_상권_정보_{sido}_{yearmonth}.csv"
        file_path = RAW_DIR / filename
        
        with open(file_path, "wb") as f:
            for chunk in csv_resp.iter_content(chunk_size=8192):
                f.write(chunk)
        
        return {
            "success": True,
            "file_path": str(file_path),
            "yearmonth": yearmonth,
            "message": f"다운로드 완료: {file_path}"
        }
        
    except requests.exceptions.RequestException as e:
        return {
            "success": False,
            "file_path": None,
            "yearmonth": None,
            "message": f"""
네트워크 오류: {e}

공공데이터포털에서 직접 다운로드해주세요:
1. {DATA_GO_KR_URL} 접속
2. '{sido}' CSV 파일 다운로드
3. 다운로드한 파일을 다음 경로에 저장:
   {RAW_DIR}/
"""
        }


def find_latest_raw(sido: str = "서울") -> tuple[Path | None, str | None]:
    """raw 폴더에서 가장 최신 CSV 파일 찾기"""
    pattern = re.compile(rf".*{sido}.*(\d{{6}})\.csv$", re.IGNORECASE)
    
    latest_file = None
    latest_ym = None
    
    for f in RAW_DIR.glob("*.csv"):
        match = pattern.match(f.name)
        if match:
            ym = match.group(1)
            if latest_ym is None or ym > latest_ym:
                latest_ym = ym
                latest_file = f
    
    return latest_file, latest_ym


def main():
    sido = sys.argv[1] if len(sys.argv) > 1 else "서울"
    
    print(f"=== 상가정보 CSV 다운로드 ({sido}) ===\n")
    
    result = fetch_raw(sido)
    
    print(result["message"])
    
    if result["success"]:
        meta = {
            "sido": sido,
            "yearmonth": result["yearmonth"],
            "file_path": result["file_path"],
            "downloaded_at": datetime.now().isoformat()
        }
        meta_path = RAW_DIR / "fetch_meta.json"
        with open(meta_path, "w", encoding="utf-8") as f:
            json.dump(meta, f, ensure_ascii=False, indent=2)
        print(f"메타 정보 저장: {meta_path}")
    else:
        existing, ym = find_latest_raw(sido)
        if existing:
            print(f"\n기존 파일 발견: {existing} (기준 연월: {ym})")
        else:
            print(f"\n기존 파일 없음. 위 안내에 따라 직접 다운로드해주세요.")
    
    return 0 if result["success"] else 1


if __name__ == "__main__":
    sys.exit(main())
