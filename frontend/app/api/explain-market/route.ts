import { NextRequest, NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import https from 'https'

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
  pblicToiletYn: string
  prkplceYn: string
  estblYear: string
  phoneNumber: string
}

interface DongData {
  행정동코드: string
  시군구: string
  행정동: string
  업소수: number
  대표특징: string
  가족지수: number
  생활지수: number
  '1인지수': number
  오피스지수: number
  건강지수: number
  [key: string]: string | number
}

interface DongDetails {
  시군구: string
  행정동: string
  total_stores: number
  top_subcategories: Array<{ name: string; count: number; share_pct: number }>
  major_categories: Record<string, number>
}

let dongsData: DongData[] | null = null
let dongDetailsData: Record<string, DongDetails> | null = null

async function loadData() {
  const dataDir = path.join(process.cwd(), 'data')
  if (!dongsData) dongsData = JSON.parse(await fs.readFile(path.join(dataDir, 'dongs.json'), 'utf-8'))
  if (!dongDetailsData) dongDetailsData = JSON.parse(await fs.readFile(path.join(dataDir, 'dong_details.json'), 'utf-8'))
  return { dongs: dongsData!, details: dongDetailsData! }
}

function findDongByAddress(dongs: DongData[], address: string): DongData | null {
  if (!address) return null
  const parts = address.split(' ')
  
  // 시군구 찾기 (예: 양천구)
  let sigungu = ''
  for (const part of parts) {
    if (part.endsWith('구') || part.endsWith('군') || part.endsWith('시')) {
      if (!part.includes('특별') && !part.includes('광역')) {
        sigungu = part
        break
      }
    }
  }
  
  // 행정동 찾기
  let dongName = ''
  for (const part of parts) {
    if (part.endsWith('동') || part.endsWith('읍') || part.endsWith('면')) {
      dongName = part
      break
    }
  }
  
  if (!sigungu || !dongName) return null
  
  // 정확히 매칭되는 동 찾기
  let found = dongs.find(d => d.시군구 === sigungu && d.행정동 === dongName)
  
  // 부분 매칭 시도 (예: "신월동" -> "신월1동", "신월2동" 등)
  if (!found) {
    const baseDong = dongName.replace(/[0-9]/g, '')
    found = dongs.find(d => d.시군구 === sigungu && d.행정동.startsWith(baseDong))
  }
  
  return found || null
}

function callClaude(apiKey: string, body: object): Promise<{ content: Array<{ type: string; text?: string }>; stop_reason: string }> {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body)
    const req = https.request({
      hostname: 'api.anthropic.com',
      path: '/v1/messages',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Length': Buffer.byteLength(data, 'utf8')
      }
    }, res => {
      let responseData = ''
      res.on('data', chunk => responseData += chunk)
      res.on('end', () => {
        try {
          const json = JSON.parse(responseData)
          if (json.error) reject(new Error(json.error.message || 'API error'))
          else resolve(json)
        } catch (e) { reject(e) }
      })
    })
    req.on('error', reject)
    req.write(data, 'utf8')
    req.end()
  })
}

const cache: Record<string, string> = {}

