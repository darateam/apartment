'use client'

import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { Dong, Cluster, CLUSTER_COLORS } from '@/types'

const MapContainer = dynamic(
  () => import('react-leaflet').then((mod) => mod.MapContainer),
  { ssr: false }
)
const TileLayer = dynamic(
  () => import('react-leaflet').then((mod) => mod.TileLayer),
  { ssr: false }
)
const CircleMarker = dynamic(
  () => import('react-leaflet').then((mod) => mod.CircleMarker),
  { ssr: false }
)
const Popup = dynamic(
  () => import('react-leaflet').then((mod) => mod.Popup),
  { ssr: false }
)

import 'leaflet/dist/leaflet.css'

const SEOUL_DONG_COORDS: Record<string, [number, number]> = {
  "11680670": [37.4873, 127.0465], "11680675": [37.4789, 127.0545], "11680690": [37.4634, 127.0712],
  "11680521": [37.5173, 127.0286], "11680525": [37.5089, 127.0356], "11680530": [37.4989, 127.0426],
  "11680540": [37.5273, 127.0486], "11680550": [37.5173, 127.0586], "11680560": [37.5073, 127.0686],
  "11680571": [37.4973, 127.0786], "11680575": [37.4873, 127.0586], "11680580": [37.4773, 127.0486],
  "11680600": [37.4673, 127.0586], "11680610": [37.5173, 127.0186], "11680620": [37.5073, 127.0086],
  "11680630": [37.5173, 127.0386], "11680640": [37.5273, 127.0286], "11680650": [37.5373, 127.0386],
  "11680655": [37.5473, 127.0286], "11680660": [37.5573, 127.0186], "11680665": [37.5273, 127.0586],
  "11740510": [37.5389, 126.9686], "11740520": [37.5289, 126.9586], "11740530": [37.5189, 126.9486],
  "11740540": [37.5489, 126.9786], "11740550": [37.5589, 126.9686], "11740560": [37.5389, 126.9486],
  "11740570": [37.5289, 126.9386], "11740580": [37.5189, 126.9286], "11740590": [37.5589, 126.9886],
  "11110515": [37.5729, 126.9794], "11110530": [37.5629, 126.9894], "11110540": [37.5529, 126.9994],
  "11110550": [37.5829, 126.9694], "11110560": [37.5929, 126.9594], "11110570": [37.5829, 126.9894],
  "11110580": [37.5729, 126.9594], "11110600": [37.5629, 126.9694], "11110610": [37.5529, 126.9794],
  "11140510": [37.5637, 127.0016], "11140520": [37.5537, 127.0116], "11140530": [37.5437, 127.0216],
  "11140540": [37.5737, 127.0116], "11140550": [37.5837, 127.0016], "11140560": [37.5637, 127.0216],
  "11170510": [37.5476, 127.0474], "11170520": [37.5376, 127.0574], "11170530": [37.5276, 127.0674],
  "11170540": [37.5576, 127.0574], "11170550": [37.5676, 127.0474], "11170560": [37.5476, 127.0674],
  "11200510": [37.5365, 127.0854], "11200520": [37.5265, 127.0954], "11200530": [37.5165, 127.1054],
  "11200540": [37.5465, 127.0954], "11200550": [37.5565, 127.0854], "11200560": [37.5365, 127.1054],
  "11215710": [37.5544, 127.1454], "11215720": [37.5444, 127.1554], "11215730": [37.5344, 127.1654],
  "11215740": [37.5644, 127.1554], "11215750": [37.5744, 127.1454], "11215760": [37.5544, 127.1654],
  "11230510": [37.4954, 127.1266], "11230520": [37.4854, 127.1366], "11230530": [37.4754, 127.1466],
  "11230540": [37.5054, 127.1366], "11230550": [37.5154, 127.1266], "11230560": [37.4954, 127.1466],
  "11260510": [37.5143, 127.1066], "11260520": [37.5043, 127.1166], "11260530": [37.4943, 127.1266],
  "11260540": [37.5243, 127.1166], "11260550": [37.5343, 127.1066], "11260560": [37.5143, 127.1266],
  "11290510": [37.4832, 126.9522], "11290520": [37.4732, 126.9622], "11290530": [37.4632, 126.9722],
  "11290540": [37.4932, 126.9622], "11290550": [37.5032, 126.9522], "11290560": [37.4832, 126.9722],
  "11305510": [37.5121, 126.9178], "11305520": [37.5021, 126.9278], "11305530": [37.4921, 126.9378],
  "11305540": [37.5221, 126.9278], "11305550": [37.5321, 126.9178], "11305560": [37.5121, 126.9378],
  "11320510": [37.5610, 126.8834], "11320520": [37.5510, 126.8934], "11320530": [37.5410, 126.9034],
  "11320540": [37.5710, 126.8934], "11320550": [37.5810, 126.8834], "11320560": [37.5610, 126.9034],
  "11350510": [37.5799, 126.9290], "11350520": [37.5699, 126.9390], "11350530": [37.5599, 126.9490],
  "11350540": [37.5899, 126.9390], "11350550": [37.5999, 126.9290], "11350560": [37.5799, 126.9490],
  "11380510": [37.5988, 126.9746], "11380520": [37.5888, 126.9846], "11380530": [37.5788, 126.9946],
  "11380540": [37.6088, 126.9846], "11380550": [37.6188, 126.9746], "11380560": [37.5988, 126.9946],
  "11410510": [37.6377, 127.0202], "11410520": [37.6277, 127.0302], "11410530": [37.6177, 127.0402],
  "11410540": [37.6477, 127.0302], "11410550": [37.6577, 127.0202], "11410560": [37.6377, 127.0402],
  "11440510": [37.6166, 127.0558], "11440520": [37.6066, 127.0658], "11440530": [37.5966, 127.0758],
  "11440540": [37.6266, 127.0658], "11440550": [37.6366, 127.0558], "11440560": [37.6166, 127.0758],
  "11470510": [37.5755, 127.0914], "11470520": [37.5655, 127.1014], "11470530": [37.5555, 127.1114],
  "11470540": [37.5855, 127.1014], "11470550": [37.5955, 127.0914], "11470560": [37.5755, 127.1114],
  "11500710": [37.6544, 127.0570], "11500720": [37.6444, 127.0670], "11500730": [37.6344, 127.0770],
  "11500740": [37.6644, 127.0670], "11500750": [37.6744, 127.0570], "11500760": [37.6544, 127.0770],
  "11530510": [37.6333, 126.9126], "11530520": [37.6233, 126.9226], "11530530": [37.6133, 126.9326],
  "11530540": [37.6433, 126.9226], "11530550": [37.6533, 126.9126], "11530560": [37.6333, 126.9326],
  "11545710": [37.6422, 126.9382], "11545720": [37.6322, 126.9482], "11545730": [37.6222, 126.9582],
  "11545740": [37.6522, 126.9482], "11545750": [37.6622, 126.9382], "11545760": [37.6422, 126.9582],
  "11560510": [37.6111, 126.9938], "11560520": [37.6011, 127.0038], "11560530": [37.5911, 127.0138],
  "11560540": [37.6211, 127.0038], "11560550": [37.6311, 126.9938], "11560560": [37.6111, 127.0138],
  "11590510": [37.6600, 127.0126], "11590520": [37.6500, 127.0226], "11590530": [37.6400, 127.0326],
  "11590540": [37.6700, 127.0226], "11590550": [37.6800, 127.0126], "11590560": [37.6600, 127.0326],
  "11620510": [37.6389, 127.0682], "11620520": [37.6289, 127.0782], "11620530": [37.6189, 127.0882],
  "11620540": [37.6489, 127.0782], "11620550": [37.6589, 127.0682], "11620560": [37.6389, 127.0882],
  "11650510": [37.6078, 127.0938], "11650520": [37.5978, 127.1038], "11650530": [37.5878, 127.1138],
  "11650540": [37.6178, 127.1038], "11650550": [37.6278, 127.0938], "11650560": [37.6078, 127.1138],
  "11710510": [37.4743, 127.0378], "11710520": [37.4643, 127.0478], "11710530": [37.4543, 127.0578],
  "11710540": [37.4843, 127.0478], "11710550": [37.4943, 127.0378], "11710560": [37.4743, 127.0578],
}

