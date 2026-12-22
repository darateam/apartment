'use client'

import { useEffect, useState, useMemo, useRef } from 'react'
import { Dong, Cluster, CLUSTER_COLORS } from '@/types'

interface ChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
}

function RadarChart({ dong }: { dong: Dong }) {
  const size = 140
  const center = size / 2
  const radius = 50
  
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
    const r = radius + 18
    return { x: center + r * Math.cos(angle), y: center + r * Math.sin(angle) }
  }
  
  const dataPoints = values.map((v, i) => getPoint(i, v))
  const pathD = dataPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z'
  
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
      <path d={pathD} fill="rgba(59, 130, 246, 0.3)" stroke="#3b82f6" strokeWidth="2" />
      {dataPoints.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="3" fill="#3b82f6" />)}
      {labels.map((label, i) => {
        const labelPoint = getLabelPoint(i)
        return (
          <text key={i} x={labelPoint.x} y={labelPoint.y} textAnchor="middle" dominantBaseline="middle" style={{ fontSize: '10px' }} className="fill-gray-600">
            {label}
          </text>
        )
      })}
    </svg>
  )
}

export default function DongsPage() {
  const [dongs, setDongs] = useState<Dong[]>([])
  const [clusters, setClusters] = useState<Cluster[]>([])
  const [loading, setLoading] = useState(true)
  const [displayCount, setDisplayCount] = useState(100)
  const [filter, setFilter] = useState({ gu: '', cluster: '', search: '' })
  const [sortConfig, setSortConfig] = useState<{ key: keyof Dong; direction: 'asc' | 'desc' } | null>(null)
  
  const [selectedDong, setSelectedDong] = useState<Dong | null>(null)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [inputMessage, setInputMessage] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const chatEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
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

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatMessages])

  const gus = useMemo(() => [...new Set(dongs.map(d => d.시군구))].sort(), [dongs])
  const clusterList = useMemo(() => [...new Set(dongs.map(d => d.대표특징))].sort(), [dongs])

  const filteredDongs = useMemo(() => {
    let result = dongs
    if (filter.gu) result = result.filter(d => d.시군구 === filter.gu)
    if (filter.cluster) result = result.filter(d => d.대표특징 === filter.cluster)
    if (filter.search) result = result.filter(d => d.행정동.includes(filter.search) || d.시군구.includes(filter.search))
    if (sortConfig) {
      result = [...result].sort((a, b) => {
        const aVal = a[sortConfig.key] ?? 0
        const bVal = b[sortConfig.key] ?? 0
        if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1
        if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1
        return 0
      })
    }
    return result
  }, [dongs, filter, sortConfig])

  const handleSort = (key: keyof Dong) => {
    setSortConfig(prev => prev?.key === key ? { key, direction: prev.direction === 'asc' ? 'desc' : 'asc' } : { key, direction: 'desc' })
  }

  const handleDongClick = async (dong: Dong) => {
    setSelectedDong(dong)
    setChatMessages([{ role: 'system', content: `📍 ${dong.시군구} ${dong.행정동} 분석을 시작합니다...` }])
    setIsTyping(true)

    try {
      const mainCluster = clusters.find(c => c.name === dong.대표특징)
      const subCluster = clusters.find(c => c.name === dong.보조특징)
      
      const res = await fetch('/api/explain-dong', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dong, mainCluster, subCluster })
      })
      
      if (!res.ok) throw new Error('AI 분석 실패')
      
      const data = await res.json()
      setChatMessages(prev => [...prev, { role: 'assistant', content: data.explanation }])
    } catch (err) {
      setChatMessages(prev => [...prev, { role: 'assistant', content: `오류: ${err instanceof Error ? err.message : '알 수 없는 오류'}` }])
    } finally {
      setIsTyping(false)
    }
  }

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || isTyping || !selectedDong) return
    
    setChatMessages(prev => [...prev, { role: 'user', content: inputMessage }])
    setInputMessage('')
    setIsTyping(true)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: inputMessage, dong: selectedDong, history: chatMessages.slice(-10) })
      })
      if (!res.ok) throw new Error('응답 실패')
      const data = await res.json()
      setChatMessages(prev => [...prev, { role: 'assistant', content: data.response }])
    } catch (err) {
      setChatMessages(prev => [...prev, { role: 'assistant', content: '오류가 발생했습니다.' }])
    } finally {
      setIsTyping(false)
    }
  }

  const getStrengthStyle = (value: number, type: 'main' | 'sub') => {
    const normalized = type === 'main' 
      ? Math.min(Math.max((value + 0.1) / 0.6, 0), 1)
      : Math.min(Math.max((value - 0.2) / 0.8, 0), 1)
    return { backgroundColor: type === 'main' ? `rgba(34, 197, 94, ${normalized})` : `rgba(249, 115, 22, ${normalized})` }
  }

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div></div>
  }

  return (
    <div className="flex gap-4 h-[calc(100vh-80px)]">
      {/* 왼쪽: 테이블 */}
      <div className="flex-1 flex flex-col space-y-4 overflow-hidden">
        <div className="flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-900">행정동 표</h1>
          <a href="/api/export/sample" download className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700">
            CSV 다운로드
          </a>
        </div>

        <div className="bg-white rounded-lg shadow p-3">
          <div className="flex flex-wrap gap-3">
            <input
              type="text"
              placeholder="행정동 검색..."
              value={filter.search}
              onChange={e => setFilter(f => ({ ...f, search: e.target.value }))}
              className="px-3 py-2 border rounded-lg text-sm"
            />
            <select value={filter.gu} onChange={e => setFilter(f => ({ ...f, gu: e.target.value }))} className="px-3 py-2 border rounded-lg text-sm">
              <option value="">전체 구</option>
              {gus.map(gu => <option key={gu} value={gu}>{gu}</option>)}
            </select>
            <select value={filter.cluster} onChange={e => setFilter(f => ({ ...f, cluster: e.target.value }))} className="px-3 py-2 border rounded-lg text-sm">
              <option value="">전체 군집</option>
              {clusterList.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <span className="text-sm text-gray-500 self-center">{filteredDongs.length}개 동</span>
          </div>
        </div>

        <div className="flex-1 bg-white rounded-lg shadow overflow-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50 sticky top-0">
              <tr>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 cursor-pointer hover:bg-gray-100" onClick={() => handleSort('시군구')}>시군구</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 cursor-pointer hover:bg-gray-100" onClick={() => handleSort('행정동')}>행정동</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">대표특징</th>
                <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 cursor-pointer hover:bg-gray-100" onClick={() => handleSort('대표특징 강도')}>강도</th>
                <th className="px-3 py-2 text-right text-xs font-medium text-gray-500 cursor-pointer hover:bg-gray-100" onClick={() => handleSort('업소수')}>업소수</th>
                <th className="px-3 py-2 text-center text-xs font-medium text-gray-500">AI분석</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredDongs.slice(0, displayCount).map((dong) => (
                <tr key={dong.행정동코드} className={`hover:bg-gray-50 ${selectedDong?.행정동코드 === dong.행정동코드 ? 'bg-blue-50' : ''}`}>
                  <td className="px-3 py-2 text-sm">{dong.시군구}</td>
                  <td className="px-3 py-2 text-sm font-medium">{dong.행정동}</td>
                  <td className="px-3 py-2">
                    <span className="px-2 py-0.5 text-xs rounded-full text-white" style={{ backgroundColor: CLUSTER_COLORS[dong.대표특징] || '#607D8B' }}>
                      {dong.대표특징}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-sm" style={getStrengthStyle(dong['대표특징 강도'], 'main')}>
                    {dong['대표특징 강도']?.toFixed(2)}
                  </td>
                  <td className="px-3 py-2 text-sm text-right">{dong.업소수?.toLocaleString()}</td>
                  <td className="px-3 py-2 text-center">
                    <button
                      onClick={() => handleDongClick(dong)}
                      className="px-2 py-1 text-xs bg-blue-500 text-white rounded hover:bg-blue-600"
                    >
                      분석
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredDongs.length > displayCount && (
          <button
            onClick={() => setDisplayCount(prev => prev + 100)}
            className="w-full py-3 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
          >
            더보기 ({displayCount}/{filteredDongs.length})
          </button>
        )}
      </div>

      {/* 오른쪽: AI 대화창 */}
      <div className="w-[380px] flex flex-col bg-white rounded-lg shadow">
        <div className="p-3 border-b bg-gradient-to-r from-blue-600 to-blue-700 rounded-t-lg">
          <h2 className="text-lg font-bold text-white">AI 상권 분석</h2>
          <p className="text-blue-100 text-sm">
            {selectedDong ? `${selectedDong.시군구} ${selectedDong.행정동}` : '행정동을 선택하세요'}
          </p>
        </div>

        {selectedDong && (
          <div className="p-3 border-b bg-gray-50">
            <div className="flex items-center gap-2 mb-2">
              <span className="font-bold">{selectedDong.행정동}</span>
              <span className="px-2 py-0.5 text-xs rounded-full text-white" style={{ backgroundColor: CLUSTER_COLORS[selectedDong.대표특징] }}>
                {selectedDong.대표특징}
              </span>
            </div>
            <RadarChart dong={selectedDong} />
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {chatMessages.length === 0 && (
            <div className="text-center text-gray-400 mt-8">
              <div className="text-3xl mb-2">📊</div>
              <p className="text-sm">테이블에서 [분석] 버튼을 클릭하세요</p>
            </div>
          )}
          {chatMessages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[95%] rounded-lg p-2 text-sm ${
                msg.role === 'user' ? 'bg-blue-600 text-white' : msg.role === 'system' ? 'bg-yellow-50 text-yellow-800 border border-yellow-200' : 'bg-gray-100'
              }`}>
                {msg.role === 'assistant' ? (
                  <div className="prose prose-sm max-w-none">
                    {msg.content.split('\n').map((line, j) => {
                      if (line.startsWith('## ')) return <h3 key={j} className="text-sm font-bold mt-2 mb-1">{line.replace('## ', '')}</h3>
                      if (line.startsWith('**') && line.endsWith('**')) return <p key={j} className="font-bold mt-2 text-sm">{line.replace(/\*\*/g, '')}</p>
                      if (line.match(/^\d\. /)) return <p key={j} className="font-semibold mt-1 text-blue-700 text-sm">{line}</p>
                      if (line.startsWith('   - ')) return <p key={j} className="ml-2 text-gray-600 text-sm">{line.replace('   - ', '• ')}</p>
                      if (line.trim()) return <p key={j} className="my-0.5 text-sm">{line}</p>
                      return null
                    })}
                  </div>
                ) : msg.content}
              </div>
            </div>
          ))}
          {isTyping && (
            <div className="flex justify-start">
              <div className="bg-gray-100 rounded-lg p-2 flex space-x-1">
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <div className="p-3 border-t">
          <div className="flex gap-2">
            <input
              type="text"
              value={inputMessage}
              onChange={e => setInputMessage(e.target.value)}
              onKeyPress={e => e.key === 'Enter' && handleSendMessage()}
              placeholder={selectedDong ? "추가 질문..." : "동을 선택하세요"}
              disabled={!selectedDong || isTyping}
              className="flex-1 px-3 py-2 border rounded-lg text-sm disabled:bg-gray-100"
            />
            <button
              onClick={handleSendMessage}
              disabled={!selectedDong || isTyping || !inputMessage.trim()}
              className="px-3 py-2 bg-blue-600 text-white rounded-lg text-sm disabled:bg-gray-300"
            >
              전송
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
