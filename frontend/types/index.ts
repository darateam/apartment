export interface Dong {
  행정동코드: string
  시군구: string
  행정동: string
  업소수: number
  "가족 업종 업소수": number
  "생활 업종 업소수": number
  "1인 업종 업소수": number
  "오피스 업종 업소수": number
  "건강 업종 업소수": number
  가족지수: number
  생활지수: number
  "1인지수": number
  오피스지수: number
  건강지수: number
  "음식업 비중": number
  "주점 비중": number
  "부동산중개 비중": number
  "카페 비중": number
  "숙박 비중": number
  대표특징: string
  보조특징: string
  "대표특징 강도": number
  "보조특징 강도": number
  "대표특징 강도 해석": string
  "보조특징 강도 해석": string
  세대수?: number
}

export interface Cluster {
  name: string
  dong_count: number
  store_sum: number
  median_index: {
    가족지수: number
    생활지수: number
    "1인지수": number
    오피스지수: number
    건강지수: number
  }
  median_external: {
    "음식업 비중": number
    "주점 비중": number
    "부동산중개 비중": number
    "카페 비중": number
    "숙박 비중": number
  }
  median_stores_per_dong: number
  mixed_dongs: number
  clear_dongs: number
  top_gu: Record<string, number>
  top_dongs: string[]
  sub_feature_counts: Record<string, number>
}

export interface KComparison {
  k: number
  silhouette: number
  davies_bouldin: number
  stability_ari: number
  min_cluster_size: number
  weakest_cluster_silhouette: number
  distinct_pairs: string
  mixed_dongs: number
}

export interface AnalysisSummary {
  total_dongs: number
  clustered_dongs: number
  small_dongs: number
  k: number
}

export const CLUSTER_COLORS: Record<string, string> = {
  '가족 주거': '#4CAF50',
  '생활 주거': '#2196F3',
  '1인·청년 주거': '#9C27B0',
  '오피스 상권': '#FF9800',
  '혼합 상권': '#607D8B',
  '소규모(제외)': '#E91E63',
}

export const CLUSTER_DESCRIPTIONS: Record<string, string> = {
  '가족 주거': '아이 키우는 동네',
  '생활 주거': '오래 산 사람들의 동네',
  '1인·청년 주거': '대학가·고시촌',
  '오피스 상권': '업무지구',
  '혼합 상권': '번화가와 그 주변',
}
