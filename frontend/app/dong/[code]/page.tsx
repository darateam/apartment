'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { Dong, Cluster, CLUSTER_COLORS } from '@/types'

interface DongDetail {
  dong: Dong
  details: {
    top_subcategories: Record<string, number>
    top_buildings: Array<{ name: string; count: number }>
  }
  main_cluster: Cluster | null
  sub_cluster: Cluster | null
}

function CompareRadarChart({ dong, mainCluster, subCluster }: { dong: Dong, mainCluster: Cluster | null, subCluster: Cluster | null }) {
  const size = 200
  const center = size / 2
  const radius = 70
  
  const labels = ['가족', '생활', '1인', '오피스', '건강']
  const dongValues = [dong.가족지수, dong.생활지수, dong['1인지수'], dong.오피스지수, dong.건강지수]
  const mainValues = mainCluster ? [mainCluster.median_index.가족지수, mainCluster.median_index.생활지수, mainCluster.median_index['1인지수'], mainCluster.median_index.오피스지수, mainCluster.median_index.건강지수] : []
  const subValues = subCluster ? [subCluster.median_index.가족지수, subCluster.median_index.생활지수, subCluster.median_index['1인지수'], subCluster.median_index.오피스지수, subCluster.median_index.건강지수] : []
  
  const maxValue = Math.max(...dongValues, ...mainValues, ...subValues, 3)
  const angleStep = (2 * Math.PI) / 5
  const startAngle = -Math.PI / 2
  
  const getPoint = (index: number, value: number) => {
    const angle = startAngle + index * angleStep
    const r = (value / maxValue) * radius
    return { x: center + r * Math.cos(angle), y: center + r * Math.sin(angle) }
  }
  
  const getLabelPoint = (index: number) => {
    const angle = startAngle + index * angleStep
    const r = radius + 20
    return { x: center + r * Math.cos(angle), y: center + r * Math.sin(angle) }
  }
  
  const makePath = (values: number[]) => {
    const points = values.map((v, i) => getPoint(i, v))
    return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z'
  }
  
  const baselinePoints = Array.from({ length: 5 }, (_, i) => getPoint(i, 1))
  const baselinePath = baselinePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z'
  
  const mainColor = CLUSTER_COLORS[dong.대표특징] || '#607D8B'
  const subColor = CLUSTER_COLORS[dong.보조특징] || '#607D8B'
  
  return (
    <div className="flex items-center gap-6">
      <svg width={size} height={size}>
        {[1, 2, 3].map(level => {
          const gridPoints = Array.from({ length: 5 }, (_, i) => getPoint(i, level))
          const gridPath = gridPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z'
          return <path key={level} d={gridPath} fill="none" stroke="#e5e7eb" strokeWidth="1" />
        })}
        {Array.from({ length: 5 }, (_, i) => {
          const endPoint = getPoint(i, maxValue)
          return <line key={i} x1={center} y1={center} x2={endPoint.x} y2={endPoint.y} stroke="#e5e7eb" strokeWidth="1" />
        })}
        <path d={baselinePath} fill="none" stroke="#f97316" strokeWidth="2" strokeDasharray="4,2" opacity="0.8" />
        {subValues.length > 0 && <path d={makePath(subValues)} fill={`${subColor}20`} stroke={subColor} strokeWidth="1.5" strokeDasharray="3,2" />}
        {mainValues.length > 0 && <path d={makePath(mainValues)} fill={`${mainColor}30`} stroke={mainColor} strokeWidth="2" />}
        <path d={makePath(dongValues)} fill="rgba(33, 150, 243, 0.3)" stroke="#2196F3" strokeWidth="2.5" />
        {dongValues.map((v, i) => { const p = getPoint(i, v); return <circle key={i} cx={p.x} cy={p.y} r="4" fill="#2196F3" /> })}
        {labels.map((label, i) => {
          const lp = getLabelPoint(i)
          return <text key={i} x={lp.x} y={lp.y} textAnchor="middle" dominantBaseline="middle" style={{ fontSize: '11px' }} className="fill-gray-600">{label}</text>
        })}
      </svg>
      <div className="text-sm space-y-2">
        <div className="flex items-center gap-2"><span className="w-4 h-0.5 bg-blue-500"></span><span>이 동</span></div>
        {mainCluster && <div className="flex items-center gap-2"><span className="w-4 h-0.5" style={{ backgroundColor: mainColor }}></span><span>{mainCluster.name} 중앙값</span></div>}
        {subCluster && <div className="flex items-center gap-2"><span className="w-4 h-0.5 border-t-2 border-dashed" style={{ borderColor: subColor }}></span><span>{subCluster.name} 중앙값</span></div>}
        <div className="flex items-center gap-2"><span className="w-4 h-0.5 border-t-2 border-dashed border-orange-400"></span><span>평균(1)</span></div>
      </div>
    </div>
  )
}

