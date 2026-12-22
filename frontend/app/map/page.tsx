'use client'

import { useEffect, useState, useMemo, useRef } from 'react'
import dynamic from 'next/dynamic'
import { Dong, Cluster, CLUSTER_COLORS, CLUSTER_DESCRIPTIONS } from '@/types'
import Header from '@/components/Header'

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
const Circle = dynamic(
  () => import('react-leaflet').then((mod) => mod.Circle),
  { ssr: false }
)

import 'leaflet/dist/leaflet.css'

const STORE_COLORS: Record<string, string> = {
  '편의점': '#0000FF',
  '코인세탁': '#00CED1',
  '학원': '#FF8C00',
  '소아과': '#FF1493',
  '슈퍼마켓': '#228B22',
  '미용실': '#9400D3',
  '세탁소': '#4682B4',
  '약국': '#8B0000',
  '병원': '#FF0000',
  '카페': '#32CD32',
  '음식점': '#0000CD',
  '주점': '#FF00FF',
  '숙박': '#FFD700',
  '부동산': '#8A2BE2',
  '헬스장': '#00FF7F',
  '필라테스': '#FF6347'
}

interface Store {
  id: string
  lat: number
  lng: number
  dongCode: string
  type: string
}

interface DongBounds {
  minLat: number
  maxLat: number
  minLng: number
  maxLng: number
}

interface GeoJSONFeature {
  type: string
  properties: { adm_nm: string; adm_cd: string; sggnm: string; temp: string }
  geometry: { type: string; coordinates: number[][][] }
}

interface GeoJSONData {
  type: string
  features: GeoJSONFeature[]
}

interface ChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
}

interface AnalysisSection {
  title: string
  feature?: string
  strategy?: string
  evidence?: string
  hypothesis?: string
}

function RadarChart({ dong, size = 180 }: { dong: Dong, size?: number }) {
  const center = size / 2
  const radius = size * 0.36
  
  const labels = ['가족지수', '생활지수', '1인지수', '오피스지수', '건강지수']
  const values = [
    dong.가족지수 || 0, dong.생활지수 || 0, dong['1인지수'] || 0,
    dong.오피스지수 || 0, dong.건강지수 || 0
  ]
  
  const angleStep = (2 * Math.PI) / 5
  const startAngle = -Math.PI / 2
  
  const gridMax = 2
  
  const getGridPoint = (index: number, value: number) => {
    const angle = startAngle + index * angleStep
    const clampedValue = Math.min(value, gridMax)
    const r = (clampedValue / gridMax) * radius
    return { x: center + r * Math.cos(angle), y: center + r * Math.sin(angle) }
  }
  
  const getLabelPoint = (index: number) => {
    const angle = startAngle + index * angleStep
    const r = radius + 14
    return { x: center + r * Math.cos(angle), y: center + r * Math.sin(angle) }
  }
  
  const dataPoints = values.map((v, i) => getGridPoint(i, v))
  const pathD = dataPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z'
  const baselinePoints = Array.from({ length: 5 }, (_, i) => getGridPoint(i, 1))
  const baselinePath = baselinePoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z'
  
  return (
    <svg width={size} height={size}>
      {[0.5, 1, 1.5, 2].map(level => {
        const gridPoints = Array.from({ length: 5 }, (_, i) => getGridPoint(i, level))
        const gridPath = gridPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z'
        return <path key={level} d={gridPath} fill="none" stroke="#d1d5db" strokeWidth="1" />
      })}
      {Array.from({ length: 5 }, (_, i) => {
        const endPoint = getGridPoint(i, gridMax)
        return <line key={i} x1={center} y1={center} x2={endPoint.x} y2={endPoint.y} stroke="#d1d5db" strokeWidth="1" />
      })}
      <path d={baselinePath} fill="none" stroke="#f97316" strokeWidth="2" strokeDasharray="4,2" opacity="0.8" />
      <path d={pathD} fill="rgba(59, 130, 246, 0.3)" stroke="#3b82f6" strokeWidth="2" />
      {dataPoints.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="3" fill="#3b82f6" />)}
      {labels.map((label, i) => {
        const lp = getLabelPoint(i)
        return (
          <text key={i} x={lp.x} y={lp.y} textAnchor="middle" dominantBaseline="middle" style={{ fontSize: '10px', fontWeight: 500 }} className="fill-gray-700">{label}</text>
        )
      })}
    </svg>
  )
}

function ZoomHandlerInner({ onZoomChange }: { onZoomChange: (zoom: number) => void }) {
  const { useMapEvents } = require('react-leaflet')
  const map = useMapEvents({ zoomend: () => onZoomChange(map.getZoom()) })
  return null
}
const ZoomHandler = dynamic(() => Promise.resolve(ZoomHandlerInner), { ssr: false })

function FlyToHandlerInner({ bounds }: { bounds: DongBounds | null }) {
  const { useMap } = require('react-leaflet')
  const L = require('leaflet')
  const map = useMap()
  useEffect(() => {
    if (bounds) {
      const leafletBounds = L.latLngBounds([bounds.minLat, bounds.minLng], [bounds.maxLat, bounds.maxLng])
      map.flyToBounds(leafletBounds, { padding: [30, 30], duration: 0.5 })
    }
  }, [bounds, map, L])
  return null
}
const FlyToHandler = dynamic(() => Promise.resolve(FlyToHandlerInner), { ssr: false })

