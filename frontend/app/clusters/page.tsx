'use client'

import { useEffect, useState } from 'react'
import { Cluster, CLUSTER_COLORS } from '@/types'

const CLUSTER_DESCRIPTIONS: Record<string, string> = {
  '1인·청년 주거': '원룸, 고시원, 오피스텔이 밀집한 1인 가구 중심 거주지역. 대학가, 역세권에 많다.',
  '가족 주거': '아파트 단지, 초등학교가 많은 가족 중심 주거지역. 학원, 소아과, 키즈카페 수요가 높다.',
  '생활 주거': '다세대·빌라 중심의 서민 주거지역. 슈퍼, 세탁소, 미용실 등 생활밀착 업종이 많다.',
  '오피스 상권': '사무실, 빌딩이 밀집한 업무지구. 점심 수요가 높고, 저녁·주말에는 유동인구가 줄어든다.',
  '혼합 상권': '주거와 상업이 혼합된 복합 상권. 다양한 업종이 공존하며 유동인구가 고르게 분포한다.'
}

const CLUSTER_STRATEGY: Record<string, string[]> = {
  '1인·청년 주거': [
    '소용량·저가 제품 구성',
    '온라인/앱 주문 연동 필수',
    '야간·주말 배달 대응',
    '1인 건강 관리 메시지 강조'
  ],
  '가족 주거': [
    '가족 패키지·묶음 상품',
    '아이 건강 관련 제품 강조',
    '오전 방문 시간대 집중',
    '단지 커뮤니티 연계 마케팅'
  ],
  '생활 주거': [
    '가성비·실속 제품 구성',
    '생활 편의점·슈퍼 연계',
    '경로당·주민센터 접점 활용',
    '지역 밀착형 FM 활동'
  ],
  '오피스 상권': [
    '점심시간 집중 영업',
    '사무실 단체 구독 제안',
    'B2B 거래처 발굴',
    '피로회복·에너지 제품 강조'
  ],
  '혼합 상권': [
    '시간대별 타깃 차별화',
    '주거+상업 복합 접근',
    '유동인구 동선 분석 필수',
    '다양한 채널 병행 운영'
  ]
}

function BarChart({ cluster }: { cluster: Cluster }) {
  const labels = ['가족', '생활', '1인', '오피스', '건강']
  const idx = cluster.median_index as Record<string, number> | undefined
  const values = idx ? [
    idx['가족지수'] || 0, idx['생활지수'] || 0, idx['1인지수'] || 0,
    idx['오피스지수'] || 0, idx['건강지수'] || 0
  ] : [0, 0, 0, 0, 0]
  const maxValue = 3
  const color = CLUSTER_COLORS[cluster.name] || '#607D8B'
  
  return (
    <div className="space-y-2">
      {labels.map((label, i) => {
        const val = values[i]
        const width = Math.min((val / maxValue) * 100, 100)
        const isHigh = val >= 1.5
        const isLow = val <= 0.5
        return (
          <div key={label} className="flex items-center gap-2">
            <span className="w-12 text-xs text-gray-600 text-right">{label}</span>
            <div className="flex-1 h-5 bg-gray-100 rounded-full overflow-hidden relative">
              <div 
                className="h-full rounded-full transition-all"
                style={{ width: `${width}%`, backgroundColor: color }}
              />
              <div className="absolute left-1/3 top-0 bottom-0 w-px bg-gray-300" title="평균(1)" />
            </div>
            <span className={`w-10 text-xs font-semibold text-right ${isHigh ? 'text-blue-600' : isLow ? 'text-red-500' : 'text-gray-700'}`}>
              {val.toFixed(2)}
            </span>
          </div>
        )
      })}
      <p className="text-[10px] text-gray-400 text-center mt-1">세로선 = 서울 평균(1.0)</p>
    </div>
  )
}

