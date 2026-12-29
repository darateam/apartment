import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: '행정동 상권 분석',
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
              <div className="flex flex-col justify-center">
                <a href="/" className="text-xl font-bold text-gray-900">
                  상권 분석
                </a>
                <span className="text-[10px] text-gray-400">데이터: 소상공인시장진흥공단 상가정보 (2024)</span>
              </div>
              <div className="flex items-center space-x-4">
                <a href="/map" className="text-gray-600 hover:text-gray-900 px-3 py-2">상권분석</a>
                <a href="/markets" className="text-gray-600 hover:text-gray-900 px-3 py-2">시장분석</a>
                <a href="/apartments" className="text-gray-600 hover:text-gray-900 px-3 py-2">아파트현황</a>
                <a href="/clusters" className="text-gray-600 hover:text-gray-900 px-3 py-2">군집 소개</a>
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
