'use client'

import { useEffect, useState } from 'react'
import ClusterCard from '@/components/ClusterCard'
import { Cluster, AnalysisSummary, KComparison } from '@/types'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'

export default function Home() {
  const [clusters, setClusters] = useState<Cluster[]>([])
  const [summary, setSummary] = useState<AnalysisSummary | null>(null)
  const [kComparison, setKComparison] = useState<KComparison[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadData() {
      try {
        const sampleRes = await fetch('/api/sample')
        if (!sampleRes.ok) throw new Error('샘플 데이터 로드 실패')
        const sampleData = await sampleRes.json()
        setSummary(sampleData.summary)

        const [clustersRes, kcmpRes] = await Promise.all([
          fetch(`/api/results/${sampleData.analysis_id}/clusters`),
          fetch('/api/results/sample/k_comparison')
        ])
        if (!clustersRes.ok) throw new Error('군집 데이터 로드 실패')
        setClusters(await clustersRes.json())
        if (kcmpRes.ok) setKComparison(await kcmpRes.json())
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

      {kComparison.length > 0 && (
        <>
          <div>
            <h2 className="text-2xl font-bold text-gray-900">군집 수 비교</h2>
            <p className="mt-2 text-gray-600">
              k=3~7 각각의 성능 지표를 비교합니다. <strong>k=5</strong>를 선택한 이유: 
              DB지수가 거의 최저, 실루엣·안정성이 k=3 다음으로 높음, 오피스·1인 군집이 분리되어 전략에 활용 가능
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold mb-4">실루엣 & DB지수</h3>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={kComparison}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="k" />
                    <YAxis yAxisId="left" domain={[0, 0.3]} />
                    <YAxis yAxisId="right" orientation="right" domain={[1, 2]} />
                    <Tooltip />
                    <Legend />
                    <Line yAxisId="left" type="monotone" dataKey="silhouette" stroke="#2196F3" name="실루엣" strokeWidth={2} />
                    <Line yAxisId="right" type="monotone" dataKey="davies_bouldin" stroke="#FF9800" name="DB지수" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-lg font-semibold mb-4">안정성 & 혼재 동</h3>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={kComparison}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="k" />
                    <YAxis yAxisId="left" domain={[0, 1]} />
                    <YAxis yAxisId="right" orientation="right" domain={[0, 60]} />
                    <Tooltip />
                    <Legend />
                    <Line yAxisId="left" type="monotone" dataKey="stability_ari" stroke="#4CAF50" name="안정성(ARI)" strokeWidth={2} />
                    <Line yAxisId="right" type="monotone" dataKey="mixed_dongs" stroke="#E91E63" name="혼재 동" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-2 text-left font-medium text-gray-500">k</th>
                  <th className="px-4 py-2 text-right font-medium text-gray-500">실루엣</th>
                  <th className="px-4 py-2 text-right font-medium text-gray-500">DB지수</th>
                  <th className="px-4 py-2 text-right font-medium text-gray-500">안정성</th>
                  <th className="px-4 py-2 text-right font-medium text-gray-500">최소군집</th>
                  <th className="px-4 py-2 text-right font-medium text-gray-500">혼재동</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {kComparison.map((row) => (
                  <tr key={row.k} className={row.k === 5 ? 'bg-blue-50' : ''}>
                    <td className="px-4 py-2 font-medium">
                      k={row.k} {row.k === 5 && <span className="text-blue-600 text-xs">(선택)</span>}
                    </td>
                    <td className="px-4 py-2 text-right">{row.silhouette}</td>
                    <td className="px-4 py-2 text-right">{row.davies_bouldin}</td>
                    <td className="px-4 py-2 text-right">{row.stability_ari}</td>
                    <td className="px-4 py-2 text-right">{row.min_cluster_size}</td>
                    <td className="px-4 py-2 text-right">{row.mixed_dongs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
