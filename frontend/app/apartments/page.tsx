'use client'

import { useState, useEffect, useMemo } from 'react'

interface Apartment {
  complex_no: string
  complex_name: string
  address: string
  total_dong_count: string
  total_household_count: string
  use_approve_ymd: string
  min_supply_area: string
  max_supply_area: string
  pyeong_names: string
}

type SortKey = 'complex_name' | 'city' | 'district' | 'dong_count' | 'household_count' | 'approve_year' | 'age' | 'min_area' | 'max_area'

function getApproveYear(ymd: string): number {
  if (!ymd) return 0
  return parseInt(ymd.substring(0, 4)) || 0
}

function getAge(ymd: string): number {
  if (!ymd) return 0
  const year = getApproveYear(ymd)
  if (year === 0) return 0
  return new Date().getFullYear() - year
}

function sqmToPyeong(sqm: string): number {
  const val = parseFloat(sqm) || 0
  return Math.round(val / 3.3058)
}

function getMinMaxPyeong(pyeongNames: string): { min: number; max: number } {
  if (!pyeongNames) return { min: 0, max: 0 }
  const parts = pyeongNames.split(',').map(s => s.trim())
  const firstVal = parseInt(parts[0]) || 0
  const lastVal = parseInt(parts[parts.length - 1]) || 0
  return { min: firstVal, max: lastVal }
}
type SortOrder = 'asc' | 'desc'

function parseAddress(address: string) {
  const parts = address.split(' ')
  const city = parts[0] || ''
  const gu = parts[1] || ''
  const dong = parts.slice(2).join(' ') || ''
  return { city, gu, dong }
}

function getSizeCategory(households: number): string {
  if (households < 100) return '소형'
  if (households < 300) return '중소형'
  if (households < 500) return '중형'
  if (households < 1000) return '중대형'
  if (households < 2000) return '대형'
  return '초대형'
}