export async function POST(request: NextRequest) {
  const apiKey = process.env.CLAUDE_API_KEY || process.env.ANTHROPIC_API_KEY
  if (!apiKey) return NextResponse.json({ error: 'API 키가 설정되지 않았습니다' }, { status: 500 })

  try {
    const body = await request.json()
    const market: Market = body.market
    if (!market?.mrktNm) return NextResponse.json({ error: '시장 정보가 없습니다' }, { status: 400 })

    const cacheKey = market.mrktNm
    if (cache[cacheKey]) {
      return NextResponse.json({ explanation: cache[cacheKey], cached: true })
    }

    // 상권 데이터 로드
    const { dongs, details } = await loadData()
    const dong = findDongByAddress(dongs, market.rdnmadr)
    const dongDetail = dong ? details[dong.행정동코드] : null

    const MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-5-6'

    const system = `You analyze traditional markets in Korea for HY (Korean Yakult) FM sales strategy.
HY sells fermented milk and health drinks via subscription. FM (Fresh Manager) delivers door-to-door.

Traditional markets are excellent locations for FM because:
- High foot traffic of local residents
- Regular customers who visit frequently
- Opportunity to build personal relationships
- Older demographics who prefer health products

Index interpretation (상권 지수): 1 = Seoul average. Above 1.5 = very high. Below 0.5 = very low.
- Family index (가족지수): families with children (academies, pediatrics)
- Living index (생활지수): long-term residential (supermarkets, laundry, hair salons)
- Single index (1인지수): young singles (goshiwon, laundromats, convenience stores)
- Office index (오피스지수): business districts (consulting, advertising)
- Health index (건강지수): health-conscious (pilates, gyms, pharmacies)

IMPORTANT: 
- Do NOT use any emojis or special Unicode characters in the output. Use only standard Korean text and punctuation.
- Write concise, actionable insights.
- Combine market data AND surrounding commercial area data for comprehensive analysis.

Write analysis in Korean with EXACTLY this format:

**한 줄 정의**: (1-2 sentence summary combining market characteristics and surrounding area)

**특징과 전략**

1. **(Feature title - plain text only)**
   - 설명: (2-3 sentences explaining this characteristic, referencing both market and area data)
   - 전략 Tip: (Specific advice for HY FM)
   - 상권데이터: (Cite specific numbers from market AND area data)

2. **(Next feature)**
   - 설명: (explanation)
   - 전략 Tip: (strategy)
   - 상권데이터: (data)

(Write 4-5 features total combining market info and surrounding commercial area analysis)`

    let marketInfo = `
=== 시장 정보 ===
시장명: ${market.mrktNm}
시장유형: ${market.mrktType}
주소: ${market.rdnmadr}
개설주기: ${market.mrktEstblCycle || '정보없음'}
점포수: ${market.storNumber || '정보없음'}개
취급품목: ${market.trtmntPrdlst || '정보없음'}
개설연도: ${market.estblYear || '정보없음'}년
주차장: ${market.prkplceYn === 'Y' ? '있음' : '없음'}
화장실: ${market.pblicToiletYn === 'Y' ? '있음' : '없음'}
`

    if (dong) {
      marketInfo += `
=== 주변 상권 데이터 (${dong.시군구} ${dong.행정동}) ===
상권특징: ${dong.대표특징}
총 업소수: ${dong.업소수}개
가족지수: ${dong.가족지수?.toFixed(2) || '-'} (1=서울평균)
생활지수: ${dong.생활지수?.toFixed(2) || '-'}
1인가구지수: ${dong['1인지수']?.toFixed(2) || '-'}
오피스지수: ${dong.오피스지수?.toFixed(2) || '-'}
건강지수: ${dong.건강지수?.toFixed(2) || '-'}
`
    }

    if (dongDetail) {
      const topCategories = dongDetail.top_subcategories?.slice(0, 5) || []
      if (topCategories.length > 0) {
        marketInfo += `
주요 업종: ${topCategories.map(c => `${c.name}(${c.share_pct}%)`).join(', ')}
`
      }
    }

    const user = `다음 전통시장과 주변 상권을 분석해주세요:\n${marketInfo}`

    const response = await callClaude(apiKey, {
      model: MODEL,
      max_tokens: 2048,
      system,
      messages: [{ role: 'user', content: user }]
    })

    let resultText = ''
    for (const block of response.content) {
      if (block.type === 'text' && block.text) {
        resultText = block.text
      }
    }

    cache[cacheKey] = resultText
    return NextResponse.json({ explanation: resultText, cached: false })
  } catch (e) {
    console.error('Error:', e)
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Error' }, { status: 500 })
  }
}
