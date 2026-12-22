'use client'

import { useEffect, useState } from 'react'
import ClusterCard from '@/components/ClusterCard'
import { Cluster, AnalysisSummary } from '@/types'

export default function Home() {
  const [clusters, setClusters] = useState<Cluster[]>([])
  const [summary, setSummary] = useState<AnalysisSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadData() {
      try {
        const sampleRes = await fetch('/api/sample')
        if (!sampleRes.ok) throw new Error('샘플 데이터 로드 실패')
        const sampleData = await sampleRes.json()
        setSummary(sampleData.summary)

        const clustersRes = await fetch(`/api/results/${sampleData.analysis_id}/clusters`)
        if (!clustersRes.ok) throw new Error('군집 데이터 로드 실패')
        const clustersData = await clustersRes.json()
        setClusters(clustersData)
      } catch (err) {
        setError(err instanceof Error ? err.message : '데이터 로드 중 오류 발생')
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <p className="text-red-800">{error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">군집 개요</h1>
        {summary && (
          <p className="mt-2 text-gray-600">
            서울시 {summary.total_dongs}개 행정동 중 {summary.clustered_dongs}개 동을 {summary.k}개 군집으로 분류
            (소규모 {summary.small_dongs}개 제외)
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {clusters.map((cluster) => (
          <ClusterCard key={cluster.name} cluster={cluster} />
        ))}
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold mb-4">분석 기준</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600">
          <div>
            <h3 className="font-medium text-gray-900 mb-2">업종군 정의</h3>
            <ul className="space-y-1">
              <li><span className="font-medium">가족:</span> 학원, 소아과, 유아용품</li>
              <li><span className="font-medium">생활:</span> 슈퍼, 세탁소, 미용실, 반찬가게</li>
              <li><span className="font-medium">1인:</span> 고시원, 편의점, 셀프빨래방</li>
              <li><span className="font-medium">오피스:</span> 과학·기술 업종 (동물병원 제외)</li>
              <li><span className="font-medium">건강:</span> 필라테스, 헬스장, 약국</li>
            </ul>
          </div>
          <div>
            <h3 className="font-medium text-gray-900 mb-2">지수 해석</h3>
            <ul className="space-y-1">
              <li>지수 1.0 = 시도 평균</li>
              <li>지수 2.0 = 시도 평균의 2배</li>
              <li>업소 150곳 미만 → 소규모(제외)</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
