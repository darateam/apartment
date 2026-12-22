'use client'

import { Cluster, CLUSTER_COLORS, CLUSTER_DESCRIPTIONS } from '@/types'
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, ReferenceLine } from 'recharts'

interface Props {
  cluster: Cluster
}

export default function ClusterCard({ cluster }: Props) {
  const color = CLUSTER_COLORS[cluster.name] || '#607D8B'
  const description = CLUSTER_DESCRIPTIONS[cluster.name] || ''

  const indexData = [
    { name: '가족', value: cluster.median_index.가족지수 },
    { name: '생활', value: cluster.median_index.생활지수 },
    { name: '1인', value: cluster.median_index['1인지수'] },
    { name: '오피스', value: cluster.median_index.오피스지수 },
    { name: '건강', value: cluster.median_index.건강지수 },
  ]

  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow">
      <div className="p-4" style={{ borderTop: `4px solid ${color}` }}>
        <div className="flex items-start justify-between mb-2">
          <div>
            <h3 className="text-lg font-bold text-gray-900">{cluster.name}</h3>
            <p className="text-sm text-gray-500">{description}</p>
          </div>
          <span 
            className="px-2 py-1 text-xs font-semibold rounded-full text-white"
            style={{ backgroundColor: color }}
          >
            {cluster.dong_count}개 동
          </span>
        </div>

        <div className="mt-4">
          <p className="text-xs text-gray-500 mb-1">지수 중앙값 (1 = 평균)</p>
          <div className="h-24">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={indexData} layout="vertical">
                <XAxis type="number" domain={[0, 2.5]} tick={{ fontSize: 10 }} />
                <YAxis dataKey="name" type="category" width={40} tick={{ fontSize: 10 }} />
                <ReferenceLine x={1} stroke="#999" strokeDasharray="3 3" />
                <Bar dataKey="value" fill={color} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
          <div className="bg-gray-50 rounded p-2">
            <p className="text-gray-500">업소 수</p>
            <p className="font-semibold">{cluster.store_sum.toLocaleString()}개</p>
          </div>
          <div className="bg-gray-50 rounded p-2">
            <p className="text-gray-500">동당 업소</p>
            <p className="font-semibold">{Math.round(cluster.median_stores_per_dong).toLocaleString()}개</p>
          </div>
          <div className="bg-gray-50 rounded p-2">
            <p className="text-gray-500">뚜렷한 동</p>
            <p className="font-semibold">{cluster.clear_dongs}개</p>
          </div>
          <div className="bg-gray-50 rounded p-2">
            <p className="text-gray-500">혼재 동</p>
            <p className="font-semibold">{cluster.mixed_dongs}개</p>
          </div>
        </div>

        <div className="mt-4 text-xs">
          <p className="text-gray-500 mb-1">대표 동</p>
          <p className="text-gray-700">{cluster.top_dongs.slice(0, 4).join(', ')}</p>
        </div>

        <div className="mt-2 text-xs">
          <p className="text-gray-500 mb-1">많은 구</p>
          <div className="flex flex-wrap gap-1">
            {Object.entries(cluster.top_gu).slice(0, 4).map(([gu, count]) => (
              <span key={gu} className="px-2 py-0.5 bg-gray-100 rounded text-gray-700">
                {gu} ({count})
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
