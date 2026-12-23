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

export default function MarketsPage() {
  const [markets, setMarkets] = useState<Market[]>([])
  const [loading, setLoading] = useState(true)
  const [mounted, setMounted] = useState(false)
  const [selectedMarket, setSelectedMarket] = useState<Market | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedRegion, setSelectedRegion] = useState<string>('')
  const [selectedType, setSelectedType] = useState<string>('')
  const [flyToCenter, setFlyToCenter] = useState<[number, number] | null>(null)
  const [mapKey, setMapKey] = useState(0)
  const [markerIcon, setMarkerIcon] = useState<L.Icon | null>(null)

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
    return markets.filter(m => {
      const matchesSearch = !searchTerm || 
        m.mrktNm?.includes(searchTerm) || 
        m.rdnmadr?.includes(searchTerm)
      const matchesRegion = !selectedRegion || m.rdnmadr?.startsWith(selectedRegion)
      const matchesType = !selectedType || m.mrktType === selectedType
      return matchesSearch && matchesRegion && matchesType
    })
  }, [markets, searchTerm, selectedRegion, selectedType])

  const handleMarketClick = (market: Market) => {
    setSelectedMarket(market)
    if (market.latitude && market.longitude) {
      setFlyToCenter([parseFloat(market.latitude), parseFloat(market.longitude)])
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
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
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
              <div className="flex flex-wrap gap-1 lg:gap-1.5 items-center mb-2">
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
                {markerIcon && filteredMarkets.slice(0, 500).map((market, idx) => {
                  if (!market.latitude || !market.longitude) return null
                  const lat = parseFloat(market.latitude)
                  const lng = parseFloat(market.longitude)
                  if (isNaN(lat) || isNaN(lng)) return null
                  return (
                    <Marker 
                      key={`${market.mrktNm}-${idx}`}
                      position={[lat, lng]}
                      icon={markerIcon}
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
                      <th className="px-2 py-1 text-left font-medium text-gray-500">시장명</th>
                      <th className="px-2 py-1 text-left font-medium text-gray-500">유형</th>
                      <th className="px-2 py-1 text-left font-medium text-gray-500">주소</th>
                      <th className="px-2 py-1 text-right font-medium text-gray-500">점포</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredMarkets.slice(0, 100).map((market, idx) => (
                      <tr 
                        key={`${market.mrktNm}-${idx}`}
                        className={`hover:bg-gray-50 cursor-pointer ${selectedMarket?.mrktNm === market.mrktNm ? 'bg-blue-50' : ''}`}
                        onClick={() => handleMarketClick(market)}
                      >
                        <td className="px-2 py-1 font-medium">{market.mrktNm}</td>
                        <td className="px-2 py-1">
                          <span 
                            className="px-1.5 py-0.5 text-[10px] rounded-full text-white"
                            style={{ backgroundColor: MARKET_TYPE_COLORS[market.mrktType] || '#6B7280' }}
                          >
                            {market.mrktType}
                          </span>
                        </td>
                        <td className="px-2 py-1 text-gray-500 truncate max-w-[200px]">{market.rdnmadr}</td>
                        <td className="px-2 py-1 text-right">{market.storNumber || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* 오른쪽: 시장 상세 정보 */}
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
                    <button onClick={() => setSelectedMarket(null)} className="text-white/70 hover:text-white text-xl">×</button>
                  </div>
                </div>

                <div className="p-4 border-b bg-gray-50">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-gray-500">주소</span>
                      <p className="font-medium text-gray-800">{selectedMarket.rdnmadr}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">개설주기</span>
                      <p className="font-medium text-gray-800">{selectedMarket.mrktEstblCycle || '-'}</p>
                    </div>
                    <div>
                      <span className="text-gray-500">개설연도</span>
                      <p className="font-medium text-gray-800">{selectedMarket.estblYear || '-'}년</p>
                    </div>
                    <div>
                      <span className="text-gray-500">전화번호</span>
                      <p className="font-medium text-gray-800">{selectedMarket.phoneNumber || '-'}</p>
                    </div>
                  </div>
                </div>

                <div className="p-4 border-b">
                  <h3 className="font-semibold text-gray-700 mb-2">편의시설</h3>
                  <div className="flex gap-3">
                    <div className={`px-3 py-2 rounded-lg text-center ${selectedMarket.prkplceYn === 'Y' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-400'}`}>
                      <div className="text-lg">🅿️</div>
                      <div className="text-xs">주차장</div>
                    </div>
                    <div className={`px-3 py-2 rounded-lg text-center ${selectedMarket.pblicToiletYn === 'Y' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-400'}`}>
                      <div className="text-lg">🚻</div>
                      <div className="text-xs">화장실</div>
                    </div>
                  </div>
                </div>

                <div className="p-4 flex-1 overflow-y-auto">
                  <h3 className="font-semibold text-gray-700 mb-2">취급품목</h3>
                  <div className="flex flex-wrap gap-2">
                    {getProductList(selectedMarket.trtmntPrdlst).map((product, idx) => (
                      <span key={idx} className="px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs">
                        {product}
                      </span>
                    ))}
                  </div>

                  {selectedMarket.homepageUrl && (
                    <div className="mt-4">
                      <a 
                        href={selectedMarket.homepageUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:underline text-sm"
                      >
                        홈페이지 방문 →
                      </a>
                    </div>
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
                    <th className="px-2 py-1 text-left font-medium text-gray-500">유형</th>
                    <th className="px-2 py-1 text-right font-medium text-gray-500">점포</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredMarkets.slice(0, 50).map((market, idx) => (
                    <tr 
                      key={`mobile-${market.mrktNm}-${idx}`}
                      className={`hover:bg-gray-50 cursor-pointer ${selectedMarket?.mrktNm === market.mrktNm ? 'bg-blue-50' : ''}`}
                      onClick={() => handleMarketClick(market)}
                    >
                      <td className="px-2 py-1 font-medium">{market.mrktNm}</td>
                      <td className="px-2 py-1">
                        <span 
                          className="px-1.5 py-0.5 text-[10px] rounded-full text-white"
                          style={{ backgroundColor: MARKET_TYPE_COLORS[market.mrktType] || '#6B7280' }}
                        >
                          {market.mrktType}
                        </span>
                      </td>
                      <td className="px-2 py-1 text-right">{market.storNumber || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