export default function DongDetailPage() {
  const params = useParams()
  const code = params.code as string
  const [data, setData] = useState<DongDetail | null>(null)
  const [explanation, setExplanation] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [explaining, setExplaining] = useState(false)

  useEffect(() => {
    async function loadData() {
      try {
        await fetch('/api/sample')
        const res = await fetch(`/api/results/sample/dong/${code}`)
        if (res.ok) {
          setData(await res.json())
        }
      } catch (err) {
        console.error('데이터 로드 실패:', err)
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [code])

  const handleExplain = async () => {
    if (!data) return
    setExplaining(true)
    try {
      const res = await fetch('/api/explain-dong', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dong: data.dong,
          main_cluster: data.main_cluster,
          sub_cluster: data.sub_cluster,
          top_subcategories: data.details.top_subcategories,
          top_buildings: data.details.top_buildings,
        }),
      })
      if (res.ok) {
        const result = await res.json()
        setExplanation(result.explanation)
      } else {
        const error = await res.json()
        setExplanation(`오류: ${error.detail}`)
      }
    } catch (err) {
      setExplanation('설명 생성 중 오류가 발생했습니다.')
    } finally {
      setExplaining(false)
    }
  }

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div></div>
  }

  if (!data) {
    return <div className="text-red-600">동 정보를 찾을 수 없습니다.</div>
  }

  const { dong, details, main_cluster, sub_cluster } = data

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">{dong.시군구} {dong.행정동}</h1>
        <p className="text-gray-500 mt-1">행정동코드: {dong.행정동코드}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-sm text-gray-500">대표특징</p>
          <div className="flex items-center gap-2 mt-1">
            <span className="px-3 py-1 rounded-full text-white font-medium" style={{ backgroundColor: CLUSTER_COLORS[dong.대표특징] || '#607D8B' }}>{dong.대표특징}</span>
            <span className="text-sm text-gray-600">{dong['대표특징 강도 해석']} ({dong['대표특징 강도']?.toFixed(2)})</span>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-sm text-gray-500">보조특징</p>
          <div className="flex items-center gap-2 mt-1">
            <span className="px-3 py-1 rounded-full font-medium" style={{ backgroundColor: `${CLUSTER_COLORS[dong.보조특징] || '#607D8B'}20`, color: CLUSTER_COLORS[dong.보조특징] || '#607D8B' }}>{dong.보조특징}</span>
            <span className="text-sm text-gray-600">{dong['보조특징 강도 해석']} ({dong['보조특징 강도']?.toFixed(2)})</span>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-sm text-gray-500">업소수</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{dong.업소수?.toLocaleString()}개</p>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">지수 비교</h2>
        <CompareRadarChart dong={dong} mainCluster={main_cluster} subCluster={sub_cluster} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">업종 상위 15개</h2>
          <div className="space-y-2">
            {Object.entries(details.top_subcategories).slice(0, 15).map(([name, count], i) => (
              <div key={name} className="flex items-center gap-2">
                <span className="text-xs text-gray-400 w-4">{i + 1}</span>
                <div className="flex-1 bg-gray-100 rounded h-6 overflow-hidden">
                  <div className="bg-blue-500 h-full flex items-center px-2" style={{ width: `${(count as number / Object.values(details.top_subcategories)[0] as number) * 100}%` }}>
                    <span className="text-xs text-white truncate">{name}</span>
                  </div>
                </div>
                <span className="text-xs text-gray-600 w-12 text-right">{count}개</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">업소가 많은 건물</h2>
          <div className="space-y-3">
            {details.top_buildings.map((building, i) => (
              <div key={i} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                <span className="text-sm">{building.name || '(이름 없음)'}</span>
                <span className="text-sm font-medium">{building.count}개</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold">이 동 설명</h2>
          <button onClick={handleExplain} disabled={explaining} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400">
            {explaining ? '생성 중...' : '설명 생성'}
          </button>
        </div>
        {explanation ? (
          <div className="prose max-w-none"><pre className="whitespace-pre-wrap text-sm bg-gray-50 p-4 rounded">{explanation}</pre></div>
        ) : (
          <p className="text-gray-500 text-sm">설명 생성 버튼을 클릭하면 AI가 이 동의 특징과 전략적 의미를 분석합니다.</p>
        )}
      </div>
    </div>
  )
}
