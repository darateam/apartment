"""
데이터 갱신 통합 명령

원본 CSV → dong_details.json → 분석 파이프라인 → 프론트엔드 데이터

사용:
  python refresh_all.py                     # raw/에서 가장 최신 CSV 사용
  python refresh_all.py <csv경로>           # 지정한 CSV 사용
  python refresh_all.py --fetch             # 공공데이터포털에서 다운로드 시도 후 진행

순서:
  1. fetch_raw (--fetch 옵션 시)
  2. build_dong_details: 원본 CSV → backend/data/dong_details.json
  3. pipeline: 원본 CSV → frontend/data/*.json (dongs, clusters, k_comparison, validation)
"""
import sys
import os
import re
import json
import shutil
import subprocess
from pathlib import Path
from datetime import datetime

SCRIPT_DIR = Path(__file__).resolve().parent
BACKEND_DIR = SCRIPT_DIR.parent
PROJECT_DIR = BACKEND_DIR.parent
FRONTEND_DIR = PROJECT_DIR / "frontend"
RAW_DIR = BACKEND_DIR / "data" / "raw"
REFERENCE_DIR = PROJECT_DIR / "reference"


def find_latest_csv(sido: str = "서울") -> Path | None:
    """raw 폴더에서 가장 최신 CSV 찾기"""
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
    
    return latest_file


def run_step(name: str, cmd: list[str], cwd: Path = None) -> bool:
    """단계 실행"""
    print(f"\n{'='*60}")
    print(f"[{name}]")
    print(f"명령: {' '.join(cmd)}")
    print(f"{'='*60}")
    
    result = subprocess.run(cmd, cwd=cwd or SCRIPT_DIR)
    
    if result.returncode != 0:
        print(f"\n❌ {name} 실패 (exit code: {result.returncode})")
        return False
    
    print(f"\n✓ {name} 완료")
    return True


def main():
    args = sys.argv[1:]
    do_fetch = "--fetch" in args
    csv_path = None
    
    for arg in args:
        if arg != "--fetch" and arg.endswith(".csv"):
            csv_path = Path(arg)
            break
    
    print("=" * 60)
    print("데이터 갱신 시작")
    print(f"시각: {datetime.now().isoformat()}")
    print("=" * 60)
    
    if do_fetch:
        print("\n[1/4] 원본 CSV 다운로드 시도...")
        if not run_step("fetch_raw", [sys.executable, "fetch_raw.py"]):
            print("\n자동 다운로드 실패. 직접 다운로드 후 다시 실행하세요.")
            return 1
    
    if csv_path is None:
        csv_path = find_latest_csv()
        if csv_path is None:
            print(f"\n❌ CSV 파일을 찾을 수 없습니다.")
            print(f"   raw 폴더: {RAW_DIR}")
            print(f"\n다음 중 하나를 실행하세요:")
            print(f"  python refresh_all.py --fetch")
            print(f"  python refresh_all.py <csv경로>")
            return 1
    
    if not csv_path.exists():
        print(f"\n❌ CSV 파일을 찾을 수 없습니다: {csv_path}")
        return 1
    
    ym_match = re.search(r"(\d{6})", csv_path.name)
    yearmonth = ym_match.group(1) if ym_match else datetime.now().strftime("%Y%m")
    
    print(f"\n원본 CSV: {csv_path}")
    print(f"기준 연월: {yearmonth}")
    
    dong_details_path = BACKEND_DIR / "data" / "dong_details.json"
    if not run_step(
        "build_dong_details",
        [sys.executable, "build_dong_details.py", str(csv_path), str(dong_details_path)]
    ):
        return 1
    
    pipeline_script = REFERENCE_DIR / "pipeline.py"
    frontend_data = FRONTEND_DIR / "data"
    
    if pipeline_script.exists():
        if not run_step(
            "pipeline",
            [sys.executable, str(pipeline_script), str(csv_path), str(frontend_data)],
            cwd=REFERENCE_DIR
        ):
            return 1
    else:
        print(f"\n⚠ 파이프라인 스크립트 없음: {pipeline_script}")
        print("  분석 결과 갱신을 건너뜁니다.")
    
    meta = {
        "yearmonth": yearmonth,
        "csv_path": str(csv_path),
        "dong_details_path": str(dong_details_path),
        "refreshed_at": datetime.now().isoformat()
    }
    
    meta_path = BACKEND_DIR / "data" / "refresh_meta.json"
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
    
    print("\n" + "=" * 60)
    print("✓ 데이터 갱신 완료")
    print(f"  기준 연월: {yearmonth}")
    print(f"  dong_details: {dong_details_path}")
    print(f"  메타 정보: {meta_path}")
    print("=" * 60)
    
    return 0


if __name__ == "__main__":
    sys.exit(main())