export default function ClustersPage() {
  const [clusters, setClusters] = useState<Cluster[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedCluster, setSelectedCluster] = useState<string | null>(null)

  useEffect(() => {
    async function loadData() {
      try {
        await fetch('/api/sample')
        const res = await fetch('/api/results/sample/clusters')
        setClusters(await res.json())
      } catch (err) {
        console.error('데이터 로드 실패:', err)
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [])

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div></div>
  }

  const totalDongs = clusters.reduce((sum, c) => sum + c.dong_count, 0)
  const totalStores = clusters.reduce((sum, c) => sum + c.store_sum, 0)

  return (
    <div className="space-y-6">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">서울시 상권 군집 분석</h1>
        <p className="text-gray-600">소상공인시장진흥공단 상가정보 기반 행정동별 상권 성격을 5개 군집으로 분류</p>
        <div className="flex justify-center gap-6 mt-4 text-sm text-gray-500">
          <span>총 <strong className="text-gray-900">{totalDongs}</strong>개 동</span>
          <span>총 <strong className="text-gray-900">{totalStores.toLocaleString()}</strong>개 업소</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {clusters.map(cluster => (
          <div 
            key={cluster.name} 
            className={`bg-white rounded-xl shadow-lg overflow-hidden cursor-pointer transition-all hover:shadow-xl ${selectedCluster === cluster.name ? 'ring-2 ring-offset-2' : ''}`}
            style={{ '--tw-ring-color': CLUSTER_COLORS[cluster.name] } as React.CSSProperties}
            onClick={() => setSelectedCluster(selectedCluster === cluster.name ? null : cluster.name)}
          >
            <div className="p-4" style={{ backgroundColor: CLUSTER_COLORS[cluster.name] }}>
              <h2 className="text-xl font-bold text-white">{cluster.name}</h2>
              <p className="text-white/80 text-sm mt-1">{cluster.dong_count}개 동 · {cluster.store_sum.toLocaleString()}개 업소</p>
            </div>
            
            <div className="p-4">
              <p className="text-gray-600 text-sm mb-4">{CLUSTER_DESCRIPTIONS[cluster.name]}</p>
              
              <div className="mb-4 px-2">
                <BarChart cluster={cluster} />
              </div>

              <div className="space-y-3">
                <div>
                  <h4 className="text-xs font-semibold text-gray-500 mb-1">주요 지역</h4>
                  <div className="flex flex-wrap gap-1">
                    {Object.entries(cluster.top_gu || {}).slice(0, 3).map(([gu, count]) => (
                      <span key={gu} className="px-2 py-0.5 bg-gray-100 rounded text-xs">{gu} ({count})</span>
                    ))}
                  </div>
                </div>
                
                <div>
                  <h4 className="text-xs font-semibold text-gray-500 mb-1">대표 동</h4>
                  <div className="flex flex-wrap gap-1">
                    {(cluster.top_dongs || []).slice(0, 4).map(dong => (
                      <span key={dong} className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs">{dong}</span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {selectedCluster === cluster.name && (
              <div className="p-4 bg-gray-50 border-t space-y-4">
                {/* 핵심 지표 */}
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-2">📊 핵심 지표</h4>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="bg-white p-2 rounded text-center">
                      <span className="text-gray-500 block">동 수</span>
                      <p className="font-bold text-lg" style={{ color: CLUSTER_COLORS[cluster.name] }}>{cluster.dong_count}</p>
                    </div>
                    <div className="bg-white p-2 rounded text-center">
                      <span className="text-gray-500 block">총 업소</span>
                      <p className="font-bold text-lg" style={{ color: CLUSTER_COLORS[cluster.name] }}>{cluster.store_sum.toLocaleString()}</p>
                    </div>
                    <div className="bg-white p-2 rounded text-center">
                      <span className="text-gray-500 block">동당 업소</span>
                      <p className="font-bold text-lg" style={{ color: CLUSTER_COLORS[cluster.name] }}>{cluster.median_stores_per_dong?.toLocaleString() || Math.round(cluster.store_sum / cluster.dong_count).toLocaleString()}</p>
                    </div>
                  </div>
                </div>

                {/* 중앙값 지수 */}
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-2">📈 중앙값 지수 (1 = 서울 평균)</h4>
                  <div className="grid grid-cols-5 gap-1 text-xs">
                    {cluster.median_index && Object.entries(cluster.median_index).map(([key, val]) => (
                      <div key={key} className="bg-white p-2 rounded text-center">
                        <span className="text-gray-500 block text-[10px]">{key.replace('지수', '')}</span>
                        <p className={`font-bold ${Number(val) >= 1.5 ? 'text-blue-600' : Number(val) <= 0.5 ? 'text-red-500' : 'text-gray-700'}`}>
                          {Number(val).toFixed(2)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 업종 비중 */}
                {cluster.median_external && (
                  <div>
                    <h4 className="text-sm font-semibold text-gray-700 mb-2">🏪 업종 비중 (중앙값 %)</h4>
                    <div className="grid grid-cols-5 gap-1 text-xs">
                      {Object.entries(cluster.median_external).map(([key, val]) => (
                        <div key={key} className="bg-white p-2 rounded text-center">
                          <span className="text-gray-500 block text-[10px]">{key.replace(' 비중', '')}</span>
                          <p className="font-bold text-gray-700">{Number(val).toFixed(1)}%</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 군집 순수도 */}
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-2">🎯 군집 순수도</h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-white p-2 rounded">
                      <span className="text-gray-500">뚜렷한 특징 동</span>
                      <p className="font-semibold">{cluster.clear_dongs || 0}개 ({((cluster.clear_dongs || 0) / cluster.dong_count * 100).toFixed(0)}%)</p>
                    </div>
                    <div className="bg-white p-2 rounded">
                      <span className="text-gray-500">혼합 특징 동</span>
                      <p className="font-semibold">{cluster.mixed_dongs || 0}개 ({((cluster.mixed_dongs || 0) / cluster.dong_count * 100).toFixed(0)}%)</p>
                    </div>
                  </div>
                </div>

                {/* 보조특징 분포 */}
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-2">🔀 보조특징 분포</h4>
                  <div className="flex flex-wrap gap-1">
                    {Object.entries(cluster.sub_feature_counts || {}).map(([feature, count]) => (
                      <span key={feature} className="px-2 py-1 rounded text-xs text-white" style={{ backgroundColor: CLUSTER_COLORS[feature] || '#607D8B' }}>
                        {feature} ({count}개, {(Number(count) / cluster.dong_count * 100).toFixed(0)}%)
                      </span>
                    ))}
                  </div>
                </div>

                {/* HY 전략 포인트 */}
                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-2">💡 HY 전략 포인트</h4>
                  <ul className="space-y-1">
                    {(CLUSTER_STRATEGY[cluster.name] || []).map((tip, i) => (
                      <li key={i} className="text-sm text-gray-600 flex items-start gap-2">
                        <span className="text-blue-500">•</span>
                        {tip}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="bg-white rounded-lg shadow p-6 mt-8">
        <h2 className="text-xl font-bold text-gray-900 mb-4">군집 분류 방법론</h2>
        <div className="prose prose-sm max-w-none text-gray-600">
          <p>
            소상공인시장진흥공단의 상가(상권)정보 약 55만 건을 행정동별로 집계하고, 
            업종별 비중을 5개 소비자 유형(가족, 생활, 1인, 오피스, 건강)으로 그룹화하여 지수를 산출했습니다.
          </p>
          <p className="mt-2">
            K-평균 군집화(K=5)를 적용하여 유사한 상권 성격을 가진 행정동을 분류하고, 
            각 군집의 중앙값 지수와 업종 비중을 기준으로 군집명을 부여했습니다.
          </p>
          <p className="mt-2">
            <strong>지수 1 = 서울시 평균</strong>입니다. 지수가 2이면 평균의 2배, 0.5이면 절반 수준입니다.
          </p>
        </div>
      </div>
    </div>
  )
}
