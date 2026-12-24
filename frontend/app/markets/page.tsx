'use client'

import { useEffect, useState, useMemo } from 'react'
import dynamic from 'next/dynamic'

const MapContainer = dynamic(
  () => import('react-leaflet').then((mod) => mod.MapContainer),
  { ssr: false }
)
const TileLayer = dynamic(
  () => import('react-leaflet').then((mod) => mod.TileLayer),
  { ssr: false }
)
const Marker = dynamic(
  () => import('react-leaflet').then((mod) => mod.Marker),
  { ssr: false }
)
const Popup = dynamic(
  () => import('react-leaflet').then((mod) => mod.Popup),
  { ssr: false }
)

import 'leaflet/dist/leaflet.css'

interface Market {
  mrktNm: string
  mrktType: string
  rdnmadr: string
  lnmadr: string
  mrktEstblCycle: string
  latitude: string
  longitude: string
  storNumber: string
  trtmntPrdlst: string
  useGcct: string
  homepageUrl: string
  pblicToiletYn: string
  prkplceYn: string
  estblYear: string
  phoneNumber: string
}

const MARKET_TYPE_COLORS: Record<string, string> = {
  '상설장': '#3B82F6',
  '5일장': '#10B981',
  '상설장+5일장': '#8B5CF6',
  '상설장+4일장': '#F59E0B',
  '상설장+3일장': '#EF4444',
  '4일장': '#06B6D4',
  '3일장': '#EC4899',
}

const MARKET_SIZE_COLORS: Record<string, string> = {
  '소형': '#9CA3AF',
  '중형': '#3B82F6',
  '대형': '#8B5CF6',
  '초대형': '#EF4444',
}

function getSido(address: string): string {
  if (!address) return '-'
  const parts = address.split(' ')
  if (parts[0]) {
    return parts[0].replace('특별시', '').replace('광역시', '').replace('특별자치시', '').replace('특별자치도', '')
  }
  return '-'
}

function getDong(address: string): string {
  if (!address) return '-'
  const parts = address.split(' ')
  for (let i = 2; i < parts.length; i++) {
    if (parts[i].endsWith('동') || parts[i].endsWith('읍') || parts[i].endsWith('면') || parts[i].endsWith('리')) {
      return parts[i]
    }
  }
  return '-'
}

function getMarketSize(storNumber: string): string {
  const num = parseInt(storNumber) || 0
  if (num < 50) return '소형'
  if (num < 100) return '중형'
  if (num < 200) return '대형'
  return '초대형'
}

function FlyToHandlerInner({ center }: { center: [number, number] | null }) {
  const { useMap } = require('react-leaflet')
  const map = useMap()
  useEffect(() => {
    if (center) {
      map.flyTo(center, 15, { duration: 0.5 })
    }
  }, [center, map])
  return null
}
const FlyToHandler = dynamic(() => Promise.resolve(FlyToHandlerInner), { ssr: false })

function parseAnalysisText(text: string): { oneLiner: string, sections: { title: string, feature?: string, strategy?: string, evidence?: string }[] } {
  const sections: { title: string, feature?: string, strategy?: string, evidence?: string }[] = []
  const lines = text.split('\n')
  let currentSection: { title: string, feature?: string, strategy?: string, evidence?: string } | null = null
  let oneLiner = ''
  
  for (const line of lines) {
    const cleaned = line.replace(/\*\*/g, '').trim()
    if (!cleaned) continue
    
    if (cleaned.startsWith('한 줄 정의') && cleaned.includes(':')) {
      oneLiner = cleaned.split(':').slice(1).join(':').trim()
      continue
    }
    
    const numMatch = cleaned.match(/^(\d+)[\.\)\s]+\s*(.+)/)
    if (numMatch) {
      if (currentSection) sections.push(currentSection)
      currentSection = { title: `${sections.length + 1}. ${numMatch[2]}` }
    } else if (cleaned.match(/^[•\-]\s*설명\s*[:：]/i)) {
      if (currentSection) currentSection.feature = cleaned.replace(/^[•\-]\s*설명\s*[:：]\s*/i, '')
    } else if (cleaned.match(/^[•\-]\s*(전략\s*Tip|전략팁)\s*[:：]/i)) {
      if (currentSection) currentSection.strategy = cleaned.replace(/^[•\-]\s*(전략\s*Tip|전략팁)\s*[:：]\s*/i, '')
    } else if (cleaned.match(/^[•\-]\s*상권데이터\s*[:：]/i)) {
      if (currentSection) currentSection.evidence = cleaned.replace(/^[•\-]\s*상권데이터\s*[:：]\s*/i, '')
    } else if (currentSection && !currentSection.feature && cleaned.length > 10 && !cleaned.match(/^[•\-]/)) {
      currentSection.feature = (currentSection.feature || '') + ' ' + cleaned
      currentSection.feature = currentSection.feature.trim()
    }
  }
  if (currentSection) sections.push(currentSection)
  
  return { oneLiner, sections }
}

