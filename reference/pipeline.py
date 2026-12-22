"""
상권 군집 분석 파이프라인 (참조 구현)
입력: 소상공인시장진흥공단 상가(상권)정보 CSV (시도 단위, UTF-8)
출력: out/ 폴더에 JSON 4종
  - dongs.json          행정동별 지표·군집·강도
  - clusters.json       군집 프로필
  - k_comparison.json   k=3~7 비교 지표
  - validation.json     군집 간 차이 검정 결과
사용: python pipeline.py <csv경로> <출력폴더> [--k 5]
이 코드는 분석 단계에서 엑셀 결과를 만든 로직을 그대로 옮긴 것이다. 숫자가 엑셀과 같아야 한다.
"""
import sys, json, itertools, argparse, os
import numpy as np, pandas as pd
from sklearn.preprocessing import StandardScaler
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_samples, silhouette_score, davies_bouldin_score, adjusted_rand_score
from scipy import stats

# ---------------------------------------------------------------- 설정
SEED = 0
N_INIT = 50
MIN_STORES = 150            # 해당 동의 총 업소 수가 이 값 미만이면 '소규모(제외)'
K_CANDIDATES = [3, 4, 5, 6, 7]
BOOTSTRAP = 40              # 안정성(ARI) 부트스트랩 횟수

# 업종군 정의: 상권업종소분류명 기준 (오피스만 대분류 기준)
GROUPS = {
    "가족": ["입시·교과학원", "미술학원", "음악학원", "태권도/무술학원", "내과/소아과 의원", "유아용 의류 소매업", "장난감 소매업"],
    "생활": ["슈퍼마켓", "세탁소", "미용실", "반찬/식료품 소매업", "정육점", "채소/과일 소매업"],
    "1인": ["기숙사/고시원", "셀프 빨래방", "편의점", "독서실/스터디 카페"],
    "건강": ["요가/필라테스 학원", "헬스장", "건강보조식품 소매업", "약국", "체형/비만 관리"],
}
OFFICE_MAJOR = "과학·기술"; OFFICE_EXCLUDE = ["동물병원"]
KEYS = ["가족", "생활", "1인", "오피스", "건강"]
IDX = [k + "지수" for k in KEYS]

# 군집 이름 붙이기 규칙 (k=5 기준. k가 바뀌면 name_clusters를 다시 검토할 것)
def name_clusters(prof: pd.DataFrame) -> dict:
    """prof: 군집별 지수 중앙값 (index=군집번호, columns=IDX)"""
    name = {}
    name[prof["오피스지수"].idxmax()] = "오피스 상권"
    name[prof["1인지수"].idxmax()] = "1인·청년 주거"
    name[prof["가족지수"].idxmax()] = "가족 주거"
    rest = [c for c in prof.index if c not in name]
    rest = sorted(rest, key=lambda c: prof.loc[c, "생활지수"], reverse=True)
    if rest: name[rest[0]] = "생활 주거"
    for c in rest[1:]: name[c] = "혼합 상권" if len(rest) == 2 else f"혼합 상권 {rest.index(c)}"
    return name

# 강도 해석 구간 (화면에 숫자와 함께 말로 보여 줄 때 사용)
MAIN_LEVELS = [(0.45, "매우 뚜렷"), (0.30, "뚜렷"), (0.15, "보통"), (0.05, "약함"), (-9, "혼재")]
SUB_LEVELS = [(0.90, "매우 강함"), (0.75, "강함"), (0.60, "보통"), (0.45, "약함"), (-9, "매우 약함")]
def level(x, table):
    for th, lab in table:
        if x >= th: return lab

# ---------------------------------------------------------------- 1. 적재
def load(csv_path):
    use = ["시군구명", "행정동명", "행정동코드", "상권업종대분류명", "상권업종중분류명", "상권업종소분류명", "상가업소번호"]
    df = pd.read_csv(csv_path, dtype=str, usecols=use)   # 반드시 문자형: 코드 앞자리 0 보존
    df["상권업종중분류명"] = df["상권업종중분류명"].str.strip()
    return df

# ---------------------------------------------------------------- 2. 행정동 지표
def dong_metrics(df):
    sub, maj = df["상권업종소분류명"], df["상권업종대분류명"]
    flag = {k: sub.isin(v) for k, v in GROUPS.items()}
    flag["오피스"] = (maj == OFFICE_MAJOR) & (~sub.isin(OFFICE_EXCLUDE))
    g = df.groupby("행정동코드")
    t = pd.DataFrame({"시군구": g["시군구명"].first(), "행정동": g["행정동명"].first(), "업소수": g.size()})
    for k in KEYS:
        t[k + " 업종 업소수"] = flag[k].groupby(df["행정동코드"]).sum().astype(int)
    total = len(df)
    for k in KEYS:
        seoul_share = flag[k].sum() / total                      # 서울(시도) 전체 비중
        t[k + "지수"] = (t[k + " 업종 업소수"] / t["업소수"]) / seoul_share
    return t.reset_index()

# 외부 검증용 지표 (군집에 쓰지 않음)
def external_metrics(df):
    g = df.groupby("행정동코드"); n = g.size()
    def share(mask): return (df[mask].groupby("행정동코드").size().reindex(n.index).fillna(0) / n * 100)
    return pd.DataFrame({
        "음식업 비중": share(df["상권업종대분류명"] == "음식"),
        "주점 비중": share(df["상권업종중분류명"] == "주점"),
        "부동산중개 비중": share(df["상권업종소분류명"] == "부동산 중개/대리업"),
        "카페 비중": share(df["상권업종소분류명"] == "카페"),
        "숙박 비중": share(df["상권업종대분류명"] == "숙박"),
    }).reset_index()

