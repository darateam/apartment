'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function UploadPage() {
  const router = useRouter()
  const [file, setFile] = useState<File | null>(null)
  const [k, setK] = useState(5)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<any>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file) return

    setLoading(true)
    setError(null)

    try {
      const formData = new FormData()
      formData.append('file', file)
      
      const res = await fetch(`/api/analyze?k=${k}`, {
        method: 'POST',
        body: formData,
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.detail || '분석 실패')
      }

      const data = await res.json()
      setResult(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : '알 수 없는 오류')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">데이터 업로드</h1>
        <p className="mt-2 text-gray-600">
          소상공인시장진흥공단 상가(상권)정보 CSV 파일을 업로드하여 분석합니다.
        </p>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              CSV 파일
            </label>
            <input
              type="file"
              accept=".csv"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
            />
            <p className="mt-1 text-sm text-gray-500">
              공공데이터포털에서 받은 시도별 상가정보 CSV (UTF-8)
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              군집 수 (k)
            </label>
            <select
              value={k}
              onChange={(e) => setK(Number(e.target.value))}
              className="block w-full px-3 py-2 border rounded-lg"
            >
              {[3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 5 && '(권장)'}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={!file || loading}
            className="w-full py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 font-medium"
          >
            {loading ? '분석 중...' : '분석 시작'}
          </button>
        </form>

        {error && (
          <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-800">{error}</p>
          </div>
        )}

        {result && (
          <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
            <h3 className="font-medium text-green-800">분석 완료!</h3>
            <p className="text-green-700 mt-1">
              {result.summary.total_dongs}개 동 분석 완료 
              (군집 {result.summary.clustered_dongs}개, 소규모 {result.summary.small_dongs}개)
            </p>
            <p className="text-sm text-green-600 mt-2">
              Analysis ID: {result.analysis_id}
            </p>
          </div>
        )}
      </div>

      <div className="bg-gray-50 rounded-lg p-6">
        <h2 className="font-medium text-gray-900 mb-4">데이터 준비</h2>
        <ol className="list-decimal list-inside space-y-2 text-sm text-gray-600">
          <li>
            <a 
              href="https://www.data.go.kr/data/15083033/fileData.do" 
              target="_blank" 
              className="text-blue-600 hover:underline"
            >
              공공데이터포털
            </a>
            에서 "소상공인시장진흥공단_상가(상권)정보" 검색
          </li>
          <li>원하는 시도의 CSV 파일 다운로드</li>
          <li>UTF-8 인코딩 확인 (필요시 변환)</li>
          <li>이 페이지에서 업로드</li>
        </ol>
      </div>
    </div>
  )
}