export default function ApartmentsPage() {
  const [apartments, setApartments] = useState<Apartment[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedSize, setSelectedSize] = useState<string>('전체')
  const [selectedCity, setSelectedCity] = useState<string>('전체')
  const [selectedGu, setSelectedGu] = useState<string>('전체')
  const [selectedDong, setSelectedDong] = useState<string>('전체')
  const [sortKey, setSortKey] = useState<SortKey>('household_count')
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc')

  useEffect(() => {
    fetch('/api/apartments')
      .then(res => res.json())
      .then(data => {
        setApartments(data)
        setLoading(false)
      })
      .catch(err => {
        console.error('Error loading apartments:', err)
        setLoading(false)
      })
  }, [])

  const sizeCategories = ['전체', '소형', '중소형', '중형', '중대형', '대형', '초대형']

  const cities = useMemo(() => {
    const citySet = new Set<string>()
    apartments.forEach(apt => {
      const { city } = parseAddress(apt.address)
      if (city) citySet.add(city)
    })
    return ['전체', ...Array.from(citySet).sort()]
  }, [apartments])

  const gus = useMemo(() => {
    const guSet = new Set<string>()
    apartments.forEach(apt => {
      const { city, gu } = parseAddress(apt.address)
      if (selectedCity === '전체' || city === selectedCity) {
        if (gu) guSet.add(gu)
      }
    })
    return ['전체', ...Array.from(guSet).sort()]
  }, [apartments, selectedCity])

  const dongs = useMemo(() => {
    const dongSet = new Set<string>()
    apartments.forEach(apt => {
      const { city, gu, dong } = parseAddress(apt.address)
      if ((selectedCity === '전체' || city === selectedCity) &&
          (selectedGu === '전체' || gu === selectedGu)) {
        if (dong) dongSet.add(dong)
      }
    })
    return ['전체', ...Array.from(dongSet).sort()]
  }, [apartments, selectedCity, selectedGu])

  const totalSizeCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    sizeCategories.forEach(cat => counts[cat] = 0)
    apartments.forEach(apt => {
      const households = parseInt(apt.total_household_count) || 0
      const category = getSizeCategory(households)
      counts[category] = (counts[category] || 0) + 1
      counts['전체'] = (counts['전체'] || 0) + 1
    })
    return counts
  }, [apartments])

  const sizeCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    sizeCategories.forEach(cat => counts[cat] = 0)
    apartments.forEach(apt => {
      const { city, gu, dong } = parseAddress(apt.address)
      if (selectedCity !== '전체' && city !== selectedCity) return
      if (selectedGu !== '전체' && gu !== selectedGu) return
      if (selectedDong !== '전체' && dong !== selectedDong) return
      
      const households = parseInt(apt.total_household_count) || 0
      const category = getSizeCategory(households)
      counts[category] = (counts[category] || 0) + 1
      counts['전체'] = (counts['전체'] || 0) + 1
    })
    return counts
  }, [apartments, selectedCity, selectedGu, selectedDong])

  const filteredApartments = useMemo(() => {
    return apartments.filter(apt => {
      const { city, gu, dong } = parseAddress(apt.address)
      const households = parseInt(apt.total_household_count) || 0
      const sizeCategory = getSizeCategory(households)

      if (selectedCity !== '전체' && city !== selectedCity) return false
      if (selectedGu !== '전체' && gu !== selectedGu) return false
      if (selectedDong !== '전체' && dong !== selectedDong) return false
      if (selectedSize !== '전체' && sizeCategory !== selectedSize) return false
      if (searchTerm) {
        const term = searchTerm.toLowerCase()
        if (!apt.complex_name.toLowerCase().includes(term) && !apt.address.toLowerCase().includes(term)) {
          return false
        }
      }
      return true
    })
  }, [apartments, selectedCity, selectedGu, selectedDong, selectedSize, searchTerm])

  const sortedApartments = useMemo(() => {
    return [...filteredApartments].sort((a, b) => {
      let aVal: string | number, bVal: string | number
      
      switch (sortKey) {
        case 'complex_name':
          aVal = a.complex_name
          bVal = b.complex_name
          break
        case 'city':
          aVal = parseAddress(a.address).city
          bVal = parseAddress(b.address).city
          break
        case 'district':
          aVal = parseAddress(a.address).gu + ' ' + parseAddress(a.address).dong
          bVal = parseAddress(b.address).gu + ' ' + parseAddress(b.address).dong
          break
        case 'dong_count':
          aVal = parseInt(a.total_dong_count) || 0
          bVal = parseInt(b.total_dong_count) || 0
          break
        case 'household_count':
          aVal = parseInt(a.total_household_count) || 0
          bVal = parseInt(b.total_household_count) || 0
          break
        case 'approve_year':
          aVal = getApproveYear(a.use_approve_ymd)
          bVal = getApproveYear(b.use_approve_ymd)
          break
        case 'age':
          aVal = getAge(a.use_approve_ymd)
          bVal = getAge(b.use_approve_ymd)
          break
        case 'min_area':
          aVal = getMinMaxPyeong(a.pyeong_names).min
          bVal = getMinMaxPyeong(b.pyeong_names).min
          break
        case 'max_area':
          aVal = getMinMaxPyeong(a.pyeong_names).max
          bVal = getMinMaxPyeong(b.pyeong_names).max
          break
        default:
          return 0
      }

      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortOrder === 'asc' ? aVal - bVal : bVal - aVal
      }
      return sortOrder === 'asc' 
        ? String(aVal).localeCompare(String(bVal), 'ko')
        : String(bVal).localeCompare(String(aVal), 'ko')
    })
  }, [filteredApartments, sortKey, sortOrder])

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')
    } else {
      setSortKey(key)
      setSortOrder(['household_count', 'dong_count', 'age'].includes(key) ? 'desc' : 'asc')
    }
  }

  const SortIcon = ({ columnKey }: { columnKey: SortKey }) => {
    if (sortKey !== columnKey) return <span className="text-gray-300 ml-1">↕</span>
    return <span className="text-blue-600 ml-1">{sortOrder === 'asc' ? '↑' : '↓'}</span>
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-500">데이터 로딩 중...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-1">아파트 현황</h1>
        <p className="text-xs text-gray-500 mb-6">데이터: 네이버 부동산 아파트 정보</p>

        {/* 시/구/동 선택 + 규모별 바차트 */}
        <div className="bg-white rounded-lg shadow p-4 mb-6">
          <div className="flex flex-col lg:flex-row gap-6">
            {/* 왼쪽: 시/구/동 선택 */}
            <div className="flex-1">
              <div className="mb-3">
                <h3 className="text-sm font-medium text-gray-700 mb-2">시/도</h3>
                <div className="flex flex-wrap gap-2">
                  {cities.map(city => (
                    <button
                      key={city}
                      onClick={() => {
                        setSelectedCity(city)
                        setSelectedGu('전체')
                        setSelectedDong('전체')
                      }}
                      className={`px-3 py-1 text-sm rounded-full transition-colors ${
                        selectedCity === city
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                      }`}
                    >
                      {city}
                    </button>
                  ))}
                </div>
              </div>
              {selectedCity !== '전체' && (
                <div className="mb-3">
                  <h3 className="text-sm font-medium text-gray-700 mb-2">구/군</h3>
                  <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                    {gus.map(gu => (
                      <button
                        key={gu}
                        onClick={() => {
                          setSelectedGu(gu)
                          setSelectedDong('전체')
                        }}
                        className={`px-3 py-1 text-sm rounded-full transition-colors ${
                          selectedGu === gu
                            ? 'bg-blue-600 text-white'
                            : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                        }`}
                      >
                        {gu}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {selectedGu !== '전체' && (
                <div>
                  <h3 className="text-sm font-medium text-gray-700 mb-2">동/읍/면</h3>
                  <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                    {dongs.map(dong => (
                      <button
                        key={dong}
                        onClick={() => setSelectedDong(dong)}
                        className={`px-3 py-1 text-sm rounded-full transition-colors ${
                          selectedDong === dong
                            ? 'bg-blue-600 text-white'
                            : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                        }`}
                      >
                        {dong}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 오른쪽: 규모별 가로 바차트 */}
            <div className="lg:w-80">
              <h3 className="text-sm font-medium text-gray-700 mb-2">단지 규모별 현황</h3>
              <div className="space-y-2">
                {sizeCategories.filter(cat => cat !== '전체').map(cat => {
                  const count = sizeCounts[cat] || 0
                  const totalCount = totalSizeCounts[cat] || 0
                  const maxCount = Math.max(...sizeCategories.filter(c => c !== '전체').map(c => sizeCounts[c] || 0))
                  const maxTotalCount = Math.max(...sizeCategories.filter(c => c !== '전체').map(c => totalSizeCounts[c] || 0))
                  const percentage = maxCount > 0 ? (count / maxCount) * 100 : 0
                  const totalPercentage = maxTotalCount > 0 ? (totalCount / maxTotalCount) * 100 : 0
                  const criteria: Record<string, string> = {
                    '소형': '~100',
                    '중소형': '100~300',
                    '중형': '300~500',
                    '중대형': '500~1000',
                    '대형': '1000~2000',
                    '초대형': '2000~'
                  }
                  return (
                    <button
                      key={cat}
                      onClick={() => setSelectedSize(selectedSize === cat ? '전체' : cat)}
                      className={`w-full text-left ${selectedSize === cat ? 'opacity-100' : 'opacity-70 hover:opacity-100'}`}
                    >
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className={`font-medium ${selectedSize === cat ? 'text-blue-600' : 'text-gray-700'}`}>
                          {cat} <span className="text-gray-400">({criteria[cat]})</span>
                        </span>
                        <span className={`${selectedSize === cat ? 'text-blue-600 font-bold' : 'text-gray-600'}`}>
                          {count.toLocaleString()}
                        </span>
                      </div>
                      <div className="h-4 bg-gray-100 rounded-full overflow-hidden relative">
                        <div
                          className={`h-full rounded-full transition-all ${selectedSize === cat ? 'bg-blue-600' : 'bg-blue-400'}`}
                          style={{ width: `${percentage}%` }}
                        />
                        {selectedCity !== '전체' && (
                          <div
                            className="absolute top-0 h-full w-0.5 bg-gray-400"
                            style={{ left: `${totalPercentage}%` }}
                            title={`전체 기준: ${totalCount.toLocaleString()}`}
                          />
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>

        {/* 검색 */}
        <div className="bg-white rounded-lg shadow p-4 mb-6">
          <input
            type="text"
            placeholder="단지명 또는 주소 검색..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* 결과 카운트 */}
        <div className="mb-4 text-sm text-gray-600">
          총 <span className="font-semibold text-blue-600">{sortedApartments.length.toLocaleString()}</span>개 단지
        </div>

        {/* 테이블 */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th 
                    className="px-4 py-3 text-left text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-100"
                    onClick={() => handleSort('complex_name')}
                  >
                    단지명 <SortIcon columnKey="complex_name" />
                  </th>
                  <th 
                    className="px-4 py-3 text-left text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-100"
                    onClick={() => handleSort('city')}
                  >
                    시/도 <SortIcon columnKey="city" />
                  </th>
                  <th 
                    className="px-4 py-3 text-left text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-100"
                    onClick={() => handleSort('district')}
                  >
                    구/동 <SortIcon columnKey="district" />
                  </th>
                  <th 
                    className="px-4 py-3 text-right text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-100"
                    onClick={() => handleSort('dong_count')}
                  >
                    동수 <SortIcon columnKey="dong_count" />
                  </th>
                  <th 
                    className="px-4 py-3 text-right text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-100"
                    onClick={() => handleSort('household_count')}
                  >
                    세대수 <SortIcon columnKey="household_count" />
                  </th>
                  <th 
                    className="px-4 py-3 text-right text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-100"
                    onClick={() => handleSort('approve_year')}
                  >
                    준공연도 <SortIcon columnKey="approve_year" />
                  </th>
                  <th 
                    className="px-4 py-3 text-right text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-100"
                    onClick={() => handleSort('age')}
                  >
                    년수 <SortIcon columnKey="age" />
                  </th>
                  <th 
                    className="px-4 py-3 text-right text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-100"
                    onClick={() => handleSort('min_area')}
                  >
                    최소(㎡) <SortIcon columnKey="min_area" />
                  </th>
                  <th 
                    className="px-4 py-3 text-right text-sm font-medium text-gray-700 cursor-pointer hover:bg-gray-100"
                    onClick={() => handleSort('max_area')}
                  >
                    최대(㎡) <SortIcon columnKey="max_area" />
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {sortedApartments.slice(0, 100).map((apt, idx) => {
                  const { city, gu, dong } = parseAddress(apt.address)
                  return (
                    <tr key={apt.complex_no || idx} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm text-gray-900">{apt.complex_name}</td>
                      <td className="px-4 py-3 text-sm text-gray-600">{city}</td>
                      <td className="px-4 py-3 text-sm text-gray-600">{gu} {dong}</td>
                      <td className="px-4 py-3 text-sm text-gray-900 text-right">{parseInt(apt.total_dong_count || '0').toLocaleString()}</td>
                      <td className="px-4 py-3 text-sm text-gray-900 text-right font-medium">{parseInt(apt.total_household_count || '0').toLocaleString()}</td>
                      <td className="px-4 py-3 text-sm text-gray-600 text-right">{getApproveYear(apt.use_approve_ymd) || '-'}</td>
                      <td className="px-4 py-3 text-sm text-gray-600 text-right">{getAge(apt.use_approve_ymd) ? `${getAge(apt.use_approve_ymd)}년` : '-'}</td>
                      <td className="px-4 py-3 text-sm text-gray-600 text-right">{getMinMaxPyeong(apt.pyeong_names).min || '-'}</td>
                      <td className="px-4 py-3 text-sm text-gray-600 text-right">{getMinMaxPyeong(apt.pyeong_names).max || '-'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {sortedApartments.length > 100 && (
            <div className="px-4 py-3 bg-gray-50 text-sm text-gray-500 text-center">
              상위 100개 단지 표시 중 (전체 {sortedApartments.length.toLocaleString()}개)
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
