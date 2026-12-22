'use client'

import { useEffect, useState } from 'react'
import { KComparison } from '@/types'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'

export default function ComparisonPage() {
  const [data, setData] = useState<KComparison[]>([])
  const [validation, setValidation] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [showValidation, setShowValidation] = useState(false)

  useEffect(() => {
    async function loadData() {
      try {
        await fetch('/api/sample')
        const kcmpRes = await fetch('/api/results/sample/k_comparison')
        setData(await kcmpRes.json())
        const valRes = await fetch('/api/results/sample/validation')
        setValidation(await valRes.json())
      } catch (err) {
        console.error('데이터 로드 실패:', err)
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

  const metrics = [
    { key: 'silhouette', name: '실루엣', desc: '높을수록 군집이 잘 분리됨 (-1~1)', good: 'high' },
    { key: 'davies_bouldin', name: 'DB지수', desc: '낮을수록 군집 간 거리가 멂', good: 'low' },
    { key: 'stability_ari', name: '안정성(ARI)', desc: '높을수록 재표본해도 같은 결과', good: 'high' },
    { key: 'min_cluster_size', name: '최소 군집', desc: '너무 작지 않게', good: 'high' },
    { key: 'mixed_dongs', name: '혼재 동', desc: '적을수록 경계가 뚜렷', good: 'low' },
  ]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">군집 수 비교</h1>
        <p className="mt-2 text-gray-600">
          k=3~7 각각의 성능 지표를 비교합니다. <strong>k=5</strong>를 선택한 이유: 
          DB지수가 거의 최저, 실루엣·안정성이 k=3 다음으로 높음, 오피스·1인 군집이 분리되어 전략에 활용 가능
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">실루엣 & DB지수</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data}>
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
          <h2 className="text-lg font-semibold mb-4">안정성 & 혼재 동</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data}>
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
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">k</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">실루엣</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">DB지수</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">안정성(ARI)</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">최소 군집</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">약한 군집 실루엣</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">확실 구분 쌍</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">혼재 동</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {data.map((row) => (
              <tr key={row.k} className={row.k === 5 ? 'bg-blue-50' : ''}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                  k={row.k} {row.k === 5 && <span className="text-blue-600">(선택)</span>}
                </td>
                <td className="px-6 py-4 text-right text-sm text-gray-600">{row.silhouette}</td>
                <td className="px-6 py-4 text-right text-sm text-gray-600">{row.davies_bouldin}</td>
                <td className="px-6 py-4 text-right text-sm text-gray-600">{row.stability_ari}</td>
                <td className="px-6 py-4 text-right text-sm text-gray-600">{row.min_cluster_size}</td>
                <td className="px-6 py-4 text-right text-sm text-gray-600">{row.weakest_cluster_silhouette}</td>
                <td className="px-6 py-4 text-right text-sm text-gray-600">{row.distinct_pairs}</td>
                <td className="px-6 py-4 text-right text-sm text-gray-600">{row.mixed_dongs}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold">지표 설명</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          {metrics.map(m => (
            <div key={m.key} className="p-3 bg-gray-50 rounded">
              <div className="flex items-center gap-2">
                <span className="font-medium">{m.name}</span>
                <span className={`text-xs px-2 py-0.5 rounded ${m.good === 'high' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                  {m.good === 'high' ? '↑ 높을수록' : '↓ 낮을수록'}
                </span>
              </div>
              <p className="text-gray-600 mt-1">{m.desc}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <button
          onClick={() => setShowValidation(!showValidation)}
          className="text-lg font-semibold flex items-center gap-2"
        >
          검증 결과 (Kruskal-Wallis)
          <span className="text-sm text-gray-500">{showValidation ? '접기 ▲' : '펼치기 ▼'}</span>
        </button>
        
        {showValidation && validation && (
          <div className="mt-4 space-y-4">
            <div>
              <h3 className="font-medium mb-2">군집 변수 (지수 5개)</h3>
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="px-4 py-2 text-left">지표</th>
                    <th className="px-4 py-2 text-right">H</th>
                    <th className="px-4 py-2 text-right">p</th>
                    <th className="px-4 py-2 text-right">ε²</th>
                    <th className="px-4 py-2 text-right">해석</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {validation.clustering_vars.map((v: any) => (
                    <tr key={v.metric}>
                      <td className="px-4 py-2">{v.metric}</td>
                      <td className="px-4 py-2 text-right">{v.H}</td>
                      <td className="px-4 py-2 text-right">{v.p < 0.001 ? '<0.001' : v.p.toFixed(3)}</td>
                      <td className="px-4 py-2 text-right">{v.epsilon_sq}</td>
                      <td className="px-4 py-2 text-right">
                        {v.epsilon_sq >= 0.26 ? '큼' : v.epsilon_sq >= 0.08 ? '중간' : '작음'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div>
              <h3 className="font-medium mb-2">외부 변수</h3>
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="px-4 py-2 text-left">지표</th>
                    <th className="px-4 py-2 text-right">H</th>
                    <th className="px-4 py-2 text-right">p</th>
                    <th className="px-4 py-2 text-right">ε²</th>
                    <th className="px-4 py-2 text-right">해석</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {validation.external_vars.map((v: any) => (
                    <tr key={v.metric}>
                      <td className="px-4 py-2">{v.metric}</td>
                      <td className="px-4 py-2 text-right">{v.H}</td>
                      <td className="px-4 py-2 text-right">{v.p < 0.001 ? '<0.001' : v.p.toFixed(3)}</td>
                      <td className="px-4 py-2 text-right">{v.epsilon_sq}</td>
                      <td className="px-4 py-2 text-right">
                        {v.epsilon_sq >= 0.26 ? '큼' : v.epsilon_sq >= 0.08 ? '중간' : '작음'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
