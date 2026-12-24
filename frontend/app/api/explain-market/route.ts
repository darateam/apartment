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
  group_breakdown?: Record<string, Record<string, number>>
  buildings_by_id?: Array<{ building: string | null; address: string | null; stores: number; share_pct: number }>
}

function getMarketSizeLabel(storNumber: string): string {
  const num = parseInt(storNumber) || 0
  if (num < 50) return '소형 (50개 미만)'
  if (num < 100) return '중형 (50-100개)'
  if (num < 200) return '대형 (100-200개)'
  return '초대형 (200개 이상)'
}

function interpretIndex(value: number): string {
  if (value >= 1.5) return '매우 높음'
  if (value >= 1.2) return '높음'
  if (value >= 0.8) return '보통'
  if (value >= 0.5) return '낮음'
  return '매우 낮음'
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
const CACHE_VERSION = 'v3'

export async function POST(request: NextRequest) {
  const apiKey = process.env.CLAUDE_API_KEY || process.env.ANTHROPIC_API_KEY
  if (!apiKey) return NextResponse.json({ error: 'API 키가 설정되지 않았습니다' }, { status: 500 })

  try {
    const body = await request.json()
    const market: Market = body.market
    if (!market?.mrktNm) return NextResponse.json({ error: '시장 정보가 없습니다' }, { status: 400 })

    const cacheKey = `${CACHE_VERSION}_${market.mrktNm}`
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

CRITICAL ANALYSIS GUIDELINES:
1. Each market is UNIQUE - analyze the SPECIFIC data provided, don't give generic advice
2. Focus on the DISTINCTIVE characteristics shown in the numbers
3. Compare market size vs surrounding area stores to understand market's role
4. Use the INDEX VALUES to determine what type of customers live nearby
5. The surrounding area's business mix tells you about customer demographics
6. MUST reference specific nearby businesses, buildings, and business categories

ANALYSIS APPROACH:
- Look at the TOP BUSINESSES in the area - what do they tell you about customers?
  - Many cafes/restaurants = daytime foot traffic, lunch crowd
  - Many academies = parents picking up kids, after-school hours
  - Many offices/consulting = white collar workers, busy schedules
  - Many supermarkets/laundry = residential, daily shoppers
  - Many convenience stores = young singles, quick purchases
- Look at the MAJOR BUILDINGS - where do people gather?
  - Apartment complexes = families, subscription potential
  - Office buildings = lunch hour sales
  - Schools/academies = parent traffic at specific times
- Look at the GROUP BREAKDOWN - which customer type dominates?
  - High family group count = target mothers with kids
  - High office group count = target office workers
  - High health group count = emphasize health benefits

INDEX INTERPRETATION (1.0 = Seoul average):
- 가족지수 1.5+ = Many families with children → target parents, offer family packs
- 가족지수 0.5- = Few families → focus on other segments
- 생활지수 1.5+ = Long-term residents who shop locally → build relationships, regular visits
- 1인지수 1.5+ = Many singles/young people → smaller portions, convenience focus
- 오피스지수 1.5+ = Office workers nearby → lunch hours, quick purchases
- 건강지수 1.5+ = Health-conscious area → emphasize health benefits

MARKET SIZE CONTEXT:
- 소형 (<50 stores): intimate, personal relationships possible
- 중형 (50-100): balanced, good mix of regular and new customers  
- 대형 (100-200): busy, need efficient approach
- 초대형 (200+): high volume, focus on high-traffic spots

IMPORTANT: 
- Do NOT use any emojis or special Unicode characters
- Be SPECIFIC - cite actual numbers AND specific business names from the data
- Each insight must reference DIFFERENT data points (index vs businesses vs buildings)
- Write in DETAIL - 3-4 sentences per explanation

Write in Korean with EXACTLY this format:

**한 줄 정의**: (Unique 2 sentence summary - mention specific area characteristics and key numbers)

**특징과 전략**

1. **(Specific feature based on the index values)**
   - 설명: (3-4 sentences analyzing the index values and what they mean for this area)
   - 전략 Tip: (CONCRETE advice - specific times, specific products, specific approach)
   - 상권데이터: (Quote 2-3 specific numbers from indexes)

2. **(Feature based on nearby businesses)**
   - 설명: (3-4 sentences about what the business mix tells you - reference specific business types and counts)
   - 전략 Tip: (Advice based on the customer flow these businesses create)
   - 상권데이터: (Quote specific business counts - e.g., "카페 80개, 편의점 15개")

3. **(Feature based on major buildings/facilities)**
   - 설명: (3-4 sentences about key buildings and the customers they bring)
   - 전략 Tip: (How to leverage proximity to these buildings)
   - 상권데이터: (Quote building names and store counts)

4. **(Feature based on customer group breakdown)**
   - 설명: (3-4 sentences about which customer group is strongest and why)
   - 전략 Tip: (Specific approach for the dominant customer group)
   - 상권데이터: (Quote group-specific business counts)

5. **(Feature combining market characteristics with area data)**
   - 설명: (3-4 sentences synthesizing market size/type with surrounding area)
   - 전략 Tip: (Final strategic recommendation)
   - 상권데이터: (Combined data points)

(Write exactly 5 features, each based on DIFFERENT data aspects)`

    const marketSize = getMarketSizeLabel(market.storNumber)
    const marketStores = parseInt(market.storNumber) || 0
    
    let marketInfo = `
=== 시장 기본 정보 ===
시장명: ${market.mrktNm}
시장규모: ${marketSize} - 점포 ${market.storNumber || '정보없음'}개
시장유형: ${market.mrktType}
주소: ${market.rdnmadr}
개설주기: ${market.mrktEstblCycle || '정보없음'}
취급품목: ${market.trtmntPrdlst || '정보없음'}
개설연도: ${market.estblYear || '정보없음'}년
편의시설: 주차장 ${market.prkplceYn === 'Y' ? 'O' : 'X'}, 화장실 ${market.pblicToiletYn === 'Y' ? 'O' : 'X'}
`

    if (dong) {
      const dongStores = dong.업소수 || 0
      const marketShareOfDong = dongStores > 0 ? ((marketStores / dongStores) * 100).toFixed(1) : '0'
      
      marketInfo += `
=== 주변 상권 분석 (${dong.시군구} ${dong.행정동}) ===
상권 유형: ${dong.대표특징}
동 전체 업소수: ${dong.업소수}개
시장이 동 전체의 ${marketShareOfDong}% 차지

[주민 특성 지수] (1.0 = 서울 평균)
- 가족지수: ${dong.가족지수?.toFixed(2) || '-'} (${interpretIndex(dong.가족지수)}) → ${dong.가족지수 >= 1.2 ? '아이 있는 가정 많음, 부모 타겟' : dong.가족지수 <= 0.8 ? '가족 고객 적음' : '가족 고객 보통'}
- 생활지수: ${dong.생활지수?.toFixed(2) || '-'} (${interpretIndex(dong.생활지수)}) → ${dong.생활지수 >= 1.2 ? '오래 거주한 주민 많음, 관계 형성 중요' : dong.생활지수 <= 0.8 ? '유동 인구 위주' : '거주민과 유동인구 혼합'}
- 1인가구지수: ${dong['1인지수']?.toFixed(2) || '-'} (${interpretIndex(dong['1인지수'])}) → ${dong['1인지수'] >= 1.2 ? '1인가구/청년 많음, 소포장 추천' : dong['1인지수'] <= 0.8 ? '1인가구 적음' : '1인가구 보통'}
- 오피스지수: ${dong.오피스지수?.toFixed(2) || '-'} (${interpretIndex(dong.오피스지수)}) → ${dong.오피스지수 >= 1.2 ? '직장인 많음, 점심시간 공략' : dong.오피스지수 <= 0.8 ? '주거지역 위주' : '주거+업무 혼합'}
- 건강지수: ${dong.건강지수?.toFixed(2) || '-'} (${interpretIndex(dong.건강지수)}) → ${dong.건강지수 >= 1.2 ? '건강 관심 높음, 기능성 제품 강조' : dong.건강지수 <= 0.8 ? '건강 관심 낮음' : '건강 관심 보통'}
`
    }

    if (dongDetail) {
      // 대분류 업종
      if (dongDetail.major_categories) {
        const majorCats = Object.entries(dongDetail.major_categories)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
        marketInfo += `
[주변 상권 대분류 업종]
${majorCats.map(([cat, count]) => `- ${cat}: ${count}개 (${((count / dongDetail.total_stores) * 100).toFixed(1)}%)`).join('\n')}
`
      }

      // 세부 업종 TOP 15
      const topCategories = dongDetail.top_subcategories?.slice(0, 15) || []
      if (topCategories.length > 0) {
        marketInfo += `
[주변 세부 업종 TOP 15]
${topCategories.map((c, i) => `${i+1}. ${c.name}: ${c.count}개 (${c.share_pct}%)`).join('\n')}
`
      }
      
      // 그룹별 세부 업종 (가족, 생활, 1인, 오피스, 건강)
      if (dongDetail.group_breakdown) {
        marketInfo += `
[고객 유형별 관련 업종 현황]`
        
        const groupNames: Record<string, string> = {
          '가족': '가족 고객 (학원, 소아과, 장난감 등)',
          '생활': '생활밀착 고객 (슈퍼, 미용실, 세탁소 등)',
          '1인': '1인가구 (편의점, 세탁, 고시원 등)',
          '오피스': '직장인 (사무실, 컨설팅, 광고 등)',
          '건강': '건강관심 고객 (헬스, 요가, 약국 등)'
        }
        
        for (const [group, businesses] of Object.entries(dongDetail.group_breakdown)) {
          const items = Object.entries(businesses)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
          if (items.length > 0) {
            const totalInGroup = Object.values(businesses).reduce((a, b) => a + b, 0)
            marketInfo += `
${groupNames[group] || group} - 총 ${totalInGroup}개:
  ${items.map(([name, cnt]) => `${name}(${cnt}개)`).join(', ')}`
          }
        }
        marketInfo += '\n'
      }

      // 주요 건물/집객시설
      const topBuildings = dongDetail.buildings_by_id?.filter(b => b.building)?.slice(0, 5) || []
      if (topBuildings.length > 0) {
        marketInfo += `
[주요 건물/집객시설]
${topBuildings.map(b => `- ${b.building} (${b.address || '주소미상'}): ${b.stores}개 업소 (${b.share_pct}%)`).join('\n')}
`
      }
    }

    const user = `다음 전통시장과 주변 상권을 분석해주세요:\n${marketInfo}`

    const response = await callClaude(apiKey, {
      model: MODEL,
      max_tokens: 4096,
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