function parseAnalysisText(text: string): { oneLiner: string, sections: { title: string, feature?: string, strategy?: string, evidence?: string }[], summary: string } {
  const sections: { title: string, feature?: string, strategy?: string, evidence?: string }[] = []
  const lines = text.split('\n')
  let currentSection: { title: string, feature?: string, strategy?: string, evidence?: string } | null = null
  let oneLiner = ''
  const summary = ''
  
  // 먼저 한 줄 평 찾기
  let inOneLiner = false
  let foundHeader = false
  for (const line of lines) {
    const cleaned = line.replace(/\*\*/g, '').replace(/^\[|\]$/g, '').replace(/^#+\s*/, '').trim()
    if (!cleaned || cleaned.length < 5) continue
    
    // "[한 줄 정의]" 헤더 찾기
    if (cleaned === '한 줄 정의' || cleaned.includes('한 줄 정의')) {
      inOneLiner = true
      foundHeader = true
      continue
    }
    
    // 섹션 시작이면 한 줄 평 찾기 종료
    if (cleaned === '특징과 전략' || cleaned.includes('특징과 전략') || cleaned.match(/^[1-6][\.\)]\s/) || cleaned.match(/^[•\-]\s*(특징|전략)/)) {
      inOneLiner = false
      break
    }
    
    // 한 줄 평 추출
    if (inOneLiner && cleaned.length > 15) {
      oneLiner = cleaned
      break
    }
    
    // 헤더 없이 첫 의미있는 문장 (동네/주민/가구 포함, 번호/불릿 아님)
    if (!foundHeader && !oneLiner && cleaned.length > 25 && !cleaned.match(/^[0-9][\.\)]/) && !cleaned.match(/^[•\-]/) && 
        (cleaned.includes('동네') || cleaned.includes('주민') || cleaned.includes('가구') || cleaned.includes('동입니다') || cleaned.includes('지역입니다'))) {
      oneLiner = cleaned
    }
  }
  
  // 섹션 파싱 - 여러 패턴 지원
  for (const line of lines) {
    const cleaned = line.replace(/\*\*/g, '').trim()
    if (!cleaned) continue
    if (cleaned === '확인할 것' || cleaned.includes('확인할 것')) break
    if (cleaned === oneLiner) continue
    
    // 번호 패턴: "1. ", "1) ", "1번 " 등
    const numMatch = cleaned.match(/^(\d+)[\.\)\s번]+\s*(.+)/)
    if (numMatch) {
      if (currentSection) sections.push(currentSection)
      currentSection = { title: `${sections.length + 1}. ${numMatch[2]}` }
    } else if (cleaned.match(/^[•\-]\s*(특징|설명)\s*[:：]/i)) {
      if (currentSection) currentSection.feature = cleaned.replace(/^[•\-]\s*(특징|설명)\s*[:：]\s*/i, '')
    } else if (cleaned.match(/^[•\-]\s*전략\s*Tip\s*[:：]/i) || cleaned.match(/^💡/)) {
      if (currentSection) currentSection.strategy = cleaned.replace(/^[•\-]\s*전략\s*Tip\s*[:：]\s*/i, '').replace(/^💡\s*전략\s*Tip\s*[:：]?\s*/i, '')
    } else if (cleaned.match(/^[•\-]\s*근거\s*[:：]/i)) {
      if (currentSection) currentSection.evidence = cleaned.replace(/^[•\-]\s*근거\s*[:：]\s*/i, '')
    } else if (currentSection && !currentSection.feature && cleaned.length > 10 && !cleaned.match(/^[•\-💡]/) && cleaned !== oneLiner) {
      currentSection.feature = (currentSection.feature || '') + ' ' + cleaned
      currentSection.feature = currentSection.feature.trim()
    }
  }
  if (currentSection) sections.push(currentSection)
  
  // 한 줄 평 없으면 첫 번째 섹션 feature 사용
  if (!oneLiner && sections.length > 0 && sections[0].feature) {
    oneLiner = sections[0].feature.substring(0, 100)
  }
  
  // 파싱 실패 시: 번호 패턴으로 직접 분할 시도
  if (!oneLiner && sections.length === 0 && text.trim()) {
    const numberPattern = /(\d+)\.\s+([^\n]+)/g
    let match
    const foundSections: { title: string, feature?: string }[] = []
    let lastMatchEnd = 0
    const matches: { index: number, end: number, title: string }[] = []
    
    while ((match = numberPattern.exec(text)) !== null) {
      matches.push({ index: match.index, end: match.index + match[0].length, title: match[0].trim() })
    }
    
    for (let i = 0; i < matches.length; i++) {
      const current = matches[i]
      const next = matches[i + 1]
      const contentEnd = next ? next.index : text.length
      const content = text.slice(current.end, contentEnd).trim()
      foundSections.push({ title: current.title, feature: content || undefined })
    }
    
    if (foundSections.length > 0) {
      const firstLine = foundSections[0]?.title.replace(/^\d+\.\s*/, '') || ''
      return { 
        oneLiner: firstLine, 
        sections: foundSections, 
        summary 
      }
    }
    
    // 완전 실패 시 전체 텍스트를 하나의 섹션으로
    return { 
      oneLiner: text.split('\n')[0]?.substring(0, 100) || '', 
      sections: [{ title: '분석 결과', feature: text }], 
      summary 
    }
  }
  
  return { oneLiner, sections, summary }
}

