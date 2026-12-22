'use client'

import { useEffect, useState, useMemo, useRef } from 'react'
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
const CircleMarker = dynamic(
  () => import('react-leaflet').then((mod) => mod.CircleMarker),
  { ssr: false }
)

import 'leaflet/dist/leaflet.css'

interface Store {
  id: string
  lat: number
  lng: number
  dongCode: string
  type: string
}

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

interface ChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
  dongInfo?: Dong
  clusterInfo?: Cluster
}

function RadarChart({ dong }: { dong: Dong }) {
  const size = 180
  const center = size / 2
  const radius = 60
  
  const labels = ['가족', '생활', '1인', '오피스', '건강']
  const values = [
    dong.가족지수 || 0,
    dong.생활지수 || 0,
    dong['1인지수'] || 0,
    dong.오피스지수 || 0,
    dong.건강지수 || 0
  ]
  
  const maxValue = Math.max(...values, 3)
  const angleStep = (2 * Math.PI) / 5
  const startAngle = -Math.PI / 2
  
  const getPoint = (index: number, value: number) => {
    const angle = startAngle + index * angleStep
    const r = (value / maxValue) * radius
    return { x: center + r * Math.cos(angle), y: center + r * Math.sin(angle) }
  }
  
  const getLabelPoint = (index: number) => {
    const angle = startAngle + index * angleStep
    const r = radius + 25
    return { x: center + r * Math.cos(angle), y: center + r * Math.sin(angle) }
  }
  
  const dataPoints = values.map((v, i) => getPoint(i, v))
  const pathD = dataPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z'
  
  const baselinePoints = Array.from({ length: 5 }, (_, i) => getPoint(i, 1))
  const baselinePath = baselinePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z'
  
  return (
    <svg width={size} height={size} className="mx-auto">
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
      
      <path d={pathD} fill="rgba(59, 130, 246, 0.3)" stroke="#3b82f6" strokeWidth="2" />
      
      {dataPoints.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="4" fill="#3b82f6" />)}
      
      {labels.map((label, i) => {
        const lp = getLabelPoint(i)
        return <text key={i} x={lp.x} y={lp.y} textAnchor="middle" dominantBaseline="middle" style={{ fontSize: '10px' }} className="fill-gray-600">{label}</text>
      })}
      
      <text x={size - 5} y={size - 5} textAnchor="end" style={{ fontSize: '8px' }} className="fill-orange-500">— 평균(1)</text>
    </svg>
  )
}

function ClusterRadarChart({ cluster }: { cluster: Cluster }) {
  const size = 160
  const center = size / 2
  const radius = 50
  
  const labels = ['가족', '생활', '1인', '오피스', '건강']
  const values = [
    cluster.median_index?.가족지수 || 0,
    cluster.median_index?.생활지수 || 0,
    cluster.median_index?.['1인지수'] || 0,
    cluster.median_index?.오피스지수 || 0,
    cluster.median_index?.건강지수 || 0
  ]
  
  const maxValue = Math.max(...values, 3)
  const angleStep = (2 * Math.PI) / 5
  const startAngle = -Math.PI / 2
  
  const getPoint = (index: number, value: number) => {
    const angle = startAngle + index * angleStep
    const r = (value / maxValue) * radius
    return { x: center + r * Math.cos(angle), y: center + r * Math.sin(angle) }
  }
  
  const getLabelPoint = (index: number) => {
    const angle = startAngle + index * angleStep
    const r = radius + 22
    return { x: center + r * Math.cos(angle), y: center + r * Math.sin(angle) }
  }
  
  const dataPoints = values.map((v, i) => getPoint(i, v))
  const pathD = dataPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z'
  const baselinePoints = Array.from({ length: 5 }, (_, i) => getPoint(i, 1))
  const baselinePath = baselinePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z'
  
  return (
    <svg width={size} height={size} className="mx-auto">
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
      <path d={pathD} fill="rgba(16, 185, 129, 0.3)" stroke="#10b981" strokeWidth="2" />
      {dataPoints.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="3" fill="#10b981" />)}
      {labels.map((label, i) => {
        const lp = getLabelPoint(i)
        return <text key={i} x={lp.x} y={lp.y} textAnchor="middle" dominantBaseline="middle" style={{ fontSize: '10px' }} className="fill-gray-600">{label}</text>
      })}
    </svg>
  )
}

function ZoomHandlerInner({ onZoomChange }: { onZoomChange: (zoom: number) => void }) {
  const { useMapEvents } = require('react-leaflet')
  const map = useMapEvents({
    zoomend: () => {
      onZoomChange(map.getZoom())
    }
  })
  return null
}

