'use client'

import { Cluster, CLUSTER_COLORS, CLUSTER_DESCRIPTIONS } from '@/types'

interface Props {
  cluster: Cluster
}

function ClusterRadarChart({ cluster, color }: { cluster: Cluster, color: string }) {
  const size = 100
  const center = size / 2
  const radius = 35
  
  const labels = ['가족', '생활', '1인', '오피스', '건강']
  const values = [
    cluster.median_index?.가족지수 || 0,
    cluster.median_index?.생활지수 || 0,
    cluster.median_index?.['1인지수'] || 0,
    cluster.median_index?.오피스지수 || 0,
    cluster.median_index?.건강지수 || 0
  ]
  
  const maxValue = Math.max(...values, 2.5)
  const angleStep = (2 * Math.PI) / 5
  const startAngle = -Math.PI / 2
  
  const getPoint = (index: number, value: number) => {
    const angle = startAngle + index * angleStep
    const r = (value / maxValue) * radius
    return { x: center + r * Math.cos(angle), y: center + r * Math.sin(angle) }
  }
  
  const getLabelPoint = (index: number) => {
    const angle = startAngle + index * angleStep
    const r = radius + 12
    return { x: center + r * Math.cos(angle), y: center + r * Math.sin(angle) }
  }
  
  const dataPoints = values.map((v, i) => getPoint(i, v))
  const pathD = dataPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z'
  const baselinePoints = Array.from({ length: 5 }, (_, i) => getPoint(i, 1))
  const baselinePath = baselinePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z'
  
  return (
    <svg width={size} height={size}>
      {[1, 2].map(level => {
        const gridPoints = Array.from({ length: 5 }, (_, i) => getPoint(i, level))
        const gridPath = gridPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z'
        return <path key={level} d={gridPath} fill="none" stroke="#e5e7eb" strokeWidth="1" />
      })}
      {Array.from({ length: 5 }, (_, i) => {
        const endPoint = getPoint(i, maxValue)
        return <line key={i} x1={center} y1={center} x2={endPoint.x} y2={endPoint.y} stroke="#e5e7eb" strokeWidth="1" />
      })}
      <path d={baselinePath} fill="none" stroke="#f97316" strokeWidth="1.5" strokeDasharray="3,2" opacity="0.7" />
      <path d={pathD} fill={`${color}40`} stroke={color} strokeWidth="2" />
      {dataPoints.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="2.5" fill={color} />)}
      {labels.map((label, i) => {
        const lp = getLabelPoint(i)
        return <text key={i} x={lp.x} y={lp.y} textAnchor="middle" dominantBaseline="middle" style={{ fontSize: '8px' }} className="fill-gray-500">{label}</text>
      })}
    </svg>
  )
}

export default function ClusterCard({ cluster }: Props) {
  const color = CLUSTER_COLORS[cluster.name] || '#607D8B'
  const description = CLUSTER_DESCRIPTIONS[cluster.name] || ''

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

        <div className="mt-3 flex items-center gap-3">
          <ClusterRadarChart cluster={cluster} color={color} />
          <div className="text-[10px] text-gray-500">
            <div>가족: {cluster.median_index.가족지수.toFixed(1)}</div>
            <div>생활: {cluster.median_index.생활지수.toFixed(1)}</div>
            <div>1인: {cluster.median_index['1인지수'].toFixed(1)}</div>
            <div>오피스: {cluster.median_index.오피스지수.toFixed(1)}</div>
            <div>건강: {cluster.median_index.건강지수.toFixed(1)}</div>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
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

        <div className="mt-3 text-xs">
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