interface ExplainModalProps {
  dong: Dong | null
  clusters: Cluster[]
  onClose: () => void
}

function ExplainModal({ dong, clusters, onClose }: ExplainModalProps) {
  const [explanation, setExplanation] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!dong) return

    async function fetchExplanation() {
      setLoading(true)
      setError(null)
      try {
        const mainCluster = clusters.find(c => c.name === dong.대표특징)
        const subCluster = clusters.find(c => c.name === dong.보조특징)

        const res = await fetch('/api/explain-dong', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dong, mainCluster, subCluster })
        })

        if (!res.ok) {
          const data = await res.json()
          throw new Error(data.error || '설명 생성 실패')
        }

        const data = await res.json()
        setExplanation(data.explanation)
      } catch (err) {
        setError(err instanceof Error ? err.message : '오류 발생')
      } finally {
        setLoading(false)
      }
    }

    fetchExplanation()
  }, [dong, clusters])

  if (!dong) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[9999] p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] overflow-hidden">
        <div className="flex justify-between items-center p-4 border-b">
          <h2 className="text-xl font-bold">
            {dong.시군구} {dong.행정동}
            <span 
              className="ml-2 px-2 py-1 text-sm rounded-full text-white"
              style={{ backgroundColor: CLUSTER_COLORS[dong.대표특징] || '#607D8B' }}
            >
              {dong.대표특징}
            </span>
          </h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 text-2xl">&times;</button>
        </div>
        
        <div className="p-4 overflow-y-auto max-h-[60vh]">
          {loading && (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mr-3"></div>
              <span>AI가 분석 중입니다...</span>
            </div>
          )}
          
          {error && (
            <div className="bg-red-50 border border-red-200 rounded p-4 text-red-800">
              {error}
            </div>
          )}
          
          {explanation && (
            <div className="prose prose-sm max-w-none">
              {explanation.split('\n').map((line, i) => {
                if (line.startsWith('## ')) {
                  return <h2 key={i} className="text-xl font-bold mt-4 mb-2">{line.replace('## ', '')}</h2>
                }
                if (line.startsWith('**') && line.endsWith('**')) {
                  return <p key={i} className="font-bold mt-3">{line.replace(/\*\*/g, '')}</p>
                }
                if (line.startsWith('1. ') || line.startsWith('2. ') || line.startsWith('3. ')) {
                  return <p key={i} className="font-semibold mt-3 text-blue-800">{line}</p>
                }
                if (line.startsWith('   - ')) {
                  return <p key={i} className="ml-4 text-gray-700">{line.replace('   - ', '• ')}</p>
                }
                if (line.trim()) {
                  return <p key={i} className="my-1">{line}</p>
                }
                return null
              })}
            </div>
          )}
        </div>
        
        <div className="p-4 border-t bg-gray-50 flex justify-between">
          <a 
            href={`/dong/${dong.행정동코드}`}
            className="text-blue-600 hover:underline"
          >
            상세 페이지로 이동 →
          </a>
          <button 
            onClick={onClose}
            className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  )
}

