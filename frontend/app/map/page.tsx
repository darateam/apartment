'use client'

import { useEffect, useState, useMemo } from 'react'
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
const GeoJSON = dynamic(
  () => import('react-leaflet').then((mod) => mod.GeoJSON),
  { ssr: false }
)

import 'leaflet/dist/leaflet.css'

interface GeoJSONFeature {
  type: string
  properties: {
    adm_nm: string
    adm_cd: string
    sggnm: string
    temp: string
  }
  geometry: {
    type: string
    coordinates: number[][][]
  }
}

interface GeoJSONData {
  type: string
  features: GeoJSONFeature[]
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
    const currentDong = dong

    async function fetchExplanation() {
      setLoading(true)
      setError(null)
      try {
        const mainCluster = clusters.find(c => c.name === currentDong.대표특징)
        const subCluster = clusters.find(c => c.name === currentDong.보조특징)

        const res = await fetch('/api/explain-dong', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dong: currentDong, mainCluster, subCluster })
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
  const [geoData, setGeoData] = useState<GeoJSONData | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedCluster, setSelectedCluster] = useState<string>('')
  const [mounted, setMounted] = useState(false)
  const [selectedDong, setSelectedDong] = useState<Dong | null>(null)
  const [mapKey, setMapKey] = useState(0)

  useEffect(() => {
    setMounted(true)
    async function loadData() {
      try {
        await fetch('/api/sample')
        const [dongsRes, clustersRes, geoRes] = await Promise.all([
          fetch('/api/results/sample/dongs'),
          fetch('/api/results/sample/clusters'),
          fetch('/seoul-dong-only.geojson')
        ])
        setDongs(await dongsRes.json())
        setClusters(await clustersRes.json())
        setGeoData(await geoRes.json())
      } catch (err) {
        console.error('데이터 로드 실패:', err)
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [])

  const dongMap = useMemo(() => {
    const map = new Map<string, Dong>()
    dongs.forEach(dong => {
      const key = `${dong.시군구} ${dong.행정동}`
      map.set(key, dong)
    })
    return map
  }, [dongs])

  const filteredGeoData = useMemo(() => {
    if (!geoData) return null
    
    const filtered = {
      ...geoData,
      features: geoData.features.filter(feature => {
        const dongName = feature.properties.temp
        const dong = dongMap.get(dongName)
        if (!dong || dong.대표특징 === '소규모(제외)') return false
        if (selectedCluster && dong.대표특징 !== selectedCluster) return false
        return true
      })
    }
    return filtered
  }, [geoData, dongMap, selectedCluster])

  useEffect(() => {
    setMapKey(prev => prev + 1)
  }, [selectedCluster, filteredGeoData])

  if (!mounted || loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  const clusterNames = [...new Set(dongs.map(d => d.대표특징))].filter(c => c !== '소규모(제외)')

  const getStyle = (feature: GeoJSONFeature) => {
    const dongName = feature.properties.temp
    const dong = dongMap.get(dongName)
    const color = dong ? CLUSTER_COLORS[dong.대표특징] || '#607D8B' : '#CCCCCC'
    
    return {
      fillColor: color,
      weight: 1,
      opacity: 1,
      color: '#fff',
      fillOpacity: 0.7
    }
  }

  const onEachFeature = (feature: GeoJSONFeature, layer: L.Layer) => {
    const dongName = feature.properties.temp
    const dong = dongMap.get(dongName)
    
    if (dong) {
      layer.bindPopup(`
        <div class="text-sm">
          <p class="font-bold">${dong.시군구} ${dong.행정동}</p>
          <p>
            <span style="background-color: ${CLUSTER_COLORS[dong.대표특징]}; padding: 2px 8px; border-radius: 4px; color: white; font-size: 12px;">
              ${dong.대표특징}
            </span>
            ${dong['대표특징 강도 해석']}
          </p>
          <p style="color: #666;">업소 ${dong.업소수?.toLocaleString()}개</p>
        </div>
      `)
      
      layer.on({
        click: () => setSelectedDong(dong),
        mouseover: (e: L.LeafletMouseEvent) => {
          const target = e.target as L.Path
          target.setStyle({
            weight: 3,
            fillOpacity: 0.9
          })
        },
        mouseout: (e: L.LeafletMouseEvent) => {
          const target = e.target as L.Path
          target.setStyle({
            weight: 1,
            fillOpacity: 0.7
          })
        }
      })
    }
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
          {filteredGeoData && (
            <GeoJSON
              key={mapKey}
              data={filteredGeoData as GeoJSON.GeoJsonObject}
              style={getStyle as L.StyleFunction}
              onEachFeature={onEachFeature as L.GeoJSONOptions['onEachFeature']}
            />
          )}
        </MapContainer>
      </div>

      <div className="bg-white rounded-lg shadow p-4">
        <h2 className="font-semibold mb-2">범례</h2>
        <div className="flex flex-wrap gap-4">
          {clusterNames.map(cluster => (
            <div key={cluster} className="flex items-center gap-2">
              <div 
                className="w-4 h-4 rounded"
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
