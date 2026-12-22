import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: '행정동 상권 군집 분석',
  description: '소상공인시장진흥공단 상가정보 기반 행정동별 상권 성격 분석',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-gray-50">
        <nav className="bg-white shadow-sm border-b">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between h-16">
              <div className="flex items-center">
                <a href="/" className="text-xl font-bold text-gray-900">
                  상권 군집 분석
                </a>
              </div>
              <div className="flex items-center space-x-4">
                <a href="/" className="text-gray-600 hover:text-gray-900 px-3 py-2">군집 개요</a>
                <a href="/dongs" className="text-gray-600 hover:text-gray-900 px-3 py-2">행정동 표</a>
                <a href="/map" className="text-gray-600 hover:text-gray-900 px-3 py-2">지도</a>
                <a href="/comparison" className="text-gray-600 hover:text-gray-900 px-3 py-2">군집 수 비교</a>
                <a href="/upload" className="text-gray-600 hover:text-gray-900 px-3 py-2">데이터 업로드</a>
              </div>
            </div>
          </div>
        </nav>
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </main>
      </body>
    </html>
  )
}