# ---------------------------------------------------------------- 3. 군집
def features(t):
    return StandardScaler().fit_transform(np.log1p(t[IDX].values))   # log1p → 표준화

def compare_k(X, t):
    rows = []
    for k in K_CANDIDATES:
        km = KMeans(k, n_init=N_INIT, random_state=SEED).fit(X); l = km.labels_
        sil = silhouette_samples(X, l)
        rng = np.random.default_rng(1); ari = []
        for b in range(BOOTSTRAP):
            idx = rng.choice(len(X), len(X), replace=True)
            ari.append(adjusted_rand_score(l, KMeans(k, n_init=10, random_state=b).fit(X[idx]).predict(X)))
        good = 0; pairs = list(itertools.combinations(range(k), 2))
        for a, b2 in pairs:
            cnt = 0
            for c in IDX:
                x, y = t.loc[l == a, c], t.loc[l == b2, c]
                U, p = stats.mannwhitneyu(x, y); r = abs(1 - 2 * U / (len(x) * len(y)))
                if p * len(pairs) * len(IDX) < 0.05 and r >= 0.5: cnt += 1
            good += cnt >= 2
        rows.append({"k": k, "silhouette": round(silhouette_score(X, l), 3), "davies_bouldin": round(davies_bouldin_score(X, l), 3),
                     "stability_ari": round(float(np.mean(ari)), 3), "min_cluster_size": int(np.bincount(l).min()),
                     "weakest_cluster_silhouette": round(min(sil[l == c].mean() for c in range(k)), 3),
                     "distinct_pairs": f"{good}/{len(pairs)}", "mixed_dongs": int((sil < 0.05).sum())})
    return rows

def cluster(X, t, k):
    km = KMeans(k, n_init=N_INIT, random_state=SEED).fit(X); l = km.labels_
    prof = t.assign(c=l).groupby("c")[IDX].median()
    name = name_clusters(prof)
    D = km.transform(X); order = np.argsort(D, axis=1); Ds = np.sort(D, axis=1)
    t = t.copy()
    t["대표특징"] = [name[c] for c in l]
    t["보조특징"] = [name[o[1]] for o in order]
    t["대표특징 강도"] = silhouette_samples(X, l).round(3)           # 실루엣 (-1~1)
    t["보조특징 강도"] = (Ds[:, 0] / Ds[:, 1]).round(3)              # 거리 비율 (0~1)
    t["대표특징 강도 해석"] = t["대표특징 강도"].map(lambda x: level(x, MAIN_LEVELS))
    t["보조특징 강도 해석"] = t["보조특징 강도"].map(lambda x: level(x, SUB_LEVELS))
    return t, name

# ---------------------------------------------------------------- 4. 검증
def validate(t, cols):
    names = sorted(t["대표특징"].unique()); n = len(t); k = len(names); out = []
    for c in cols:
        grp = [t.loc[t["대표특징"] == nm, c].values for nm in names]
        H, p = stats.kruskal(*grp); eps = (H - k + 1) / (n - k)
        out.append({"metric": c, "H": round(H, 1), "p": float(p), "epsilon_sq": round(eps, 3),
                    "medians": {nm: round(float(np.median(g)), 2) for nm, g in zip(names, grp)}})
    return out

# ---------------------------------------------------------------- 실행
def main():
    ap = argparse.ArgumentParser(); ap.add_argument("csv"); ap.add_argument("out"); ap.add_argument("--k", type=int, default=5)
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True)
    df = load(a.csv)
    t_all = dong_metrics(df).merge(external_metrics(df), on="행정동코드", how="left")
    small = t_all["업소수"] < MIN_STORES
    # 행 순서가 바뀌면 KMeans 초기값이 달라져 결과가 미세하게 바뀐다. 시군구·행정동 가나다순으로 고정.
    t = t_all[~small].sort_values(["시군구", "행정동"]).reset_index(drop=True)
    X = features(t)
    kcmp = compare_k(X, t)
    t, name = cluster(X, t, a.k)
    ext = ["음식업 비중", "주점 비중", "부동산중개 비중", "카페 비중", "숙박 비중", "업소수"]
    val = {"clustering_vars": validate(t, IDX), "external_vars": validate(t, ext)}
    smalldf = t_all[small].assign(대표특징="소규모(제외)")
    dongs = pd.concat([t, smalldf], ignore_index=True)
    prof = []
    for nm, g in t.groupby("대표특징"):
        prof.append({"name": nm, "dong_count": len(g), "store_sum": int(g["업소수"].sum()),
                     "median_index": {c: round(float(g[c].median()), 2) for c in IDX},
                     "median_external": {c: round(float(g[c].median()), 2) for c in ext[:-1]},
                     "median_stores_per_dong": float(g["업소수"].median()),
                     "mixed_dongs": int((g["대표특징 강도"] < 0.05).sum()),
                     "clear_dongs": int((g["대표특징 강도"] >= 0.30).sum()),
                     "top_gu": g["시군구"].value_counts().head(6).to_dict(),
                     "top_dongs": g.sort_values("업소수", ascending=False)["행정동"].head(6).tolist(),
                     "sub_feature_counts": g["보조특징"].value_counts().to_dict()})
    w = lambda f, o: json.dump(o, open(os.path.join(a.out, f), "w", encoding="utf-8"), ensure_ascii=False, indent=1, default=lambda x: x.item() if hasattr(x, "item") else str(x))
    w("dongs.json", json.loads(dongs.round(4).to_json(orient="records", force_ascii=False)))
    w("clusters.json", prof); w("k_comparison.json", kcmp); w("validation.json", val)
    print(f"동 {len(dongs)}개 (군집 {len(t)}, 소규모 {small.sum()}), 군집 {a.k}개 → {a.out}")

if __name__ == "__main__":
    main()