const ZoomHandler = dynamic(() => Promise.resolve(ZoomHandlerInner), { ssr: false })

export default function MapPage() {
  const [dongs, setDongs] = useState<Dong[]>([])
  const [clusters, setClusters] = useState<Cluster[]>([])
  const [geoData, setGeoData] = useState<GeoJSONData | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedCluster, setSelectedCluster] = useState<string>('')
  const [mounted, setMounted] = useState(false)
  const [mapKey, setMapKey] = useState(0)
  
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [inputMessage, setInputMessage] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [selectedDong, setSelectedDong] = useState<Dong | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [zoomLevel, setZoomLevel] = useState(11)
  const chatEndRef = useRef<HTMLDivElement>(null)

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

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatMessages])

  const visibleStores = useMemo(() => {
    try {
      if (!geoData || !dongs.length || zoomLevel < 14) return []
      
      const generatedStores: Store[] = []
      const storeTypes = ['음식', '소매', '서비스', '의료', '교육']
      
      const targetDongs = selectedDong 
        ? [selectedDong] 
        : (selectedCluster ? dongs.filter(d => d.대표특징 === selectedCluster).slice(0, 5) : dongs.slice(0, 5))
      
      targetDongs.forEach(dong => {
        if (!dong || dong.대표특징 === '소규모(제외)') return
        
        const feature = geoData.features.find(f => f.properties?.temp === `${dong.시군구} ${dong.행정동}`)
        if (!feature?.geometry?.coordinates) return
        
        const coords = feature.geometry.coordinates
        if (!Array.isArray(coords) || coords.length === 0) return
        
        let polygon: number[][] = []
        if (Array.isArray(coords[0]) && Array.isArray(coords[0][0]) && typeof coords[0][0][0] === 'number') {
          polygon = coords[0] as number[][]
        } else if (Array.isArray(coords[0]) && Array.isArray(coords[0][0]) && Array.isArray(coords[0][0][0])) {
          polygon = (coords[0] as unknown as number[][][])[0]
        }
        
        if (!polygon.length) return
        
        const bounds = polygon.reduce((acc, coord) => {
          if (!Array.isArray(coord) || coord.length < 2) return acc
          const [lng, lat] = coord
          if (typeof lng !== 'number' || typeof lat !== 'number') return acc
          return {
            minLat: Math.min(acc.minLat, lat),
            maxLat: Math.max(acc.maxLat, lat),
            minLng: Math.min(acc.minLng, lng),
            maxLng: Math.max(acc.maxLng, lng)
          }
        }, { minLat: 90, maxLat: -90, minLng: 180, maxLng: -180 })
        
        if (bounds.minLat === 90) return
        
        const storeCount = Math.min(dong.업소수 || 30, 30)
        for (let i = 0; i < storeCount; i++) {
          generatedStores.push({
            id: `${dong.행정동코드}-${i}`,
            lat: bounds.minLat + Math.random() * (bounds.maxLat - bounds.minLat),
            lng: bounds.minLng + Math.random() * (bounds.maxLng - bounds.minLng),
            dongCode: dong.행정동코드,
            type: storeTypes[Math.floor(Math.random() * storeTypes.length)]
          })
        }
      })
      
      return generatedStores
    } catch (e) {
      console.error('visibleStores error:', e)
      return []
    }
  }, [geoData, dongs, zoomLevel, selectedDong, selectedCluster])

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

  const handleDongClick = async (dong: Dong) => {
    setSelectedDong(dong)
    
    const mainCluster = clusters.find(c => c.name === dong.대표특징)
    const subCluster = clusters.find(c => c.name === dong.보조특징)
    
    const systemMsg: ChatMessage = {
      role: 'system',
      content: `📍 ${dong.시군구} ${dong.행정동} 분석을 시작합니다...`,
      dongInfo: dong
    }
    setChatMessages(prev => [...prev, systemMsg])
    setIsTyping(true)

    try {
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
      const assistantMsg: ChatMessage = {
        role: 'assistant',
        content: data.explanation,
        dongInfo: dong,
        clusterInfo: mainCluster
      }
      setChatMessages(prev => [...prev, assistantMsg])
    } catch (err) {
      const errorMsg: ChatMessage = {
        role: 'assistant',
        content: `오류: ${err instanceof Error ? err.message : '알 수 없는 오류'}`
      }
      setChatMessages(prev => [...prev, errorMsg])
    } finally {
      setIsTyping(false)
    }
  }

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || isTyping) return

    const userMsg: ChatMessage = {
      role: 'user',
      content: inputMessage
    }
    setChatMessages(prev => [...prev, userMsg])
    const currentMessage = inputMessage
    setInputMessage('')
    setIsTyping(true)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: currentMessage,
          dong: selectedDong,
          history: chatMessages.slice(-10),
          allDongs: dongs
        })
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || '응답 생성 실패')
      }

      const data = await res.json()
      
      if (data.foundDong && !selectedDong) {
        const found = dongs.find(d => d.행정동코드 === data.foundDong.행정동코드)
        if (found) {
          setSelectedDong(found)
          if (data.searchResult) {
            setChatMessages(prev => [...prev, {
              role: 'system',
              content: `🔍 "${data.searchResult.name}" → ${found.시군구} ${found.행정동} 찾음`
            }])
          }
        }
      }
      
      const foundDongData = data.foundDong 
        ? dongs.find(d => d.행정동코드 === data.foundDong.행정동코드) 
        : (selectedDong || undefined)
      
      const assistantMsg: ChatMessage = {
        role: 'assistant',
        content: data.response,
        dongInfo: foundDongData
      }
      setChatMessages(prev => [...prev, assistantMsg])
    } catch (err) {
      const errorMsg: ChatMessage = {
        role: 'assistant',
        content: `오류: ${err instanceof Error ? err.message : '알 수 없는 오류'}`
      }
      setChatMessages(prev => [...prev, errorMsg])
    } finally {
      setIsTyping(false)
    }
  }

  if (!mounted || loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  const clusterNames = [...new Set(dongs.map(d => d.대표특징))].filter(c => c !== '소규모(제외)')

  const getStyle = (feature: GeoJSONFeature) => {
    const dongName = feature.properties.temp
    const dong = dongMap.get(dongName)
    const color = dong ? CLUSTER_COLORS[dong.대표특징] || '#607D8B' : '#CCCCCC'
    const isSelected = selectedDong && dong && dong.행정동코드 === selectedDong.행정동코드
    
    return {
      fillColor: color,
      weight: isSelected ? 3 : 1,
      opacity: 1,
      color: isSelected ? '#000' : '#fff',
      fillOpacity: isSelected ? 0.9 : 0.7
    }
  }

  const onEachFeature = (feature: GeoJSONFeature, layer: L.Layer) => {
    const dongName = feature.properties.temp
    const dong = dongMap.get(dongName)
    
    if (dong) {
      layer.on({
        click: () => handleDongClick(dong),
        mouseover: (e: L.LeafletMouseEvent) => {
          const target = e.target as L.Path
          target.setStyle({ weight: 3, fillOpacity: 0.9 })
        },
        mouseout: (e: L.LeafletMouseEvent) => {
          const target = e.target as L.Path
          const isSelected = selectedDong && dong.행정동코드 === selectedDong.행정동코드
          target.setStyle({ 
            weight: isSelected ? 3 : 1, 
            fillOpacity: isSelected ? 0.9 : 0.7 
          })
        }
      })
    }
  }

  const filteredDongs = selectedCluster 
    ? dongs.filter(d => d.대표특징 === selectedCluster && d.대표특징 !== '소규모(제외)')
    : dongs.filter(d => d.대표특징 !== '소규모(제외)')

  return (
    <div className="flex h-[calc(100vh-80px)] gap-4">
      {/* 왼쪽: 지도 영역 */}
      <div className="flex-1 flex flex-col space-y-4">
        <div className="bg-white rounded-lg shadow p-3">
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

        <div className="bg-white rounded-lg shadow overflow-hidden relative" style={{ height: '400px' }}>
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
            <ZoomHandler onZoomChange={setZoomLevel} />
            {zoomLevel >= 14 && visibleStores.map(store => (
              <CircleMarker
                key={store.id}
                center={[store.lat, store.lng]}
                radius={3}
                fillColor="#ff6b6b"
                color="#fff"
                weight={1}
                fillOpacity={0.8}
              />
            ))}
          </MapContainer>
          {zoomLevel >= 14 && (
            <div className="absolute bottom-2 left-2 bg-white px-2 py-1 rounded shadow text-xs z-[1000]">
              업소 {visibleStores.length.toLocaleString()}개 표시 중
            </div>
          )}
          {zoomLevel < 14 && (
            <div className="absolute bottom-2 left-2 bg-white px-2 py-1 rounded shadow text-xs z-[1000]">
              확대하면 업소 위치 표시
            </div>
          )}
        </div>

        {/* 행정동 표 */}
        <div className="bg-white rounded-lg shadow flex flex-col" style={{ height: '280px' }}>
          <div className="flex items-center gap-2 p-2 border-b">
            <h3 className="font-semibold text-sm">행정동 표</h3>
            <input
              type="text"
              placeholder="검색..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="flex-1 px-2 py-1 text-xs border rounded focus:ring-1 focus:ring-blue-500"
            />
            <span className="text-xs text-gray-500">{filteredDongs.filter(d => searchTerm ? (d.행정동.includes(searchTerm) || d.시군구.includes(searchTerm)) : true).length}개</span>
            <a href="/api/export/sample" download className="px-2 py-1 text-xs bg-green-500 text-white rounded hover:bg-green-600">CSV</a>
          </div>
          <div className="flex-1 overflow-auto">
            <table className="min-w-full text-xs">
              <thead className="bg-gray-50 sticky top-0">
                <tr>
                  <th className="px-2 py-1.5 text-left font-medium text-gray-500">시군구</th>
                  <th className="px-2 py-1.5 text-left font-medium text-gray-500">행정동</th>
                  <th className="px-2 py-1.5 text-left font-medium text-gray-500">대표특징</th>
                  <th className="px-2 py-1.5 text-right font-medium text-gray-500">업소수</th>
                  <th className="px-2 py-1.5 text-right font-medium text-gray-500">가족</th>
                  <th className="px-2 py-1.5 text-right font-medium text-gray-500">생활</th>
                  <th className="px-2 py-1.5 text-right font-medium text-gray-500">1인</th>
                  <th className="px-2 py-1.5 text-right font-medium text-gray-500">오피스</th>
                  <th className="px-2 py-1.5 text-right font-medium text-gray-500">건강</th>
                  <th className="px-2 py-1.5 text-center font-medium text-gray-500">분석</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredDongs.filter(d => searchTerm ? (d.행정동.includes(searchTerm) || d.시군구.includes(searchTerm)) : true).map(dong => (
                  <tr 
                    key={dong.행정동코드} 
                    className={`hover:bg-gray-50 cursor-pointer ${selectedDong?.행정동코드 === dong.행정동코드 ? 'bg-blue-50' : ''}`}
                    onClick={() => handleDongClick(dong)}
                  >
                    <td className="px-2 py-1.5">{dong.시군구}</td>
                    <td className="px-2 py-1.5 font-medium">{dong.행정동}</td>
                    <td className="px-2 py-1.5">
                      <span className="px-1.5 py-0.5 text-[10px] rounded-full text-white" style={{ backgroundColor: CLUSTER_COLORS[dong.대표특징] || '#607D8B' }}>
                        {dong.대표특징}
                      </span>
                    </td>
                    <td className="px-2 py-1.5 text-right">{dong.업소수?.toLocaleString()}</td>
                    <td className="px-2 py-1.5 text-right text-gray-600">{dong.가족지수?.toFixed(1)}</td>
                    <td className="px-2 py-1.5 text-right text-gray-600">{dong.생활지수?.toFixed(1)}</td>
                    <td className="px-2 py-1.5 text-right text-gray-600">{dong['1인지수']?.toFixed(1)}</td>
                    <td className="px-2 py-1.5 text-right text-gray-600">{dong.오피스지수?.toFixed(1)}</td>
                    <td className="px-2 py-1.5 text-right text-gray-600">{dong.건강지수?.toFixed(1)}</td>
                    <td className="px-2 py-1.5 text-center">
                      <button className="px-1.5 py-0.5 text-[10px] bg-blue-500 text-white rounded hover:bg-blue-600">AI</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 오른쪽: AI 대화창 */}
      <div className="w-[420px] flex flex-col bg-white rounded-lg shadow">
        <div className="p-4 border-b bg-gradient-to-r from-blue-600 to-blue-700 rounded-t-lg">
          <h2 className="text-lg font-bold text-white">AI 상권 분석</h2>
          <p className="text-blue-100 text-sm">
            {selectedDong 
              ? `${selectedDong.시군구} ${selectedDong.행정동} 분석 중`
              : '지도에서 행정동을 클릭하세요'}
          </p>
        </div>

        {/* 선택된 동 정보 카드 */}
        {selectedDong && (
          <div className="p-3 border-b bg-gray-50">
            <div className="flex items-center justify-between mb-3">
              <div>
                <span className="font-bold">{selectedDong.시군구} {selectedDong.행정동}</span>
                <span 
                  className="ml-2 px-2 py-0.5 text-xs rounded-full text-white"
                  style={{ backgroundColor: CLUSTER_COLORS[selectedDong.대표특징] }}
                >
                  {selectedDong.대표특징}
                </span>
              </div>
              <span className="text-sm text-gray-500">업소 {selectedDong.업소수?.toLocaleString()}개</span>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-[90px] space-y-0.5 text-xs shrink-0">
                <div className="flex justify-between py-0.5">
                  <span className="text-gray-500">가족</span>
                  <span className="font-bold text-blue-600">{selectedDong.가족지수?.toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-0.5">
                  <span className="text-gray-500">생활</span>
                  <span className="font-bold text-blue-600">{selectedDong.생활지수?.toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-0.5">
                  <span className="text-gray-500">1인</span>
                  <span className="font-bold text-blue-600">{selectedDong['1인지수']?.toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-0.5">
                  <span className="text-gray-500">오피스</span>
                  <span className="font-bold text-blue-600">{selectedDong.오피스지수?.toFixed(2)}</span>
                </div>
                <div className="flex justify-between py-0.5">
                  <span className="text-gray-500">건강</span>
                  <span className="font-bold text-blue-600">{selectedDong.건강지수?.toFixed(2)}</span>
                </div>
              </div>
              <div className="flex-1 flex justify-center">
                <RadarChart dong={selectedDong} />
              </div>
            </div>
          </div>
        )}

        {/* 채팅 메시지 영역 */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {chatMessages.length === 0 && (
            <div className="text-center text-gray-400 mt-8">
              <div className="text-4xl mb-4">🏢</div>
              <p className="font-medium">아파트명이나 동이름을 입력하세요</p>
              <p className="text-sm mt-1">예: 헬리오시티, 잠실엘스, 여의동</p>
              <p className="text-xs mt-3">또는 지도에서 행정동을 클릭</p>
            </div>
          )}
          
          {chatMessages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[90%] rounded-lg p-3 ${
                msg.role === 'user' 
                  ? 'bg-blue-600 text-white' 
                  : msg.role === 'system'
                    ? 'bg-yellow-50 text-yellow-800 border border-yellow-200'
                    : 'bg-gray-100 text-gray-800'
              }`}>
                {msg.role === 'assistant' ? (
                  <div className="prose prose-sm max-w-none">
                    {(msg.dongInfo || msg.clusterInfo) && (
                      <div className="mb-3 p-2 bg-white rounded-lg border">
                        <div className="flex gap-2">
                          {msg.dongInfo && (
                            <div className="flex-1 text-center">
                              <p className="text-xs font-semibold text-blue-600 mb-1">{msg.dongInfo.행정동}</p>
                              <RadarChart dong={msg.dongInfo} />
                            </div>
                          )}
                          {msg.clusterInfo && (
                            <div className="flex-1 text-center">
                              <p className="text-xs font-semibold text-green-600 mb-1">{msg.clusterInfo.name} 평균</p>
                              <ClusterRadarChart cluster={msg.clusterInfo} />
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                    {msg.content.split('\n').map((line, j) => {
                      if (line.startsWith('## ')) {
                        return <h3 key={j} className="text-base font-bold mt-3 mb-1">{line.replace('## ', '')}</h3>
                      }
                      if (line.startsWith('**') && line.endsWith('**')) {
                        return <p key={j} className="font-bold mt-2">{line.replace(/\*\*/g, '')}</p>
                      }
                      if (line.match(/^\d\. /)) {
                        return <p key={j} className="font-semibold mt-2 text-blue-700">{line}</p>
                      }
                      if (line.startsWith('   - ')) {
                        return <p key={j} className="ml-3 text-gray-600">{line.replace('   - ', '• ')}</p>
                      }
                      if (line.trim()) {
                        return <p key={j} className="my-1">{line}</p>
                      }
                      return null
                    })}
                  </div>
                ) : (
                  <span className="text-sm">{msg.content}</span>
                )}
              </div>
            </div>
          ))}
          
          {isTyping && (
            <div className="flex justify-start">
              <div className="bg-gray-100 rounded-lg p-3">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                </div>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* 입력창 */}
        <div className="p-4 border-t">
          <div className="flex gap-2">
            <input
              type="text"
              value={inputMessage}
              onChange={e => setInputMessage(e.target.value)}
              onKeyPress={e => e.key === 'Enter' && handleSendMessage()}
              placeholder={selectedDong ? "추가 질문을 입력하세요..." : "아파트명 또는 동이름 입력..."}
              disabled={isTyping}
              className="flex-1 px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
            />
            <button
              onClick={handleSendMessage}
              disabled={isTyping || !inputMessage.trim()}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              전송
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
