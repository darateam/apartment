'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const tabs = [
  { href: '/map', label: '상권분석' },
  { href: '/clusters', label: '군집 소개' },
]

export default function Header() {
  const pathname = usePathname()
  
  return (
    <header className="bg-white shadow-sm">
      <div className="flex items-center justify-between px-6 py-3">
        <div className="flex flex-col">
          <h1 className="text-xl font-bold text-gray-800">서울 행정동 상권 분석</h1>
          <span className="text-[10px] text-gray-400">데이터: 소상공인시장진흥공단 상가정보 (2024)</span>
        </div>
        <nav className="flex">
          {tabs.map(tab => (
            <Link
              key={tab.href}
              href={tab.href}
              className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${
                pathname === tab.href
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  )
}