function ToggleSection({ title, children, defaultOpen = false }: { title: string, children: React.ReactNode, defaultOpen?: boolean }) {
  const [isOpen, setIsOpen] = useState(defaultOpen)
  return (
    <div className="border-b border-gray-100">
      <button 
        onClick={() => setIsOpen(!isOpen)} 
        className="w-full flex items-center justify-between py-3 px-2 text-left hover:bg-gray-50 rounded"
      >
        <span className="font-semibold text-sm text-green-700">{title}</span>
        <span className="text-gray-400 text-sm">{isOpen ? '▲' : '▼'}</span>
      </button>
      {isOpen && <div className="pb-3 pl-4 text-sm text-gray-700">{children}</div>}
    </div>
  )
}

export default function MarketsPage() {
  const [markets, setMarkets] = useState<Market[]>([])
  const [loading, setLoading] = useState(true)
  const [mounted, setMounted] = useState(false)
  const [selectedMarket, setSelectedMarket] = useState<Market | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedRegion, setSelectedRegion] = useState<string>('')
  const [selectedType, setSelectedType] = useState<string>('')
  const [selectedSize, setSelectedSize] = useState<string>('')
  const [flyToCenter, setFlyToCenter] = useState<[number, number] | null>(null)
  const [markerIcon, setMarkerIcon] = useState<L.Icon | null>(null)
  const [selectedMarkerIcon, setSelectedMarkerIcon] = useState<L.Icon | null>(null)
  const [analysisResult, setAnalysisResult] = useState<string>('')
  const [analysisLoading, setAnalysisLoading] = useState(false)
  const [sortKey, setSortKey] = useState<string>('')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc')

  useEffect(() => {
    setMounted(true)
    
    if (typeof window !== 'undefined') {
      const L = require('leaflet')
      const icon = new L.Icon({
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41]
      })
      setMarkerIcon(icon)
      
      const selectedIcon = new L.Icon({
        iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41]
      })
      setSelectedMarkerIcon(selectedIcon)
    }

    async function loadData() {
      try {
        const res = await fetch('/api/markets')
        const data = await res.json()
        setMarkets(data)
      } catch (err) {
        console.error('시장 데이터 로드 실패:', err)
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [])

  const regions = useMemo(() => {
    const regionSet = new Set<string>()
    markets.forEach(m => {
      const parts = m.rdnmadr?.split(' ')
      if (parts && parts[0]) regionSet.add(parts[0])
    })
    return Array.from(regionSet).sort()
  }, [markets])

  const marketTypes = useMemo(() => {
    const typeSet = new Set<string>()
    markets.forEach(m => {
      if (m.mrktType) typeSet.add(m.mrktType)
    })
    return Array.from(typeSet).sort()
  }, [markets])

  const filteredMarkets = useMemo(() => {
    let result = markets.filter(m => {
      const matchesSearch = !searchTerm || 
        m.mrktNm?.includes(searchTerm) || 
        m.rdnmadr?.includes(searchTerm)
      const matchesRegion = !selectedRegion || m.rdnmadr?.startsWith(selectedRegion)
      const matchesType = !selectedType || m.mrktType === selectedType
      const matchesSize = !selectedSize || getMarketSize(m.storNumber) === selectedSize
      return matchesSearch && matchesRegion && matchesType && matchesSize
    })
    
    if (sortKey) {
      result = [...result].sort((a, b) => {
        let valA: string | number = ''
        let valB: string | number = ''
        
        switch (sortKey) {
          case 'mrktNm': valA = a.mrktNm || ''; valB = b.mrktNm || ''; break
          case 'size': valA = parseInt(a.storNumber) || 0; valB = parseInt(b.storNumber) || 0; break
          case 'mrktType': valA = a.mrktType || ''; valB = b.mrktType || ''; break
          case 'sido': valA = getSido(a.rdnmadr); valB = getSido(b.rdnmadr); break
          case 'dong': valA = getDong(a.rdnmadr); valB = getDong(b.rdnmadr); break
          case 'storNumber': valA = parseInt(a.storNumber) || 0; valB = parseInt(b.storNumber) || 0; break
        }
        
        if (typeof valA === 'number' && typeof valB === 'number') {
          return sortOrder === 'asc' ? valA - valB : valB - valA
        }
        return sortOrder === 'asc' 
          ? String(valA).localeCompare(String(valB)) 
          : String(valB).localeCompare(String(valA))
      })
    }
    
    return result
  }, [markets, searchTerm, selectedRegion, selectedType, selectedSize, sortKey, sortOrder])
  
  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
    } else {
      setSortKey(key)
      setSortOrder('asc')
    }
  }

  const handleMarketClick = async (market: Market) => {
    setSelectedMarket(market)
    setAnalysisResult('')
    setAnalysisLoading(true)
    
    if (market.latitude && market.longitude) {
      setFlyToCenter([parseFloat(market.latitude), parseFloat(market.longitude)])
    }

    try {
      const res = await fetch('/api/explain-market', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ market })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || '분석 실패')
      setAnalysisResult(data.explanation || '')
    } catch (err) {
      setAnalysisResult(`오류: ${err instanceof Error ? err.message : '알 수 없는 오류'}`)
    } finally {
      setAnalysisLoading(false)
    }
  }

  const getProductList = (products: string) => {
    if (!products) return []
    return products.split('+').filter(p => p.trim())
  }

  if (!mounted || loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-500"></div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <main className="p-3">
        <div className="flex flex-col lg:flex-row lg:h-[calc(100vh-110px)] gap-3">
          {/* 왼쪽: 지도 + 표 */}
          <div className="w-full lg:w-[55%] flex flex-col space-y-2 order-1">
            <div className="bg-white rounded-lg shadow p-1.5">
              <div className="flex flex-wrap gap-1 lg:gap-1.5 items-center mb-1">
                <span className="text-xs lg:text-sm text-gray-500">지역:</span>
                <select 
                  value={selectedRegion} 
                  onChange={e => setSelectedRegion(e.target.value)}
                  className="px-2 py-0.5 text-xs lg:text-sm border rounded"
                >
                  <option value="">전체</option>
                  {regions.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
                <span className="text-xs lg:text-sm text-gray-500 ml-2">유형:</span>
                <select 
                  value={selectedType} 
                  onChange={e => setSelectedType(e.target.value)}
                  className="px-2 py-0.5 text-xs lg:text-sm border rounded"
                >
                  <option value="">전체</option>
                  {marketTypes.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="flex flex-wrap gap-1 lg:gap-1.5 items-center mb-2">
                <span className="text-xs lg:text-sm text-gray-500">규모:</span>
                <button 
                  onClick={() => setSelectedSize('')}
                  className={`px-2 py-0.5 rounded-full text-xs lg:text-sm ${!selectedSize ? 'bg-gray-800 text-white' : 'bg-gray-100 text-gray-600'}`}
                >
                  전체
                </button>
                {['소형', '중형', '대형', '초대형'].map(size => (
                  <button 
                    key={size}
                    onClick={() => setSelectedSize(selectedSize === size ? '' : size)}
                    className="px-2 py-0.5 rounded-full text-xs lg:text-sm text-white"
                    style={{ backgroundColor: selectedSize === size ? MARKET_SIZE_COLORS[size] : `${MARKET_SIZE_COLORS[size]}80` }}
                  >
                    {size}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 lg:gap-2">
                <span className="text-xs lg:text-sm text-gray-500">🏪</span>
                <input
                  type="text"
                  placeholder="시장명 또는 주소 검색"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="flex-1 px-2 py-1 text-xs lg:text-sm border rounded"
                />
                <span className="text-xs text-gray-400">{filteredMarkets.length}개</span>
              </div>
            </div>

            <div className="bg-white rounded-lg shadow overflow-hidden relative" style={{ height: '450px' }}>
              <MapContainer center={[36.5, 127.5]} zoom={7} style={{ height: '100%', width: '100%' }}>
                <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <FlyToHandler center={flyToCenter} />
                {markerIcon && selectedMarkerIcon && filteredMarkets.slice(0, 500).map((market, idx) => {
                  if (!market.latitude || !market.longitude) return null
                  const lat = parseFloat(market.latitude)
                  const lng = parseFloat(market.longitude)
                  if (isNaN(lat) || isNaN(lng)) return null
                  const isSelected = selectedMarket?.mrktNm === market.mrktNm
                  return (
                    <Marker 
                      key={`${market.mrktNm}-${idx}`}
                      position={[lat, lng]}
                      icon={isSelected ? selectedMarkerIcon : markerIcon}
                      eventHandlers={{
                        click: () => handleMarketClick(market)
                      }}
                    >
                      <Popup>
                        <div className="text-sm">
                          <strong>{market.mrktNm}</strong>
                          <br />
                          <span className="text-gray-500">{market.mrktType}</span>
                        </div>
                      </Popup>
                    </Marker>
                  )
                })}
              </MapContainer>
            </div>

            {/* 시장 목록 테이블 */}
            <div className="hidden lg:flex bg-white rounded-lg shadow flex-1 flex-col overflow-hidden">
              <div className="flex-1 overflow-auto">
                <table className="min-w-full text-xs">
                  <thead className="bg-gray-50 sticky top-0">
                    <tr>
                      <th className="px-2 py-1 text-left font-medium text-gray-500 cursor-pointer hover:bg-gray-100" onClick={() => handleSort('mrktNm')}>
                        시장명 {sortKey === 'mrktNm' && (sortOrder === 'asc' ? '↑' : '↓')}
                      </th>
                      <th className="px-2 py-1 text-left font-medium text-gray-500 cursor-pointer hover:bg-gray-100" onClick={() => handleSort('size')}>
                        규모 {sortKey === 'size' && (sortOrder === 'asc' ? '↑' : '↓')}
                      </th>
                      <th className="px-2 py-1 text-left font-medium text-gray-500 cursor-pointer hover:bg-gray-100" onClick={() => handleSort('mrktType')}>
                        유형 {sortKey === 'mrktType' && (sortOrder === 'asc' ? '↑' : '↓')}
                      </th>
                      <th className="px-2 py-1 text-left font-medium text-gray-500 cursor-pointer hover:bg-gray-100" onClick={() => handleSort('sido')}>
                        시도 {sortKey === 'sido' && (sortOrder === 'asc' ? '↑' : '↓')}
                      </th>
                      <th className="px-2 py-1 text-left font-medium text-gray-500 cursor-pointer hover:bg-gray-100" onClick={() => handleSort('dong')}>
                        동 {sortKey === 'dong' && (sortOrder === 'asc' ? '↑' : '↓')}
                      </th>
                      <th className="px-2 py-1 text-right font-medium text-gray-500 cursor-pointer hover:bg-gray-100" onClick={() => handleSort('storNumber')}>
                        점포 {sortKey === 'storNumber' && (sortOrder === 'asc' ? '↑' : '↓')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredMarkets.slice(0, 100).map((market, idx) => {
                      const size = getMarketSize(market.storNumber)
                      return (
                        <tr 
                          key={`${market.mrktNm}-${idx}`}
                          className={`hover:bg-gray-50 cursor-pointer ${selectedMarket?.mrktNm === market.mrktNm ? 'bg-green-50' : ''}`}
                          onClick={() => handleMarketClick(market)}
                        >
                        <td className="px-2 py-1 font-medium">{market.mrktNm}</td>
                        <td className="px-2 py-1">
                          <span 
                            className="px-1.5 py-0.5 text-[10px] rounded-full text-white"
                            style={{ backgroundColor: MARKET_SIZE_COLORS[size] || '#6B7280' }}
                          >
                            {size}
                          </span>
                        </td>
                        <td className="px-2 py-1">
                          <span 
                            className="px-1.5 py-0.5 text-[10px] rounded-full text-white"
                            style={{ backgroundColor: MARKET_TYPE_COLORS[market.mrktType] || '#6B7280' }}
                          >
                            {market.mrktType}
                          </span>
                        </td>
                        <td className="px-2 py-1 text-gray-500">{getSido(market.rdnmadr)}</td>
                        <td className="px-2 py-1 text-gray-500">{getDong(market.rdnmadr)}</td>
                        <td className="px-2 py-1 text-right">{market.storNumber || '-'}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* 오른쪽: 시장 상세 정보 + AI 분석 */}
          <div className="w-full lg:flex-1 flex flex-col bg-white rounded-lg shadow overflow-hidden min-h-[400px] lg:min-h-0 order-2">
            {selectedMarket ? (
              <>
                <div className="p-4 border-b bg-gradient-to-r from-green-600 to-green-700">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-xl font-bold text-white">{selectedMarket.mrktNm}</h2>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="px-2 py-0.5 text-xs rounded-full text-white bg-white/30">{selectedMarket.mrktType}</span>
                        <span className="text-green-100 text-sm">점포 {selectedMarket.storNumber || '-'}개</span>
                      </div>
                    </div>
                    <button onClick={() => { setSelectedMarket(null); setAnalysisResult('') }} className="text-white/70 hover:text-white text-xl">×</button>
                  </div>
                </div>

                <div className="p-3 border-b bg-gray-50">
                  <div className="flex flex-col lg:flex-row gap-3">
                    {/* 기본 정보 */}
                    <div className="w-full lg:w-[40%]">
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-gray-500">개설주기</span>
                          <p className="font-medium">{selectedMarket.mrktEstblCycle || '-'}</p>
                        </div>
                        <div>
                          <span className="text-gray-500">개설연도</span>
                          <p className="font-medium">{selectedMarket.estblYear || '-'}년</p>
                        </div>
                      </div>
                      <div className="flex gap-2 mt-2">
                        <div className={`px-2 py-1 rounded text-center text-xs ${selectedMarket.prkplceYn === 'Y' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-400'}`}>
                          🅿️ 주차장
                        </div>
                        <div className={`px-2 py-1 rounded text-center text-xs ${selectedMarket.pblicToiletYn === 'Y' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-400'}`}>
                          🚻 화장실
                        </div>
                      </div>
                      <div className="mt-2">
                        <span className="text-xs text-gray-500">취급품목</span>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {getProductList(selectedMarket.trtmntPrdlst).slice(0, 5).map((product, idx) => (
                            <span key={idx} className="px-1.5 py-0.5 bg-green-100 text-green-700 rounded text-[10px]">
                              {product}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                    {/* AI 한줄 요약 */}
                    <div className="w-full lg:w-[60%] flex items-center">
                      {analysisResult && parseAnalysisText(analysisResult).oneLiner ? (
                        <p className="text-xs text-gray-700 leading-relaxed">{parseAnalysisText(analysisResult).oneLiner}</p>
                      ) : analysisLoading ? (
                        <p className="text-xs text-gray-400">AI 분석 중...</p>
                      ) : (
                        <p className="text-xs text-gray-400">시장을 선택하면 AI 분석이 시작됩니다</p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="h-[2px] bg-gray-200"></div>

                <div className="flex-1 overflow-y-auto px-4 py-2">
                  {analysisLoading ? (
                    <div className="flex items-center justify-center h-32">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-500"></div>
                      <span className="ml-3 text-gray-500">AI 분석 중...</span>
                    </div>
                  ) : analysisResult ? (
                    <div>
                      {parseAnalysisText(analysisResult).sections.map((section, i) => (
                        <ToggleSection key={i} title={section.title}>
                          {section.feature && (
                            <p className="mb-2 text-sm leading-relaxed text-gray-700">{section.feature}</p>
                          )}
                          {section.strategy && (
                            <div className="mb-2 p-3 bg-green-50 rounded-lg">
                              <p className="text-xs font-semibold text-green-700 mb-1">전략 Tip</p>
                              <p className="text-sm leading-relaxed text-gray-700">{section.strategy}</p>
                            </div>
                          )}
                          {section.evidence && (
                            <div className="mb-2 p-2 bg-gray-50 rounded">
                              <p className="text-xs text-gray-600">{section.evidence}</p>
                            </div>
                          )}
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
                  <div className="text-6xl mb-4">🏪</div>
                  <p className="text-lg font-medium">지도에서 시장을 선택하세요</p>
                  <p className="text-sm mt-2">또는 표에서 시장을 클릭하세요</p>
                </div>
              </div>
            )}
          </div>

          {/* 모바일 시장 목록 */}
          <div className="lg:hidden w-full order-3 bg-white rounded-lg shadow flex flex-col overflow-hidden" style={{ maxHeight: '300px' }}>
            <div className="flex-1 overflow-auto">
              <table className="min-w-full text-xs">
                <thead className="bg-gray-50 sticky top-0">
                  <tr>
                    <th className="px-2 py-1 text-left font-medium text-gray-500">시장명</th>
                    <th className="px-2 py-1 text-left font-medium text-gray-500">규모</th>
                    <th className="px-2 py-1 text-right font-medium text-gray-500">점포</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredMarkets.slice(0, 50).map((market, idx) => {
                    const size = getMarketSize(market.storNumber)
                    return (
                      <tr 
                        key={`mobile-${market.mrktNm}-${idx}`}
                        className={`hover:bg-gray-50 cursor-pointer ${selectedMarket?.mrktNm === market.mrktNm ? 'bg-green-50' : ''}`}
                        onClick={() => handleMarketClick(market)}
                      >
                        <td className="px-2 py-1 font-medium">{market.mrktNm}</td>
                        <td className="px-2 py-1">
                          <span 
                            className="px-1.5 py-0.5 text-[10px] rounded-full text-white"
                            style={{ backgroundColor: MARKET_SIZE_COLORS[size] || '#6B7280' }}
                          >
                            {size}
                          </span>
                        </td>
                        <td className="px-2 py-1 text-right">{market.storNumber || '-'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
