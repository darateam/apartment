'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { Dong, Cluster, CLUSTER_COLORS } from '@/types'
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Legend, ReferenceLine } from 'recharts'

interface DongDetail {
  dong: Dong
  details: {
    top_subcategories: Record<string, number>
    top_buildings: Array<{ name: string; count: number }>
  }
  main_cluster: Cluster | null
  sub_cluster: Cluster | null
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
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  if (!data) {
    return <div className="text-red-600">동 정보를 찾을 수 없습니다.</div>
  }

  const { dong, details, main_cluster, sub_cluster } = data

  const indexData = [
    { 
      name: '가족',
      동: dong.가족지수,
      대표: main_cluster?.median_index.가족지수 || 0,
      보조: sub_cluster?.median_index.가족지수 || 0,
    },
    { 
      name: '생활',
      동: dong.생활지수,
      대표: main_cluster?.median_index.생활지수 || 0,
      보조: sub_cluster?.median_index.생활지수 || 0,
    },
    { 
      name: '1인',
      동: dong['1인지수'],
      대표: main_cluster?.median_index['1인지수'] || 0,
      보조: sub_cluster?.median_index['1인지수'] || 0,
    },
    { 
      name: '오피스',
      동: dong.오피스지수,
      대표: main_cluster?.median_index.오피스지수 || 0,
      보조: sub_cluster?.median_index.오피스지수 || 0,
    },
    { 
      name: '건강',
      동: dong.건강지수,
      대표: main_cluster?.median_index.건강지수 || 0,
      보조: sub_cluster?.median_index.건강지수 || 0,
    },
  ]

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
            <span 
              className="px-3 py-1 rounded-full text-white font-medium"
              style={{ backgroundColor: CLUSTER_COLORS[dong.대표특징] || '#607D8B' }}
            >
              {dong.대표특징}
            </span>
            <span className="text-sm text-gray-600">
              {dong['대표특징 강도 해석']} ({dong['대표특징 강도']?.toFixed(2)})
            </span>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-sm text-gray-500">보조특징</p>
          <div className="flex items-center gap-2 mt-1">
            <span 
              className="px-3 py-1 rounded-full font-medium"
              style={{ 
                backgroundColor: `${CLUSTER_COLORS[dong.보조특징] || '#607D8B'}20`,
                color: CLUSTER_COLORS[dong.보조특징] || '#607D8B'
              }}
            >
              {dong.보조특징}
            </span>
            <span className="text-sm text-gray-600">
              {dong['보조특징 강도 해석']} ({dong['보조특징 강도']?.toFixed(2)})
            </span>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <p className="text-sm text-gray-500">업소수</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{dong.업소수?.toLocaleString()}개</p>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">지수 비교</h2>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={indexData} layout="vertical">
              <XAxis type="number" domain={[0, 3]} />
              <YAxis dataKey="name" type="category" width={50} />
              <Legend />
              <ReferenceLine x={1} stroke="#999" strokeDasharray="3 3" label="평균" />
              <Bar dataKey="동" fill="#2196F3" name="이 동" />
              <Bar dataKey="대표" fill={CLUSTER_COLORS[dong.대표특징] || '#607D8B'} name={`${dong.대표특징} 중앙값`} />
              <Bar dataKey="보조" fill={`${CLUSTER_COLORS[dong.보조특징] || '#607D8B'}80`} name={`${dong.보조특징} 중앙값`} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">업종 상위 15개</h2>
          <div className="space-y-2">
            {Object.entries(details.top_subcategories).slice(0, 15).map(([name, count], i) => (
              <div key={name} className="flex items-center gap-2">
                <span className="text-xs text-gray-400 w-4">{i + 1}</span>
                <div className="flex-1 bg-gray-100 rounded h-6 overflow-hidden">
                  <div 
                    className="bg-blue-500 h-full flex items-center px-2"
                    style={{ width: `${(count as number / Object.values(details.top_subcategories)[0] as number) * 100}%` }}
                  >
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
          <button
            onClick={handleExplain}
            disabled={explaining}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400"
          >
            {explaining ? '생성 중...' : '설명 생성'}
          </button>
        </div>
        {explanation ? (
          <div className="prose max-w-none">
            <pre className="whitespace-pre-wrap text-sm bg-gray-50 p-4 rounded">{explanation}</pre>
          </div>
        ) : (
          <p className="text-gray-500 text-sm">
            "설명 생성" 버튼을 클릭하면 AI가 이 동의 특징과 전략적 의미를 분석합니다.
            (ANTHROPIC_API_KEY 환경변수 필요)
          </p>
        )}
      </div>
    </div>
  )
}
