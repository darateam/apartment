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
  const labels = ['가족 지수', '생활 지수', '1인 지수', '오피스 지수', '건강 지수']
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

interface DongData {
  행정동코드: string
  시군구: string
  행정동: string
  업소수: number
  대표특징: string
  보조특징: string
  가족지수: number
  생활지수: number
  '1인지수': number
  오피스지수: number
  건강지수: number
}

interface KComparison {
  k: number
  silhouette: number
  davies_bouldin: number
  stability_ari: number
  min_cluster_size: number
  weakest_cluster_silhouette: number
  distinct_pairs: string
}

export default function ClustersPage() {
  const [clusters, setClusters] = useState<Cluster[]>([])
  const [dongs, setDongs] = useState<DongData[]>([])
  const [kComparison, setKComparison] = useState<KComparison[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedCluster, setSelectedCluster] = useState<string | null>(null)

  useEffect(() => {
    async function loadData() {
      try {
        await fetch('/api/sample')
        const [clustersRes, dongsRes, kRes] = await Promise.all([
          fetch('/api/results/sample/clusters'),
          fetch('/api/results/sample/dongs'),
          fetch('/api/results/sample/k_comparison')
        ])
        setClusters(await clustersRes.json())
        setDongs(await dongsRes.json())
        try { setKComparison(await kRes.json()) } catch {}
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
    <div className="min-h-screen bg-gray-50">
      <main className="p-6 space-y-6">
        <div className="flex justify-center gap-6 text-sm text-gray-500 mb-4">
          <span>총 <strong className="text-gray-900">{totalDongs}</strong>개 동</span>
          <span>총 <strong className="text-gray-900">{totalStores.toLocaleString()}</strong>개 업소</span>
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

      {/* 분석 방법론 */}
      <div className="bg-white rounded-lg shadow p-6 mt-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">분석 방법론</h2>
        
        {/* 0. 상권분석 방법 (AI) */}
        <div className="mb-8 p-4 bg-gradient-to-r from-purple-50 to-blue-50 rounded-lg border border-purple-200">
          <h3 className="text-lg font-semibold text-purple-800 mb-3 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-purple-500 text-white text-sm flex items-center justify-center">🤖</span>
            상권분석 방법 (AI)
          </h3>
          <p className="text-sm text-gray-700 mb-4">
            지도에서 행정동을 선택하면 <strong>Claude AI</strong>가 해당 동의 상권 특성을 실시간 분석합니다.
          </p>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div className="bg-white rounded-lg p-3 border">
              <h4 className="font-semibold text-gray-800 mb-2">📥 AI에 전달되는 데이터</h4>
              <ul className="text-xs text-gray-600 space-y-1">
                <li>• <strong>동 정보:</strong> 5개 지수, 업종 비중, 대표/보조특징</li>
                <li>• <strong>군집 프로필:</strong> 대표특징·보조특징 군집의 중앙값</li>
                <li>• <strong>업종 상위 15개:</strong> 해당 동에서 가장 많은 업종</li>
                <li>• <strong>건물 상위 5개:</strong> 업소가 집중된 주요 건물</li>
                <li>• <strong>인접 동:</strong> 주변 동들의 군집 분포</li>
              </ul>
            </div>
            <div className="bg-white rounded-lg p-3 border">
              <h4 className="font-semibold text-gray-800 mb-2">📤 AI가 생성하는 분석</h4>
              <ul className="text-xs text-gray-600 space-y-1">
                <li>• <strong>한 줄 정의:</strong> 동네 특징 2~3문장 요약</li>
                <li>• <strong>특징 4~6개:</strong> 각각 특징 → 전략 Tip → 근거</li>
                <li>• <strong>근거:</strong> 상권데이터 수치 또는 가설</li>
                <li>• <strong>전략 Tip:</strong> HY FM 활동·정기구독 전략</li>
              </ul>
            </div>
          </div>
          
          <div className="bg-white rounded-lg p-3 border">
            <h4 className="font-semibold text-gray-800 mb-2">💡 분석 원칙</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
              <div className="bg-purple-50 p-2 rounded text-center">지수 1 = 서울 평균</div>
              <div className="bg-purple-50 p-2 rounded text-center">쉬운 단어 사용</div>
              <div className="bg-purple-50 p-2 rounded text-center">짧은 문장</div>
              <div className="bg-purple-50 p-2 rounded text-center">실행 가능한 전략</div>
            </div>
          </div>
        </div>

        {/* 1. 지수 계산 과정 */}
        <div className="mb-8">
          <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-blue-500 text-white text-sm flex items-center justify-center">1</span>
            지수 계산 과정
          </h3>
          <div className="bg-gray-50 rounded-lg p-4 text-sm text-gray-600 space-y-4">
            <div>
              <p><strong>데이터:</strong> 소상공인시장진흥공단 상가(상권)정보 약 55만 건 (서울시 전체)</p>
              <p><strong>집계 단위:</strong> 행정동 (424개)</p>
              <p><strong>계산 방식:</strong> 각 동의 업종별 비중을 서울 평균으로 나누어 지수화</p>
              <p className="text-xs text-gray-500 mt-2">※ 지수 1 = 서울 평균, 2 = 해당 업종이 서울 평균의 2배 몰려 있음. 사람 수가 아니라 그 사람들이 이용하는 가게를 센 것입니다.</p>
            </div>
            
            {/* 지수 정의 테이블 */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse bg-white rounded-lg overflow-hidden">
                <thead className="bg-gray-100">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold">지수</th>
                    <th className="px-3 py-2 text-left font-semibold">대표 업종</th>
                    <th className="px-3 py-2 text-left font-semibold">의미</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  <tr>
                    <td className="px-3 py-2 font-semibold text-orange-600">가족지수</td>
                    <td className="px-3 py-2 text-xs">학원·소아과·태권도·유아용품 가게</td>
                    <td className="px-3 py-2 text-xs">아이 키우는 집이 많은 동네</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-semibold text-green-600">생활지수</td>
                    <td className="px-3 py-2 text-xs">슈퍼·세탁소·미용실·반찬·정육·청과</td>
                    <td className="px-3 py-2 text-xs">오래 살며 동네에서 장 보는 주거지</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-semibold text-cyan-600">1인지수</td>
                    <td className="px-3 py-2 text-xs">고시원·빨래방·편의점·스터디카페</td>
                    <td className="px-3 py-2 text-xs">혼자 사는 학생·청년이 많은 동네</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-semibold text-blue-600">오피스지수</td>
                    <td className="px-3 py-2 text-xs">컨설팅·광고·디자인·법무·세무 사무실</td>
                    <td className="px-3 py-2 text-xs">직장인이 낮에 머무는 업무지구</td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2 font-semibold text-red-600">건강지수</td>
                    <td className="px-3 py-2 text-xs">필라테스·헬스장·약국·건강식품·체형관리</td>
                    <td className="px-3 py-2 text-xs">운동·건강에 돈 쓰는 동네</td>
                  </tr>
                </tbody>
              </table>
            </div>
            
            {/* 세부 업종 목록 */}
            <details className="bg-white rounded-lg border">
              <summary className="px-4 py-2 cursor-pointer font-semibold text-gray-700 hover:bg-gray-50">📋 각 지수에 포함된 세부 업종 (클릭하여 펼치기)</summary>
              <div className="px-4 py-3 text-xs space-y-3 border-t">
                <div>
                  <span className="font-semibold text-orange-600">가족지수 (7개):</span>
                  <span className="text-gray-600 ml-1">입시·교과학원, 미술학원, 음악학원, 태권도/무술학원, 내과/소아과 의원, 유아용 의류 소매업, 장난감 소매업</span>
                </div>
                <div>
                  <span className="font-semibold text-green-600">생활지수 (6개):</span>
                  <span className="text-gray-600 ml-1">슈퍼마켓, 세탁소, 미용실, 반찬/식료품 소매업, 정육점, 채소/과일 소매업</span>
                </div>
                <div>
                  <span className="font-semibold text-cyan-600">1인지수 (4개):</span>
                  <span className="text-gray-600 ml-1">기숙사/고시원, 셀프 빨래방, 편의점, 독서실/스터디 카페</span>
                </div>
                <div>
                  <span className="font-semibold text-red-600">건강지수 (5개):</span>
                  <span className="text-gray-600 ml-1">요가/필라테스 학원, 헬스장, 건강보조식품 소매업, 약국, 체형/비만 관리</span>
                </div>
                <div>
                  <span className="font-semibold text-blue-600">오피스지수 (29개):</span>
                  <span className="text-gray-600 ml-1">&apos;과학·기술&apos; 대분류 전체(동물병원 제외) - 경영 컨설팅업, 세무사, 변호사, 법무사, 행정사, 공인회계사, 변리사, 공인노무사, 광고 대행업, 시각 디자인업, 인테리어 디자인업, 제품 디자인업, 건축 설계, 엔지니어링 서비스업 등</span>
                </div>
              </div>
            </details>
            
            {/* 주의사항 */}
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
              <h4 className="font-semibold text-yellow-800 mb-2">⚠️ 알고 쓰셔야 할 점</h4>
              <ul className="text-xs text-yellow-700 space-y-1">
                <li>• <strong>내과/소아과 의원:</strong> 데이터에서 내과와 소아과가 한 업종으로 묶여 있어, 어른이 다니는 내과도 가족지수에 포함됩니다.</li>
                <li>• <strong>편의점:</strong> 1인 가구만 쓰는 곳이 아니지만, 혼자 사는 사람이 많은 동네에 더 몰려 있어서 1인지수에 넣었습니다.</li>
                <li>• <strong>스터디카페:</strong> 학원가에도 많아서, 대치동 같은 학원가의 1인지수가 높게 나오는 원인이 됩니다.</li>
                <li>• <strong>오피스지수:</strong> 사진촬영업이나 명함·간판 제작처럼 동네 가게에 가까운 업종도 포함됩니다(대분류를 통째로 넣었기 때문).</li>
              </ul>
            </div>
          </div>
        </div>

        {/* 2. 군집화 과정 */}
        <div className="mb-8">
          <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-blue-500 text-white text-sm flex items-center justify-center">2</span>
            군집화 과정
          </h3>
          <div className="bg-gray-50 rounded-lg p-4 text-sm text-gray-600 space-y-2">
            <p><strong>알고리즘:</strong> K-평균 군집화 (K-Means Clustering)</p>
            <p><strong>입력 변수:</strong> 5개 지수 (가족, 생활, 1인, 오피스, 건강) + 5개 업종 비중</p>
            <p><strong>전처리:</strong> StandardScaler로 변수 표준화 (평균=0, 표준편차=1)</p>
            <p><strong>군집 수:</strong> k=3~7 비교 후 k=5 선택 (아래 검증 결과 참조)</p>
            <p><strong>군집명:</strong> 각 군집의 중앙값 지수를 기준으로 성격 부여</p>
          </div>
        </div>

        {/* 3. 분석 종류 */}
        <div className="mb-8">
          <h3 className="text-lg font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-blue-500 text-white text-sm flex items-center justify-center">3</span>
            분석 종류
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-gray-50 rounded-lg p-4">
              <h4 className="font-semibold text-gray-800 mb-2">📊 기술 통계 분석</h4>
              <p className="text-sm text-gray-600">행정동별 업소 수, 업종 비중, 지수 분포 계산</p>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <h4 className="font-semibold text-gray-800 mb-2">🔬 군집 분석</h4>
              <p className="text-sm text-gray-600">K-평균 알고리즘으로 유사 상권 성격 행정동 분류</p>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <h4 className="font-semibold text-gray-800 mb-2">✅ 군집 검증</h4>
              <p className="text-sm text-gray-600">실루엣 점수, DB 지수, 안정성(ARI)으로 품질 평가</p>
            </div>
          </div>
        </div>

        </div>

      {/* 군집 개요 */}
      <div className="bg-white rounded-lg shadow p-6 mt-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">군집 개요</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {clusters.map(cluster => (
            <div key={cluster.name} className="p-4 rounded-lg border-2" style={{ borderColor: CLUSTER_COLORS[cluster.name] }}>
              <h3 className="font-bold text-lg mb-2" style={{ color: CLUSTER_COLORS[cluster.name] }}>{cluster.name}</h3>
              <p className="text-sm text-gray-600 mb-3">{CLUSTER_DESCRIPTIONS[cluster.name]}</p>
              <div className="text-xs text-gray-500 space-y-1">
                <p><strong>{cluster.dong_count}</strong>개 동</p>
                <p><strong>{cluster.store_sum.toLocaleString()}</strong>개 업소</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* k 검증 결과 */}
      {kComparison.length > 0 && (
        <div className="bg-white rounded-lg shadow p-6 mt-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">왜 5개 군집인가? (k 검증 결과)</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-gray-100">
                  <th className="px-3 py-2 text-left font-semibold">k</th>
                  <th className="px-3 py-2 text-right font-semibold">실루엣 ↑</th>
                  <th className="px-3 py-2 text-right font-semibold">DB 지수 ↓</th>
                  <th className="px-3 py-2 text-right font-semibold">안정성(ARI) ↑</th>
                  <th className="px-3 py-2 text-right font-semibold">최소 군집</th>
                  <th className="px-3 py-2 text-right font-semibold">약한 군집</th>
                  <th className="px-3 py-2 text-right font-semibold">구분 쌍</th>
                </tr>
              </thead>
              <tbody>
                {kComparison.map(row => (
                  <tr key={row.k} className={row.k === 5 ? 'bg-blue-50 font-semibold' : 'hover:bg-gray-50'}>
                    <td className="px-3 py-2 border-t">
                      k={row.k}
                      {row.k === 5 && <span className="ml-2 text-xs bg-blue-500 text-white px-2 py-0.5 rounded">선택</span>}
                    </td>
                    <td className="px-3 py-2 border-t text-right">{row.silhouette.toFixed(3)}</td>
                    <td className="px-3 py-2 border-t text-right">{row.davies_bouldin.toFixed(3)}</td>
                    <td className="px-3 py-2 border-t text-right">{row.stability_ari.toFixed(3)}</td>
                    <td className="px-3 py-2 border-t text-right">{row.min_cluster_size}개</td>
                    <td className="px-3 py-2 border-t text-right">{row.weakest_cluster_silhouette.toFixed(3)}</td>
                    <td className="px-3 py-2 border-t text-right">{row.distinct_pairs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
            <h4 className="font-semibold text-blue-800 mb-2">💡 k=5 선택 이유</h4>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• <strong>DB 지수 최저 (1.323)</strong>: 군집 간 분리가 가장 명확</li>
              <li>• <strong>실루엣 점수 양호 (0.214)</strong>: k=3 다음으로 높은 응집도</li>
              <li>• <strong>적절한 세분화</strong>: k=3은 너무 단순, k=6~7은 과도한 분할</li>
              <li>• <strong>해석 가능성</strong>: 가족/오피스/혼합/생활/1인·청년으로 명확 구분</li>
            </ul>
          </div>
        </div>
      )}

      {/* 전체 데이터 표 */}
      <div className="bg-white rounded-lg shadow p-6 mt-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold text-gray-900">전체 행정동 데이터</h2>
          <a 
            href="/api/export/sample" 
            download 
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-2"
          >
            📥 CSV 다운로드
          </a>
        </div>
        <div className="overflow-x-auto max-h-96">
          <table className="w-full text-xs border-collapse">
            <thead className="bg-gray-100 sticky top-0">
              <tr>
                <th className="px-2 py-2 text-left font-semibold">시군구</th>
                <th className="px-2 py-2 text-left font-semibold">행정동</th>
                <th className="px-2 py-2 text-right font-semibold">업소수</th>
                <th className="px-2 py-2 text-left font-semibold">대표특징</th>
                <th className="px-2 py-2 text-left font-semibold">보조특징</th>
                <th className="px-2 py-2 text-right font-semibold">가족</th>
                <th className="px-2 py-2 text-right font-semibold">생활</th>
                <th className="px-2 py-2 text-right font-semibold">1인</th>
                <th className="px-2 py-2 text-right font-semibold">오피스</th>
                <th className="px-2 py-2 text-right font-semibold">건강</th>
              </tr>
            </thead>
            <tbody>
              {dongs.slice(0, 100).map((dong, i) => (
                <tr key={dong.행정동코드 || i} className="hover:bg-gray-50 border-t">
                  <td className="px-2 py-1">{dong.시군구}</td>
                  <td className="px-2 py-1 font-medium">{dong.행정동}</td>
                  <td className="px-2 py-1 text-right">{dong.업소수?.toLocaleString()}</td>
                  <td className="px-2 py-1">
                    <span className="px-1.5 py-0.5 rounded text-white text-[10px]" style={{ backgroundColor: CLUSTER_COLORS[dong.대표특징] || '#888' }}>
                      {dong.대표특징}
                    </span>
                  </td>
                  <td className="px-2 py-1">
                    <span className="px-1.5 py-0.5 rounded text-white text-[10px]" style={{ backgroundColor: CLUSTER_COLORS[dong.보조특징] || '#888' }}>
                      {dong.보조특징}
                    </span>
                  </td>
                  <td className="px-2 py-1 text-right">{dong.가족지수?.toFixed(2)}</td>
                  <td className="px-2 py-1 text-right">{dong.생활지수?.toFixed(2)}</td>
                  <td className="px-2 py-1 text-right">{dong['1인지수']?.toFixed(2)}</td>
                  <td className="px-2 py-1 text-right">{dong.오피스지수?.toFixed(2)}</td>
                  <td className="px-2 py-1 text-right">{dong.건강지수?.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-gray-500 mt-2">* 상위 100개 동만 표시. 전체 데이터는 CSV 다운로드</p>
      </div>
      </main>
    </div>
  )
}