function ToggleSection({ title, children, defaultOpen = false, isActive = false, onToggle }: { title: string, children: React.ReactNode, defaultOpen?: boolean, isActive?: boolean, onToggle?: () => void }) {
  const [isOpen, setIsOpen] = useState(defaultOpen)
  return (
    <div className="border-b border-gray-100">
      <button 
        onClick={() => { setIsOpen(!isOpen); if (onToggle) onToggle() }} 
        className="w-full flex items-center justify-between py-3 px-2 text-left hover:bg-gray-50 rounded"
      >
        <span className={`font-semibold text-sm ${isActive ? 'text-blue-800' : 'text-blue-700'}`}>{title}</span>
        <span className="text-gray-400 text-sm">{isOpen ? '▲' : '▼'}</span>
      </button>
      {isOpen && <div className="pb-3 pl-4 text-sm text-gray-700">{children}</div>}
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
  const [mapKey, setMapKey] = useState(0)
  
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [inputMessage, setInputMessage] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [selectedDong, setSelectedDong] = useState<Dong | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [searchLoading, setSearchLoading] = useState(false)
  const [zoomLevel, setZoomLevel] = useState(11)
  const [analysisResult, setAnalysisResult] = useState<string>('')
  const [analysisLoading, setAnalysisLoading] = useState(false)
  const [showChat, setShowChat] = useState(false)
  const [selectedDongBounds, setSelectedDongBounds] = useState<DongBounds | null>(null)
  const [selectedStrategy, setSelectedStrategy] = useState<number | null>(null)
  const [apartmentSearch, setApartmentSearch] = useState('')
  const [apartmentResults, setApartmentResults] = useState<Array<{
    apartmentName: string
    dongCode: string
    dongName: string
    sigungu: string
    stores: number
    sharePct: number
    address?: string
  }>>([])
  const chatEndRef = useRef<HTMLDivElement>(null)
  const tableContainerRef = useRef<HTMLDivElement>(null)
  const selectedRowRef = useRef<HTMLTableRowElement>(null)

  const STRATEGY_STORE_MAP: Record<string, string[]> = {
    '1인': ['편의점', '코인세탁'],
    '청년': ['편의점', '코인세탁', '카페'],
    '혼자': ['편의점', '코인세탁'],
    '편의점': ['편의점'],
    '코인세탁': ['코인세탁'],
    '마트': ['슈퍼마켓'],
    '슈퍼': ['슈퍼마켓'],
    '가족': ['학원', '소아과'],
    '아이': ['학원', '소아과'],
    '어린이': ['학원', '소아과'],
    '학원': ['학원'],
    '학교': ['학원'],
    '건강': ['약국', '병원', '헬스장', '필라테스'],
    '병원': ['병원'],
    '약국': ['약국'],
    '의료': ['병원', '약국'],
    '사무실': ['음식점', '카페'],
    '오피스': ['음식점', '카페'],
    '업무': ['음식점', '카페'],
    '직장': ['음식점', '카페'],
    '점심': ['음식점'],
    '음식': ['음식점'],
    '카페': ['카페'],
    '배달': ['음식점'],
    '식당': ['음식점'],
    '숙박': ['숙박'],
    '호텔': ['숙박'],
    '모텔': ['숙박'],
    '주점': ['주점'],
    '술집': ['주점'],
    '호프': ['주점'],
    '부동산': ['부동산'],
    '중개': ['부동산'],
    '원룸': ['부동산'],
    '미용': ['미용실'],
    '세탁': ['세탁소', '코인세탁'],
    '필라테스': ['필라테스'],
    '헬스': ['헬스장'],
    '생활': ['슈퍼마켓', '미용실', '세탁소'],
  }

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

  useEffect(() => {
    if (selectedDong && selectedRowRef.current) {
      selectedRowRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [selectedDong])

  const visibleStores = useMemo(() => {
    try {
      if (!geoData || !dongs.length || !selectedDong) return []
      
      const generatedStores: Store[] = []
      const dong = selectedDong
      
      const feature = geoData.features.find(f => f.properties?.temp === `${dong.시군구} ${dong.행정동}`)
      if (!feature?.geometry?.coordinates) return []
      
      const coords = feature.geometry.coordinates
      let polygon: number[][] = []
      if (Array.isArray(coords[0]) && Array.isArray(coords[0][0]) && typeof coords[0][0][0] === 'number') {
        polygon = coords[0] as number[][]
      } else if (Array.isArray(coords[0]) && Array.isArray(coords[0][0]) && Array.isArray(coords[0][0][0])) {
        polygon = (coords[0] as unknown as number[][][])[0]
      }
      
      if (!polygon.length) return []
      
      const bounds = polygon.reduce((acc, coord) => {
        if (!Array.isArray(coord) || coord.length < 2) return acc
        const [lng, lat] = coord
        if (typeof lng !== 'number' || typeof lat !== 'number') return acc
        return {
          minLat: Math.min(acc.minLat, lat), maxLat: Math.max(acc.maxLat, lat),
          minLng: Math.min(acc.minLng, lng), maxLng: Math.max(acc.maxLng, lng)
        }
      }, { minLat: 90, maxLat: -90, minLng: 180, maxLng: -180 })
      
      if (bounds.minLat === 90) return []
      
      const isPointInPolygon = (lat: number, lng: number, poly: number[][]) => {
        let inside = false
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
          const [xi, yi] = [poly[i][0], poly[i][1]]
          const [xj, yj] = [poly[j][0], poly[j][1]]
          if (((yi > lat) !== (yj > lat)) && (lng < (xj - xi) * (lat - yi) / (yj - yi) + xi)) {
            inside = !inside
          }
        }
        return inside
      }
      
      const storeCount = dong.업소수 || 100
      
      const typeWeights: Record<string, number> = {
        '음식점': (dong['음식업 비중'] || 20) * 0.7,
        '카페': (dong['카페 비중'] || 5) + 5,
        '주점': dong['주점 비중'] || 5,
        '숙박': dong['숙박 비중'] || 2,
        '부동산': dong['부동산중개 비중'] || 3,
        '편의점': dong['1인지수'] ? dong['1인지수'] * 3 : 5,
        '코인세탁': dong['1인지수'] ? dong['1인지수'] * 1.5 : 2,
        '슈퍼마켓': dong['생활지수'] ? dong['생활지수'] * 3 : 5,
        '미용실': dong['생활지수'] ? dong['생활지수'] * 2 : 4,
        '세탁소': dong['생활지수'] ? dong['생활지수'] * 1.5 : 3,
        '학원': dong['가족지수'] ? dong['가족지수'] * 4 : 6,
        '소아과': dong['가족지수'] ? dong['가족지수'] * 1.5 : 2,
        '약국': dong['건강지수'] ? dong['건강지수'] * 2 : 4,
        '병원': dong['건강지수'] ? dong['건강지수'] * 2 : 4,
        '헬스장': dong['건강지수'] ? dong['건강지수'] * 1.5 : 3,
        '필라테스': dong['건강지수'] ? dong['건강지수'] * 1 : 2,
      }
      const totalWeight = Object.values(typeWeights).reduce((a, b) => a + b, 0)
      const normalizedWeights = Object.entries(typeWeights).map(([type, weight]) => ({
        type,
        threshold: weight / totalWeight
      }))
      
      const getRandomType = () => {
        const r = Math.random()
        let cumulative = 0
        for (const { type, threshold } of normalizedWeights) {
          cumulative += threshold
          if (r < cumulative) return type
        }
        return '서비스'
      }
      
      const isInHangang = (lat: number, lng: number) => {
        if (lat >= 37.508 && lat <= 37.545 && lng >= 126.87 && lng <= 127.11) {
          if (lat >= 37.515 && lat <= 37.535) return true
          if (lat >= 37.508 && lat <= 37.52 && lng >= 126.87 && lng <= 126.97) return true
          if (lat >= 37.52 && lat <= 37.545 && lng >= 127.0 && lng <= 127.11) return true
        }
        return false
      }
      
      let generated = 0
      let attempts = 0
      while (generated < storeCount && attempts < storeCount * 3) {
        const lat = bounds.minLat + Math.random() * (bounds.maxLat - bounds.minLat)
        const lng = bounds.minLng + Math.random() * (bounds.maxLng - bounds.minLng)
        attempts++
        if (isPointInPolygon(lat, lng, polygon) && !isInHangang(lat, lng)) {
          generatedStores.push({
            id: `${dong.행정동코드}-${generated}`,
            lat, lng,
            dongCode: dong.행정동코드,
            type: getRandomType()
          })
          generated++
        }
      }
      
      return generatedStores
    } catch (e) {
      console.error('visibleStores error:', e)
      return []
    }
  }, [geoData, dongs, selectedDong])

  const heatmapData = useMemo(() => {
    if (!visibleStores.length) return []
    
    const gridSize = 0.0008
    const cells: Map<string, { lat: number, lng: number, counts: Record<string, number> }> = new Map()
    
    visibleStores.forEach(store => {
      const gridLat = Math.floor(store.lat / gridSize) * gridSize + gridSize / 2
      const gridLng = Math.floor(store.lng / gridSize) * gridSize + gridSize / 2
      const key = `${gridLat.toFixed(5)},${gridLng.toFixed(5)}`
      
      if (!cells.has(key)) {
        cells.set(key, { lat: gridLat, lng: gridLng, counts: {} })
      }
      const cell = cells.get(key)!
      cell.counts[store.type] = (cell.counts[store.type] || 0) + 1
    })
    
    const result: Array<{ lat: number, lng: number, type: string, count: number, intensity: number }> = []
    const maxCounts: Record<string, number> = {}
    
    cells.forEach(cell => {
      Object.entries(cell.counts).forEach(([type, count]) => {
        maxCounts[type] = Math.max(maxCounts[type] || 0, count)
      })
    })
    
    cells.forEach(cell => {
      Object.entries(cell.counts).forEach(([type, count]) => {
        const intensity = count / (maxCounts[type] || 1)
        result.push({ lat: cell.lat, lng: cell.lng, type, count, intensity })
      })
    })
    
    return result
  }, [visibleStores])

  const getStoreTypesForStrategy = (strategyText: string): string[] => {
    const types = new Set<string>()
    Object.entries(STRATEGY_STORE_MAP).forEach(([keyword, storeTypes]) => {
      if (strategyText.includes(keyword)) {
        storeTypes.forEach(t => types.add(t))
      }
    })
    return Array.from(types)
  }

  const filteredHeatmapData = useMemo(() => {
    if (selectedStrategy === null || !analysisResult) return heatmapData
    
    const parsed = parseAnalysisText(analysisResult)
    const section = parsed.sections[selectedStrategy]
    if (!section) return heatmapData
    
    const strategyText = `${section.title} ${section.feature || ''} ${section.strategy || ''}`
    const allowedTypes = getStoreTypesForStrategy(strategyText)
    
    return heatmapData.filter(cell => allowedTypes.includes(cell.type))
  }, [heatmapData, selectedStrategy, analysisResult])

  const dongMap = useMemo(() => {
    const map = new Map<string, Dong>()
    dongs.forEach(dong => map.set(`${dong.시군구} ${dong.행정동}`, dong))
    return map
  }, [dongs])

  const filteredGeoData = useMemo(() => {
    if (!geoData) return null
    return {
      ...geoData,
      features: geoData.features.filter(feature => {
        const dong = dongMap.get(feature.properties.temp)
        if (!dong || dong.대표특징 === '소규모(제외)') return false
        if (selectedCluster && dong.대표특징 !== selectedCluster) return false
        return true
      })
    }
  }, [geoData, dongMap, selectedCluster])

  useEffect(() => { setMapKey(prev => prev + 1) }, [selectedCluster, filteredGeoData, zoomLevel])

  const handleDongClick = async (dong: Dong) => {
    setSelectedDong(dong)
    setAnalysisResult('')
    setAnalysisLoading(true)
    setSelectedStrategy(null)
    
    if (geoData) {
      const feature = geoData.features.find(f => f.properties?.temp === `${dong.시군구} ${dong.행정동}`)
      if (feature?.geometry?.coordinates) {
        const coords = feature.geometry.coordinates
        let polygon: number[][] = []
        if (Array.isArray(coords[0]) && Array.isArray(coords[0][0]) && typeof coords[0][0][0] === 'number') {
          polygon = coords[0] as number[][]
        } else if (Array.isArray(coords[0]) && Array.isArray(coords[0][0]) && Array.isArray(coords[0][0][0])) {
          polygon = (coords[0] as unknown as number[][][])[0]
        }
        if (polygon.length) {
          const bounds = polygon.reduce((acc, coord) => {
            if (!Array.isArray(coord) || coord.length < 2) return acc
            const [lng, lat] = coord
            if (typeof lng !== 'number' || typeof lat !== 'number') return acc
            return { minLat: Math.min(acc.minLat, lat), maxLat: Math.max(acc.maxLat, lat), minLng: Math.min(acc.minLng, lng), maxLng: Math.max(acc.maxLng, lng) }
          }, { minLat: 90, maxLat: -90, minLng: 180, maxLng: -180 })
          if (bounds.minLat !== 90) setSelectedDongBounds(bounds)
        }
      }
    }
    
    const mainCluster = clusters.find(c => c.name === dong.대표특징)
    const subCluster = clusters.find(c => c.name === dong.보조특징)

    try {
      const res = await fetch('/api/explain-dong', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dong, mainCluster, subCluster })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '설명 생성 실패')
      setAnalysisResult(data.explanation || '')
    } catch (err) {
      setAnalysisResult(`오류: ${err instanceof Error ? err.message : '알 수 없는 오류'}`)
    } finally {
      setAnalysisLoading(false)
    }
  }

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || isTyping) return
    setChatMessages(prev => [...prev, { role: 'user', content: inputMessage }])
    const currentMessage = inputMessage
    setInputMessage('')
    setIsTyping(true)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: currentMessage, dong: selectedDong, history: chatMessages.slice(-10), allDongs: dongs })
      })
      if (!res.ok) throw new Error((await res.json()).error || '응답 생성 실패')
      const data = await res.json()
      
      if (data.foundDong && !selectedDong) {
        const found = dongs.find(d => d.행정동코드 === data.foundDong.행정동코드)
        if (found) {
          setSelectedDong(found)
          handleDongClick(found)
          if (data.searchResult) {
            setChatMessages(prev => [...prev, { role: 'system', content: `🔍 "${data.searchResult.name}" → ${found.시군구} ${found.행정동}` }])
          }
        }
      }
      setChatMessages(prev => [...prev, { role: 'assistant', content: data.response }])
    } catch (err) {
      setChatMessages(prev => [...prev, { role: 'assistant', content: `오류: ${err instanceof Error ? err.message : '알 수 없는 오류'}` }])
    } finally {
      setIsTyping(false)
    }
  }

  const handleApartmentSearch = async (query: string, autoSelect = false) => {
    if (query.length < 2) {
      setApartmentResults([])
      if (autoSelect) alert('2글자 이상 입력해주세요')
      return
    }
    try {
      const res = await fetch(`/api/search-apartment?q=${encodeURIComponent(query)}`)
      const data = await res.json()
      const results = data.results || []
      setApartmentResults(results)
      
      if (autoSelect) {
        if (results.length > 0) {
          const dong = dongs.find(d => d.행정동코드 === results[0].dongCode)
          if (dong) {
            handleDongClick(dong)
            setApartmentSearch('')
            setApartmentResults([])
          }
        } else {
          const addrRes = await fetch(`/api/search-address?q=${encodeURIComponent(query)}`)
          const addrData = await addrRes.json()
          if (addrData.success && addrData.dongCode) {
            const dong = dongs.find(d => d.행정동코드 === addrData.dongCode)
            if (dong) {
              handleDongClick(dong)
              setApartmentSearch('')
              setApartmentResults([])
              return
            }
          }
          alert(`"${query}" 검색 결과가 없습니다.`)
        }
      }
    } catch {
      setApartmentResults([])
      if (autoSelect) alert('검색 중 오류가 발생했습니다')
    }
  }

  const handleApartmentKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && apartmentSearch.trim()) {
      handleApartmentSearch(apartmentSearch, true)
    }
  }

  const handleApartmentSelect = (apt: { dongCode: string }) => {
    const dong = dongs.find(d => d.행정동코드 === apt.dongCode)
    if (dong) {
      handleDongClick(dong)
    }
    setApartmentSearch('')
    setApartmentResults([])
  }

  const handleSearch = async () => {
    if (!searchTerm.trim() || searchLoading) return
    
    const directMatch = dongs.find(d => 
      d.행정동.includes(searchTerm) || d.시군구.includes(searchTerm) || 
      `${d.시군구} ${d.행정동}`.includes(searchTerm)
    )
    
    if (directMatch) {
      handleDongClick(directMatch)
      return
    }
    
    setSearchLoading(true)
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: searchTerm, dong: null, history: [], allDongs: dongs })
      })
      if (!res.ok) throw new Error('검색 실패')
      const data = await res.json()
      
      if (data.foundDong) {
        const found = dongs.find(d => d.행정동코드 === data.foundDong.행정동코드)
        if (found) {
          handleDongClick(found)
          setSearchTerm('')
        }
      }
    } catch (err) {
      console.error('검색 오류:', err)
    } finally {
      setSearchLoading(false)
    }
  }

  const clusterNames = [...new Set(dongs.map(d => d.대표특징))].filter(c => c !== '소규모(제외)')
  
  const getStyle = (feature: GeoJSONFeature) => {
    const dong = dongMap.get(feature.properties.temp)
    const isZoomedIn = zoomLevel >= 14
    if (!dong) {
      return { fillColor: '#4b5563', weight: 1, opacity: 1, color: '#fff', fillOpacity: isZoomedIn ? 0 : 0.8 }
    }
    const color = CLUSTER_COLORS[dong.대표특징] || '#607D8B'
    const isSelected = selectedDong && dong.행정동코드 === selectedDong.행정동코드
    const baseFillOpacity = isZoomedIn ? 0 : (isSelected ? 0.65 : 0.5)
    return { fillColor: color, weight: isSelected ? 3 : 1, opacity: 1, color: isSelected ? '#1e40af' : '#fff', fillOpacity: baseFillOpacity }
  }

  const onEachFeature = (feature: GeoJSONFeature, layer: L.Layer) => {
    const dong = dongMap.get(feature.properties.temp)
    if (dong) {
      ;(layer as L.Path).on({
        click: () => handleDongClick(dong),
        mouseover: (e: L.LeafletMouseEvent) => {
          if (zoomLevel < 14) (e.target as L.Path).setStyle({ weight: 3, fillOpacity: 0.7 })
        },
        mouseout: (e: L.LeafletMouseEvent) => {
          const isSelected = selectedDong && dong.행정동코드 === selectedDong.행정동코드
          const isZoomedIn = zoomLevel >= 14
          ;(e.target as L.Path).setStyle({ weight: isSelected ? 3 : 1, fillOpacity: isZoomedIn ? 0 : (isSelected ? 0.65 : 0.5) })
        }
      })
    }
  }

  const filteredDongs = selectedCluster 
    ? dongs.filter(d => d.대표특징 === selectedCluster && d.대표특징 !== '소규모(제외)')
    : dongs.filter(d => d.대표특징 !== '소규모(제외)')

  const getDongFeatures = (dong: Dong) => {
    const features: string[] = []
    if (dong.가족지수 >= 1.3) features.push('아이 키우는 가정 많음')
    if (dong.가족지수 < 0.7) features.push('1인/청년 가구 중심')
    if (dong.생활지수 >= 1.3) features.push('오래 거주한 주민 많음')
    if (dong['1인지수'] >= 1.3) features.push('원룸/고시원 밀집')
    if (dong.오피스지수 >= 1.3) features.push('사무실/업무지구')
    if (dong.오피스지수 < 0.5) features.push('순수 거주지역')
    if (dong.건강지수 >= 1.3) features.push('건강 관심 높음')
    if (dong['음식업 비중'] >= 40) features.push('음식점 밀집 상권')
    if (dong['주점 비중'] >= 10) features.push('유흥가 성격')
    if (features.length === 0) features.push(CLUSTER_DESCRIPTIONS[dong.대표특징] || '일반 주거지역')
    return features.slice(0, 4)
  }

  if (!mounted || loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header />
        <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <main className="p-3">
        <div className="flex flex-col lg:flex-row lg:h-[calc(100vh-110px)] gap-3">
          {/* 왼쪽: 지도 + 표 (데스크톱) / 지도만 (모바일) */}
          <div className="w-full lg:w-[55%] flex flex-col space-y-2 order-1">
            <div className="bg-white rounded-lg shadow p-1.5 relative">
              <div className="flex flex-wrap gap-1.5 items-center mb-2">
                <span className="text-xs text-gray-500">필터:</span>
                <button onClick={() => setSelectedCluster('')} className={`px-2 py-0.5 rounded-full text-xs ${!selectedCluster ? 'bg-gray-800 text-white' : 'bg-gray-100'}`}>전체</button>
                {clusterNames.map(cluster => (
                  <button key={cluster} onClick={() => setSelectedCluster(cluster)} className="px-2 py-0.5 rounded-full text-xs text-white" style={{ backgroundColor: selectedCluster === cluster ? CLUSTER_COLORS[cluster] : `${CLUSTER_COLORS[cluster]}80` }}>{cluster}</button>
                ))}
              </div>
              <div className="flex items-center gap-2 relative">
                <span className="text-xs text-gray-500 shrink-0">🏠 주소:</span>
                <div className="flex-1 flex gap-1 relative">
                  <input
                    type="text"
                    placeholder="주소 입력 (예: 강남대로 584)"
                    value={apartmentSearch}
                    onChange={e => { setApartmentSearch(e.target.value); handleApartmentSearch(e.target.value) }}
                    onKeyPress={handleApartmentKeyPress}
                    className="flex-1 px-2 py-1 text-xs border rounded"
                  />
                  <button
                    onClick={() => handleApartmentSearch(apartmentSearch, true)}
                    className="px-3 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700"
                  >
                    검색
                  </button>
                  {apartmentResults.length > 0 && apartmentSearch && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-white border rounded-lg shadow-lg z-[1000] max-h-64 overflow-auto">
                      {apartmentResults.map((apt, i) => (
                        <button
                          key={`${apt.dongCode}-${apt.apartmentName}-${i}`}
                          onClick={() => handleApartmentSelect(apt)}
                          className="w-full px-3 py-2 text-left hover:bg-blue-50 border-b last:border-b-0 text-xs"
                        >
                          <div className="font-medium text-gray-800">{apt.apartmentName}</div>
                          <div className="text-gray-500">{apt.sigungu} {apt.dongName} · 업소 {apt.stores}개 ({apt.sharePct}%)</div>
                          {apt.address && <div className="text-gray-400 text-[10px]">{apt.address}</div>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow overflow-hidden relative" style={{ height: '450px' }}>
          <MapContainer center={[37.5665, 126.9780]} zoom={11} style={{ height: '100%', width: '100%' }}>
            <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            {filteredGeoData && (
              <GeoJSON key={mapKey} data={filteredGeoData as GeoJSON.GeoJsonObject} style={getStyle as L.StyleFunction} onEachFeature={onEachFeature as L.GeoJSONOptions['onEachFeature']} />
            )}
            <ZoomHandler onZoomChange={setZoomLevel} />
            <FlyToHandler bounds={selectedDongBounds} />
            {selectedStrategy !== null && visibleStores
              .filter(store => {
                if (!analysisResult) return false
                const parsed = parseAnalysisText(analysisResult)
                const section = parsed.sections[selectedStrategy]
                if (!section) return false
                const strategyText = `${section.title} ${section.feature || ''} ${section.strategy || ''}`
                const allowedTypes = getStoreTypesForStrategy(strategyText)
                return allowedTypes.includes(store.type)
              })
              .map(store => (
                <Circle 
                  key={store.id} 
                  center={[store.lat, store.lng]} 
                  radius={8} 
                  pathOptions={{ fillColor: STORE_COLORS[store.type] || '#6b7280', fillOpacity: 1, stroke: true, color: '#000', weight: 1, opacity: 0.3 }} 
                />
              ))}
          </MapContainer>
        </div>

        {/* 행정동 표 - 데스크톱에서만 여기 표시 */}
        <div className="hidden lg:flex bg-white rounded-lg shadow flex-1 flex-col overflow-hidden">
          <div className="flex items-center gap-2 p-2 border-b">
            <h3 className="font-semibold text-sm">검색</h3>
            <input 
              type="text" 
              placeholder="동 또는 아파트명 검색 (Enter)" 
              value={searchTerm} 
              onChange={e => setSearchTerm(e.target.value)} 
              onKeyPress={e => e.key === 'Enter' && handleSearch()}
              className="flex-1 px-2 py-1 text-xs border rounded" 
            />
            {searchLoading && <span className="text-xs text-blue-500">검색중...</span>}
            <span className="text-xs text-gray-500">{filteredDongs.filter(d => !searchTerm || d.행정동.includes(searchTerm) || d.시군구.includes(searchTerm)).length}개</span>
            <a href="/api/export/sample" download className="px-2 py-1 text-xs bg-green-500 text-white rounded">CSV</a>
          </div>
          <div className="flex-1 overflow-auto">
            <table className="min-w-full text-xs">
              <thead className="bg-gray-50 sticky top-0">
                <tr>
                  <th className="px-2 py-1 text-left font-medium text-gray-500">시군구</th>
                  <th className="px-2 py-1 text-left font-medium text-gray-500">행정동</th>
                  <th className="px-2 py-1 text-left font-medium text-gray-500">특징</th>
                  <th className="px-2 py-1 text-right font-medium text-gray-500">업소</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredDongs.filter(d => !searchTerm || d.행정동.includes(searchTerm) || d.시군구.includes(searchTerm)).slice(0, 100).map(dong => (
                  <tr 
                    key={dong.행정동코드} 
                    ref={selectedDong?.행정동코드 === dong.행정동코드 ? selectedRowRef : null}
                    className={`hover:bg-gray-50 cursor-pointer ${selectedDong?.행정동코드 === dong.행정동코드 ? 'bg-blue-50' : ''}`} 
                    onClick={() => handleDongClick(dong)}
                  >
                    <td className="px-2 py-1">{dong.시군구}</td>
                    <td className="px-2 py-1 font-medium">{dong.행정동}</td>
                    <td className="px-2 py-1"><span className="px-1.5 py-0.5 text-[10px] rounded-full text-white" style={{ backgroundColor: CLUSTER_COLORS[dong.대표특징] || '#607D8B' }}>{dong.대표특징}</span></td>
                    <td className="px-2 py-1 text-right">{dong.업소수?.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* 분석 결과 - 모바일에서 지도 다음 */}
      <div className="w-full lg:flex-1 flex flex-col bg-white rounded-lg shadow overflow-hidden min-h-[400px] lg:min-h-0 order-2">
        {selectedDong ? (
          <>
            <div className="p-4 border-b bg-gradient-to-r from-blue-600 to-blue-700">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-white">{selectedDong.시군구} {selectedDong.행정동}</h2>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="px-2 py-0.5 text-xs rounded-full text-white bg-white/30">{selectedDong.대표특징}</span>
                    <span className="text-blue-100 text-sm">업소 {selectedDong.업소수?.toLocaleString()}개</span>
                  </div>
                </div>
                <button onClick={() => { setSelectedDong(null); setSelectedDongBounds(null) }} className="text-white/70 hover:text-white text-xl">×</button>
              </div>
            </div>

            <div className="p-3 border-b bg-gray-50">
              {/* 1. 레이더차트 | 카테고리설명 */}
              <div className="flex items-start gap-2">
                <div className="w-[30%] flex-shrink-0 flex justify-center">
                  <RadarChart dong={selectedDong} size={120} />
                </div>
                <div className="w-[70%] text-[10px] text-gray-600 space-y-0.5 pt-1">
                  <p><span className="font-semibold text-orange-600">가족지수</span> 아이 키우는 동네</p>
                  <p><span className="font-semibold text-green-600">생활지수</span> 장 보는 주거지</p>
                  <p><span className="font-semibold text-cyan-600">1인지수</span> 학생·청년 동네</p>
                  <p><span className="font-semibold text-indigo-600">오피스지수</span> 직장인 업무지구</p>
                  <p><span className="font-semibold text-red-600">건강지수</span> 운동에 돈 쓰는 동네</p>
                </div>
              </div>
              {/* 2. 한줄평 */}
              {analysisResult && parseAnalysisText(analysisResult).oneLiner ? (
                <p className="mt-2 text-sm text-gray-700 leading-relaxed">{parseAnalysisText(analysisResult).oneLiner}</p>
              ) : analysisLoading ? (
                <p className="mt-2 text-sm text-gray-400">AI 요약 중...</p>
              ) : null}
              {/* 3. 지수 */}
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px]">
                <span><span className="text-orange-600">가족</span> <span className="font-semibold text-blue-600">{selectedDong.가족지수?.toFixed(2)}</span></span>
                <span><span className="text-green-600">생활</span> <span className="font-semibold text-blue-600">{selectedDong.생활지수?.toFixed(2)}</span></span>
                <span><span className="text-cyan-600">1인</span> <span className="font-semibold text-blue-600">{selectedDong['1인지수']?.toFixed(2)}</span></span>
                <span><span className="text-indigo-600">오피스</span> <span className="font-semibold text-blue-600">{selectedDong.오피스지수?.toFixed(2)}</span></span>
                <span><span className="text-red-600">건강</span> <span className="font-semibold text-blue-600">{selectedDong.건강지수?.toFixed(2)}</span></span>
                <span className="text-gray-400">(1=서울평균)</span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-2">
              {analysisLoading ? (
                <div className="flex items-center justify-center h-32">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                  <span className="ml-3 text-gray-500">AI 분석 중...</span>
                </div>
              ) : analysisResult ? (
                <div>
                  {/* 동 지수 요약 */}
                  <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                    <h4 className="text-xs font-semibold text-gray-600 mb-2">📊 지수 현황 (서울 평균=1)</h4>
                    <div className="grid grid-cols-5 gap-1 text-center text-xs">
                      {[
                        { label: '가족', value: selectedDong.가족지수 },
                        { label: '생활', value: selectedDong.생활지수 },
                        { label: '1인', value: selectedDong['1인지수'] },
                        { label: '오피스', value: selectedDong.오피스지수 },
                        { label: '건강', value: selectedDong.건강지수 }
                      ].map(item => (
                        <div key={item.label} className="p-1">
                          <div className="text-gray-500">{item.label}</div>
                          <div className={`font-bold ${item.value >= 1.5 ? 'text-blue-600' : item.value <= 0.5 ? 'text-red-500' : 'text-gray-800'}`}>
                            {item.value?.toFixed(2) || '-'}
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="text-[10px] text-gray-400 mt-1">대표특징: {selectedDong.대표특징} / 보조특징: {selectedDong.보조특징}</p>
                  </div>

                  {/* 분석 섹션들 */}
                  {parseAnalysisText(analysisResult).sections.map((section, i) => (
                    <ToggleSection 
                      key={i} 
                      title={section.title}
                      isActive={selectedStrategy === i}
                      onToggle={() => setSelectedStrategy(selectedStrategy === i ? null : i)}
                    >
                      {section.feature ? (
                        <p className="mb-2 text-sm leading-relaxed text-gray-700">{section.feature}</p>
                      ) : (
                        <p className="mb-2 text-sm leading-relaxed text-gray-500 italic">세부 내용을 불러오는 중...</p>
                      )}
                      {section.strategy && (
                        <div className="mb-2 p-3 bg-blue-50 rounded-lg">
                          <p className="text-xs font-semibold text-blue-700 mb-1">💡 전략 Tip</p>
                          <p className="text-sm leading-relaxed text-gray-700">{section.strategy}</p>
                        </div>
                      )}
                      {section.evidence && <p className="mb-2 text-gray-500 text-xs leading-relaxed">근거: {section.evidence}</p>}
                    </ToggleSection>
                  ))}

                </div>
              ) : (
                <div className="text-center text-gray-400 mt-8"><p>분석 결과가 여기에 표시됩니다</p></div>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center text-gray-400">
              <div className="text-6xl mb-4">🗺️</div>
              <p className="text-lg font-medium">지도에서 행정동을 선택하세요</p>
              <p className="text-sm mt-2">또는 표에서 행정동을 클릭하세요</p>
            </div>
          </div>
        )}
      </div>

      {/* 행정동 표 - 모바일에서만 표시 */}
      <div className="lg:hidden w-full order-3 bg-white rounded-lg shadow flex flex-col overflow-hidden" style={{ maxHeight: '300px' }}>
        <div className="p-2 border-b">
          <input type="text" placeholder="🔍 동 이름으로 검색 (색인)" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="w-full px-2 py-1 text-xs border rounded" />
        </div>
        <div className="flex-1 overflow-auto">
          <table className="min-w-full text-xs">
            <thead className="bg-gray-50 sticky top-0"><tr><th className="px-2 py-1 text-left font-medium text-gray-500">시군구</th><th className="px-2 py-1 text-left font-medium text-gray-500">행정동</th><th className="px-2 py-1 text-left font-medium text-gray-500">특징</th></tr></thead>
            <tbody className="divide-y divide-gray-100">
              {filteredDongs.filter(d => !searchTerm || d.행정동.includes(searchTerm) || d.시군구.includes(searchTerm)).slice(0, 50).map(dong => (
                <tr key={dong.행정동코드} className={`hover:bg-gray-50 cursor-pointer ${selectedDong?.행정동코드 === dong.행정동코드 ? 'bg-blue-50' : ''}`} onClick={() => handleDongClick(dong)}>
                  <td className="px-2 py-1">{dong.시군구}</td><td className="px-2 py-1 font-medium">{dong.행정동}</td>
                  <td className="px-2 py-1"><span className="px-1.5 py-0.5 text-[10px] rounded-full text-white" style={{ backgroundColor: CLUSTER_COLORS[dong.대표특징] || '#607D8B' }}>{dong.대표특징}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 플로팅 채팅 버튼 */}
      <button onClick={() => setShowChat(true)} className="fixed bottom-6 right-6 w-14 h-14 bg-blue-600 text-white rounded-full shadow-lg hover:bg-blue-700 flex items-center justify-center z-50">
        <span className="text-2xl">💬</span>
      </button>

      {/* 채팅 팝업 */}
      {showChat && (
        <div className="fixed inset-0 bg-black/50 z-[9999] flex items-center justify-center">
          <div className="bg-white rounded-lg shadow-2xl w-[400px] h-[600px] flex flex-col">
            <div className="p-4 border-b bg-gradient-to-r from-blue-600 to-blue-700 rounded-t-lg flex items-center justify-between">
              <div><h2 className="text-lg font-bold text-white">AI 챗봇</h2><p className="text-blue-100 text-sm">아파트명이나 동이름으로 검색</p></div>
              <button onClick={() => setShowChat(false)} className="text-white/70 hover:text-white text-2xl">×</button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {chatMessages.length === 0 && <div className="text-center text-gray-400 mt-8"><div className="text-4xl mb-4">🏢</div><p>아파트명이나 동이름을 입력하세요</p></div>}
              {chatMessages.map((msg, i) => (
                <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-lg p-3 text-sm ${msg.role === 'user' ? 'bg-blue-600 text-white' : msg.role === 'system' ? 'bg-yellow-50 text-yellow-800 border border-yellow-200' : 'bg-gray-100'}`}>{msg.content}</div>
                </div>
              ))}
              {isTyping && <div className="flex justify-start"><div className="bg-gray-100 rounded-lg p-3 flex space-x-1"><div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" /><div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} /><div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} /></div></div>}
              <div ref={chatEndRef} />
            </div>
            <div className="p-4 border-t">
              <div className="flex gap-2">
                <input type="text" value={inputMessage} onChange={e => setInputMessage(e.target.value)} onKeyPress={e => e.key === 'Enter' && handleSendMessage()} placeholder="아파트명 또는 동이름..." disabled={isTyping} className="flex-1 px-4 py-2 border rounded-lg text-sm" />
                <button onClick={handleSendMessage} disabled={isTyping || !inputMessage.trim()} className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm disabled:bg-gray-300">전송</button>
              </div>
            </div>
          </div>
        </div>
      )}
        </div>
      </main>
    </div>
  )
}