export default function MapPage() {
  const [dongs, setDongs] = useState<Dong[]>([])
  const [clusters, setClusters] = useState<Cluster[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedCluster, setSelectedCluster] = useState<string>('')
  const [mounted, setMounted] = useState(false)
  const [selectedDong, setSelectedDong] = useState<Dong | null>(null)

  useEffect(() => {
    setMounted(true)
    async function loadData() {
      try {
        await fetch('/api/sample')
        const [dongsRes, clustersRes] = await Promise.all([
          fetch('/api/results/sample/dongs'),
          fetch('/api/results/sample/clusters')
        ])
        setDongs(await dongsRes.json())
        setClusters(await clustersRes.json())
      } catch (err) {
        console.error('데이터 로드 실패:', err)
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [])

  if (!mounted || loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  const clusterNames = [...new Set(dongs.map(d => d.대표특징))].filter(c => c !== '소규모(제외)')

  const filteredDongs = selectedCluster 
    ? dongs.filter(d => d.대표특징 === selectedCluster)
    : dongs.filter(d => d.대표특징 !== '소규모(제외)')

  const getCoords = (dong: Dong): [number, number] | null => {
    const coords = SEOUL_DONG_COORDS[dong.행정동코드]
    if (coords) return coords
    
    const prefix = dong.행정동코드.substring(0, 5)
    for (const [code, coord] of Object.entries(SEOUL_DONG_COORDS)) {
      if (code.startsWith(prefix)) {
        const offset = (parseInt(dong.행정동코드.slice(-3)) % 10) * 0.003
        return [coord[0] + offset, coord[1] + offset]
      }
    }
    return null
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">지도</h1>
          <p className="mt-2 text-gray-600">
            행정동을 클릭하면 AI가 해당 동의 특징과 전략을 분석합니다.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-sm text-gray-500">필터:</span>
          <button
            onClick={() => setSelectedCluster('')}
            className={`px-3 py-1 rounded-full text-sm ${!selectedCluster ? 'bg-gray-800 text-white' : 'bg-gray-100 text-gray-700'}`}
          >
            전체
          </button>
          {clusterNames.map(cluster => (
            <button
              key={cluster}
              onClick={() => setSelectedCluster(cluster)}
              className="px-3 py-1 rounded-full text-sm text-white"
              style={{ 
                backgroundColor: selectedCluster === cluster 
                  ? CLUSTER_COLORS[cluster] 
                  : `${CLUSTER_COLORS[cluster]}80`
              }}
            >
              {cluster}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-lg shadow overflow-hidden" style={{ height: '600px' }}>
        <MapContainer
          center={[37.5665, 126.9780]}
          zoom={11}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {filteredDongs.map(dong => {
            const coords = getCoords(dong)
            if (!coords) return null
            
            return (
              <CircleMarker
                key={dong.행정동코드}
                center={coords}
                radius={8}
                fillColor={CLUSTER_COLORS[dong.대표특징] || '#607D8B'}
                color="#fff"
                weight={2}
                opacity={1}
                fillOpacity={0.8}
                eventHandlers={{
                  click: () => setSelectedDong(dong)
                }}
              >
                <Popup>
                  <div className="text-sm">
                    <p className="font-bold">{dong.시군구} {dong.행정동}</p>
                    <p>
                      <span 
                        className="px-2 py-0.5 rounded text-white text-xs"
                        style={{ backgroundColor: CLUSTER_COLORS[dong.대표특징] }}
                      >
                        {dong.대표특징}
                      </span>
                      {' '}{dong['대표특징 강도 해석']}
                    </p>
                    <p className="text-gray-600">업소 {dong.업소수?.toLocaleString()}개</p>
                    <button 
                      onClick={() => setSelectedDong(dong)}
                      className="text-blue-600 hover:underline mt-1"
                    >
                      AI 분석 보기 →
                    </button>
                  </div>
                </Popup>
              </CircleMarker>
            )
          })}
        </MapContainer>
      </div>

      <div className="bg-white rounded-lg shadow p-4">
        <h2 className="font-semibold mb-2">범례</h2>
        <div className="flex flex-wrap gap-4">
          {clusterNames.map(cluster => (
            <div key={cluster} className="flex items-center gap-2">
              <div 
                className="w-4 h-4 rounded-full"
                style={{ backgroundColor: CLUSTER_COLORS[cluster] }}
              />
              <span className="text-sm">{cluster}</span>
            </div>
          ))}
        </div>
      </div>

      {selectedDong && (
        <ExplainModal 
          dong={selectedDong} 
          clusters={clusters}
          onClose={() => setSelectedDong(null)} 
        />
      )}
    </div>
  )
}
