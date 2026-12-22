'use client'

import { useEffect, useState, useMemo } from 'react'
import { Dong, CLUSTER_COLORS } from '@/types'
import Link from 'next/link'

export default function DongsPage() {
  const [dongs, setDongs] = useState<Dong[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState({
    gu: '',
    cluster: '',
    search: ''
  })
  const [sortConfig, setSortConfig] = useState<{ key: keyof Dong; direction: 'asc' | 'desc' } | null>(null)

  useEffect(() => {
    async function loadData() {
      try {
        await fetch('/api/sample')
        const res = await fetch('/api/results/sample/dongs')
        const data = await res.json()
        setDongs(data)
      } catch (err) {
        console.error('데이터 로드 실패:', err)
      } finally {
        setLoading(false)
      }
    }
    loadData()
  }, [])

  const gus = useMemo(() => [...new Set(dongs.map(d => d.시군구))].sort(), [dongs])
  const clusters = useMemo(() => [...new Set(dongs.map(d => d.대표특징))].sort(), [dongs])

  const filteredDongs = useMemo(() => {
    let result = dongs

    if (filter.gu) {
      result = result.filter(d => d.시군구 === filter.gu)
    }
    if (filter.cluster) {
      result = result.filter(d => d.대표특징 === filter.cluster)
    }
    if (filter.search) {
      result = result.filter(d => 
        d.행정동.includes(filter.search) || d.시군구.includes(filter.search)
      )
    }

    if (sortConfig) {
      result = [...result].sort((a, b) => {
        const aVal = a[sortConfig.key]
        const bVal = b[sortConfig.key]
        if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1
        if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1
        return 0
      })
    }

    return result
  }, [dongs, filter, sortConfig])

  const handleSort = (key: keyof Dong) => {
    setSortConfig(prev => {
      if (prev?.key === key) {
        return { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' }
      }
      return { key, direction: 'desc' }
    })
  }

  const getStrengthStyle = (value: number, type: 'main' | 'sub') => {
    if (type === 'main') {
      const normalized = Math.min(Math.max((value + 0.1) / 0.6, 0), 1)
      return { backgroundColor: `rgba(34, 197, 94, ${normalized})` }
    } else {
      const normalized = Math.min(Math.max((value - 0.2) / 0.8, 0), 1)
      return { backgroundColor: `rgba(249, 115, 22, ${normalized})` }
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-gray-900">행정동 표</h1>
        <a 
          href="/api/export/sample"
          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
        >
          엑셀 내보내기
        </a>
      </div>

      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex flex-wrap gap-4">
          <input
            type="text"
            placeholder="행정동 검색..."
            value={filter.search}
            onChange={e => setFilter(f => ({ ...f, search: e.target.value }))}
            className="px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
          />
          <select
            value={filter.gu}
            onChange={e => setFilter(f => ({ ...f, gu: e.target.value }))}
            className="px-3 py-2 border rounded-lg"
          >
            <option value="">전체 구</option>
            {gus.map(gu => (
              <option key={gu} value={gu}>{gu}</option>
            ))}
          </select>
          <select
            value={filter.cluster}
            onChange={e => setFilter(f => ({ ...f, cluster: e.target.value }))}
            className="px-3 py-2 border rounded-lg"
          >
            <option value="">전체 군집</option>
            {clusters.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <span className="text-sm text-gray-500 self-center">
            {filteredDongs.length}개 동
          </span>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('시군구')}>시군구</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('행정동')}>행정동</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">대표특징</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('대표특징 강도')}>강도</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">보조특징</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('보조특징 강도')}>강도</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('업소수')}>업소수</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('가족지수')}>가족</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('생활지수')}>생활</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('1인지수')}>1인</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('오피스지수')}>오피스</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSort('건강지수')}>건강</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredDongs.slice(0, 100).map((dong) => (
              <tr key={dong.행정동코드} className="hover:bg-gray-50">
                <td className="px-4 py-2 text-sm text-gray-900">{dong.시군구}</td>
                <td className="px-4 py-2 text-sm">
                  <Link href={`/dong/${dong.행정동코드}`} className="text-blue-600 hover:underline">
                    {dong.행정동}
                  </Link>
                </td>
                <td className="px-4 py-2">
                  <span 
                    className="px-2 py-1 text-xs rounded-full text-white"
                    style={{ backgroundColor: CLUSTER_COLORS[dong.대표특징] || '#607D8B' }}
                  >
                    {dong.대표특징}
                  </span>
                </td>
                <td className="px-4 py-2 text-sm" style={getStrengthStyle(dong['대표특징 강도'], 'main')}>
                  <span title={dong['대표특징 강도 해석']}>{dong['대표특징 강도']?.toFixed(2)}</span>
                </td>
                <td className="px-4 py-2">
                  <span 
                    className="px-2 py-1 text-xs rounded-full"
                    style={{ 
                      backgroundColor: `${CLUSTER_COLORS[dong.보조특징] || '#607D8B'}20`,
                      color: CLUSTER_COLORS[dong.보조특징] || '#607D8B'
                    }}
                  >
                    {dong.보조특징}
                  </span>
                </td>
                <td className="px-4 py-2 text-sm" style={getStrengthStyle(dong['보조특징 강도'], 'sub')}>
                  <span title={dong['보조특징 강도 해석']}>{dong['보조특징 강도']?.toFixed(2)}</span>
                </td>
                <td className="px-4 py-2 text-sm text-right text-gray-900">{dong.업소수?.toLocaleString()}</td>
                <td className="px-4 py-2 text-sm text-right text-gray-600">{dong.가족지수?.toFixed(2)}</td>
                <td className="px-4 py-2 text-sm text-right text-gray-600">{dong.생활지수?.toFixed(2)}</td>
                <td className="px-4 py-2 text-sm text-right text-gray-600">{dong['1인지수']?.toFixed(2)}</td>
                <td className="px-4 py-2 text-sm text-right text-gray-600">{dong.오피스지수?.toFixed(2)}</td>
                <td className="px-4 py-2 text-sm text-right text-gray-600">{dong.건강지수?.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {filteredDongs.length > 100 && (
          <div className="p-4 text-center text-gray-500 text-sm">
            {filteredDongs.length}개 중 100개 표시
          </div>
        )}
      </div>
    </div>
  )
}
