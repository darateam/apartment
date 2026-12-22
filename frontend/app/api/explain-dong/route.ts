import { NextRequest, NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'

const GROUPS: Record<string, string[]> = {
  "가족": ["입시·교과학원", "미술학원", "음악학원", "태권도/무술학원", "내과/소아과 의원", "유아용 의류 소매업", "장난감 소매업"],
  "생활": ["슈퍼마켓", "세탁소", "미용실", "반찬/식료품 소매업", "정육점", "채소/과일 소매업"],
  "1인": ["기숙사/고시원", "셀프 빨래방", "편의점", "독서실/스터디 카페"],
  "건강": ["요가/필라테스 학원", "헬스장", "건강보조식품 소매업", "약국", "체형/비만 관리"],
}

interface DongData {
  행정동코드: string
  시군구: string
  행정동: string
  업소수: number
  대표특징: string
  보조특징: string
  '대표특징 강도': number
  '보조특징 강도': number
  '대표특징 강도 해석': string
  '보조특징 강도 해석': string
  가족지수: number
  생활지수: number
  '1인지수': number
  오피스지수: number
  건강지수: number
  [key: string]: string | number
}

interface ClusterData {
  name: string
  dong_count: number
  store_sum: number
  median_index: Record<string, number>
  median_external: Record<string, number>
  median_stores_per_dong: number
  top_dongs: string[]
  [key: string]: unknown
}

interface StoreRecord {
  행정동코드: string
  행정동명: string
  시군구명: string
  상호명: string
  건물명: string
  건물관리번호: string
  도로명주소: string
  상권업종대분류명: string
  상권업종중분류명: string
  상권업종소분류명: string
  경도: string
  위도: string
}

let dongsData: DongData[] | null = null
let clustersData: ClusterData[] | null = null
let storesData: StoreRecord[] | null = null
let storesCenters: Record<string, { lon: number; lat: number }> | null = null

async function loadData() {
  if (!dongsData) {
    const dongsPath = path.join(process.cwd(), 'data', 'dongs.json')
    dongsData = JSON.parse(await fs.readFile(dongsPath, 'utf-8'))
  }
  if (!clustersData) {
    const clustersPath = path.join(process.cwd(), 'data', 'clusters.json')
    clustersData = JSON.parse(await fs.readFile(clustersPath, 'utf-8'))
  }
  if (!storesData) {
    const storesPath = path.join(process.cwd(), 'data', 'stores.json')
    try {
      storesData = JSON.parse(await fs.readFile(storesPath, 'utf-8'))
    } catch {
      storesData = []
    }
  }
  return { dongs: dongsData!, clusters: clustersData!, stores: storesData! }
}

function getDongByCode(dongs: DongData[], code: string): DongData | undefined {
  return dongs.find(d => d.행정동코드 === code)
}

function getClusterByName(clusters: ClusterData[], name: string): ClusterData | undefined {
  return clusters.find(c => c.name === name)
}

function getStoresByDong(stores: StoreRecord[], code: string): StoreRecord[] {
  return stores.filter(s => s.행정동코드 === code)
}

function getDongSummary(dongs: DongData[], clusters: ClusterData[], dongCode: string) {
  const dong = getDongByCode(dongs, dongCode)
  if (!dong) return { error: `행정동코드 ${dongCode} 없음` }
  
  const result: Record<string, unknown> = { dong }
  if (dong.대표특징) {
    const mainCluster = getClusterByName(clusters, dong.대표특징)
    if (mainCluster) result.main_cluster_profile = mainCluster
  }
  if (dong.보조특징) {
    const subCluster = getClusterByName(clusters, dong.보조특징)
    if (subCluster) result.sub_cluster_profile = subCluster
  }
  result.note = "지수 1 = 시도 평균. 대표특징 강도: 실루엣(-1~1), 보조특징 강도: 거리 비율(0~1)"
  return result
}

function getDongCategories(stores: StoreRecord[], dongCode: string, topN = 15) {
  const dongStores = getStoresByDong(stores, dongCode)
  if (dongStores.length === 0) return { error: `행정동코드 ${dongCode} 업소 없음` }
  
  const n = dongStores.length
  const subcatCounts: Record<string, number> = {}
  const majorcatCounts: Record<string, number> = {}
  
  for (const s of dongStores) {
    const subcat = s.상권업종소분류명?.trim() || '기타'
    const majorcat = s.상권업종대분류명?.trim() || '기타'
    subcatCounts[subcat] = (subcatCounts[subcat] || 0) + 1
    majorcatCounts[majorcat] = (majorcatCounts[majorcat] || 0) + 1
  }
  
  const topSubcats = Object.entries(subcatCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([name, count]) => ({ name, count, share_pct: Math.round(count / n * 1000) / 10 }))
  
  const groupBreakdown: Record<string, Record<string, number>> = {}
  for (const [groupName, keywords] of Object.entries(GROUPS)) {
    const counts: Record<string, number> = {}
    for (const s of dongStores) {
      if (keywords.includes(s.상권업종소분류명?.trim())) {
        const name = s.상권업종소분류명.trim()
        counts[name] = (counts[name] || 0) + 1
      }
    }
    groupBreakdown[groupName] = counts
  }
  
  const officeStores = dongStores.filter(s => 
    s.상권업종대분류명 === '과학·기술' && s.상권업종소분류명 !== '동물병원'
  )
  const officeCounts: Record<string, number> = {}
  for (const s of officeStores) {
    const name = s.상권업종소분류명?.trim() || '기타'
    officeCounts[name] = (officeCounts[name] || 0) + 1
  }
  groupBreakdown['오피스'] = Object.fromEntries(
    Object.entries(officeCounts).sort((a, b) => b[1] - a[1]).slice(0, 10)
  )
  
  return {
    total_stores: n,
    top_subcategories: topSubcats,
    major_categories: majorcatCounts,
    group_breakdown: groupBreakdown
  }
}

function getDongBuildings(stores: StoreRecord[], dongCode: string, topN = 8) {
  const dongStores = getStoresByDong(stores, dongCode)
  if (dongStores.length === 0) return { error: `행정동코드 ${dongCode} 업소 없음` }
  
  const n = dongStores.length
  const byBuildingId: Record<string, StoreRecord[]> = {}
  const byBuildingName: Record<string, number> = {}
  
  for (const s of dongStores) {
    const key = s.건물명?.trim() || s.건물관리번호 || 'unknown'
    if (!byBuildingId[key]) byBuildingId[key] = []
    byBuildingId[key].push(s)
    
    if (s.건물명?.trim()) {
      byBuildingName[s.건물명.trim()] = (byBuildingName[s.건물명.trim()] || 0) + 1
    }
  }
  
  const sortedBuildings = Object.entries(byBuildingId)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, topN)
  
  const byIdResult = sortedBuildings.map(([, stores]) => {
    const names = stores.map(s => s.건물명?.trim()).filter(Boolean)
    const buildingName = names.length > 0 ? [...new Set(names)].sort((a, b) => 
      names.filter(n => n === b).length - names.filter(n => n === a).length
    )[0] : null
    
    const addresses = stores.map(s => s.도로명주소?.trim()).filter(Boolean)
    const address = addresses[0] || null
    
    const catCounts: Record<string, number> = {}
    for (const s of stores) {
      const cat = s.상권업종소분류명?.trim() || '기타'
      catCounts[cat] = (catCounts[cat] || 0) + 1
    }
    const topCats = Object.fromEntries(
      Object.entries(catCounts).sort((a, b) => b[1] - a[1]).slice(0, 5)
    )
    
    return {
      building: buildingName,
      address,
      stores: stores.length,
      share_pct: Math.round(stores.length / n * 1000) / 10,
      top_categories: topCats
    }
  })
  
  const byNameResult = Object.entries(byBuildingName)
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([building, count]) => ({
      building,
      stores: count,
      share_pct: Math.round(count / n * 1000) / 10
    }))
  
  return {
    total_stores: n,
    by_building_id: byIdResult,
    by_building_name: byNameResult,
    note: "건물명은 약 50%가 비어 있음. by_building_name은 이름이 있는 업소만 센 값"
  }
}

function computeCenters(stores: StoreRecord[]): Record<string, { lon: number; lat: number }> {
  const groups: Record<string, { lons: number[]; lats: number[] }> = {}
  for (const s of stores) {
    const code = s.행정동코드
    if (!code) continue
    if (!groups[code]) groups[code] = { lons: [], lats: [] }
    const lon = parseFloat(s.경도)
    const lat = parseFloat(s.위도)
    if (!isNaN(lon) && !isNaN(lat)) {
      groups[code].lons.push(lon)
      groups[code].lats.push(lat)
    }
  }
  const centers: Record<string, { lon: number; lat: number }> = {}
  for (const [code, { lons, lats }] of Object.entries(groups)) {
    if (lons.length > 0) {
      centers[code] = {
        lon: lons.reduce((a, b) => a + b, 0) / lons.length,
        lat: lats.reduce((a, b) => a + b, 0) / lats.length
      }
    }
  }
  return centers
}

function getNeighborDongs(dongs: DongData[], stores: StoreRecord[], dongCode: string, n = 5) {
  if (!storesCenters) {
    storesCenters = computeCenters(stores)
  }
  
  const center = storesCenters[dongCode]
  if (!center) return { error: `행정동코드 ${dongCode} 중심점 없음` }
  
  const distances: { code: string; km: number }[] = []
  for (const [code, c] of Object.entries(storesCenters)) {
    if (code === dongCode) continue
    const dLon = (c.lon - center.lon) * Math.cos(37.55 * Math.PI / 180)
    const dLat = c.lat - center.lat
    const km = Math.sqrt(dLon * dLon + dLat * dLat) * 111
    distances.push({ code, km })
  }
  
  distances.sort((a, b) => a.km - b.km)
  
  const neighbors = distances.slice(0, n).map(({ code, km }) => {
    const dong = getDongByCode(dongs, code)
    return {
      dong_code: code,
      dong: dong ? `${dong.시군구} ${dong.행정동}` : code,
      distance_km: Math.round(km * 100) / 100,
      대표특징: dong?.대표특징,
      '대표특징 강도': dong?.['대표특징 강도'],
      가족지수: dong?.가족지수,
      생활지수: dong?.생활지수,
      오피스지수: dong?.오피스지수
    }
  })
  
  return { neighbors, note: "중심점은 업소 위치 평균이라 실제 행정동 중심과 다를 수 있음" }
}

const TOOL_SCHEMAS = [
  {
    name: "get_dong_summary",
    description: "행정동의 군집 결과(대표특징·보조특징·강도·지수 5개·업종군 업소수·외부 지표)와 대표·보조특징 군집 프로필을 조회한다. 동 설명을 시작할 때 가장 먼저 부른다.",
    input_schema: { type: "object", properties: { dong_code: { type: "string", description: "8자리 행정동코드" } }, required: ["dong_code"] }
  },
  {
    name: "get_dong_categories",
    description: "행정동의 업종 소분류 상위 목록, 대분류 구성, 업종군(가족·생활·1인·오피스·건강)별 실제 업종 내역을 조회한다. 지수가 왜 높거나 낮은지 확인할 때 쓴다.",
    input_schema: { type: "object", properties: { dong_code: { type: "string" }, top_n: { type: "integer", default: 15 } }, required: ["dong_code"] }
  },
  {
    name: "get_dong_buildings",
    description: "행정동에서 업소가 몰린 건물 상위 목록과 건물별 주요 업종을 조회한다. 아파트 단지 상가, 시장, 쇼핑몰, 지식산업센터처럼 동의 성격을 좌우하는 장소를 찾을 때 쓴다.",
    input_schema: { type: "object", properties: { dong_code: { type: "string" }, top_n: { type: "integer", default: 8 } }, required: ["dong_code"] }
  },
  {
    name: "get_neighbor_dongs",
    description: "가까운 행정동과 그 군집을 조회한다. 학원가·시장 등 생활권이 옆 동과 이어지는지 볼 때 쓴다.",
    input_schema: { type: "object", properties: { dong_code: { type: "string" }, n: { type: "integer", default: 5 } }, required: ["dong_code"] }
  }
]

const WEB_SEARCH = {
  type: "web_search_20250305",
  name: "web_search",
  max_uses: 5,
  user_location: { type: "approximate", city: "Seoul", country: "KR", timezone: "Asia/Seoul" }
}

async function loadPrompts(): Promise<string> {
  const promptsDir = path.join(process.cwd(), 'prompts')
  
  const explainerPath = path.join(promptsDir, 'dong_explainer.md')
  const hyContextPath = path.join(promptsDir, 'hy_context.md')
  const examplePath = path.join(promptsDir, 'example_garak1.md')
  
  let explainer = '', hyContext = '', example = ''
  
  try { explainer = await fs.readFile(explainerPath, 'utf-8') } catch { explainer = '' }
  try { hyContext = await fs.readFile(hyContextPath, 'utf-8') } catch { hyContext = '' }
  try { example = await fs.readFile(examplePath, 'utf-8') } catch { example = '' }
  
  return `${explainer}\n\n---\n# HY 사업 맥락\n${hyContext}\n\n---\n# 모범 답안 (형식·톤을 따를 것, 내용은 복사하지 말 것)\n${example}`
}

function callTool(
  toolName: string, 
  args: Record<string, unknown>, 
  dongs: DongData[], 
  clusters: ClusterData[], 
  stores: StoreRecord[]
): unknown {
  switch (toolName) {
    case 'get_dong_summary':
      return getDongSummary(dongs, clusters, args.dong_code as string)
    case 'get_dong_categories':
      return getDongCategories(stores, args.dong_code as string, (args.top_n as number) || 15)
    case 'get_dong_buildings':
      return getDongBuildings(stores, args.dong_code as string, (args.top_n as number) || 8)
    case 'get_neighbor_dongs':
      return getNeighborDongs(dongs, stores, args.dong_code as string, (args.n as number) || 5)
    default:
      return { error: `알 수 없는 도구 ${toolName}` }
  }
}

function checkNumbers(text: string, evidence: string[]): Array<{ num: string; line: string }> {
  const numPattern = /\d[\d,]*\.?\d*/g
  const evNums = new Set<number>()
  
  for (const e of evidence) {
    const matches = e.match(numPattern) || []
    for (const n of matches) {
      const val = parseFloat(n.replace(/,/g, ''))
      if (!isNaN(val)) evNums.add(val)
    }
  }
  
  const bad: Array<{ num: string; line: string }> = []
  for (const line of text.split('\n')) {
    if (!line.includes('상권데이터')) continue
    const afterMarker = line.split('상권데이터')[1] || ''
    const matches = afterMarker.match(numPattern) || []
    for (const n of matches) {
      const val = parseFloat(n.replace(/,/g, ''))
      if (isNaN(val)) continue
      if (val < 10 && val === Math.floor(val)) continue
      
      let found = false
      for (const ev of evNums) {
        if (Math.abs(val - ev) <= Math.max(0.051, Math.abs(ev) * 0.01)) {
          found = true
          break
        }
      }
      if (!found) {
        bad.push({ num: n, line: line.trim() })
      }
    }
  }
  
  return bad
}

interface ExplanationResult {
  dong_code: string
  text: string
  unverified_numbers: Array<{ num: string; line: string }>
  web_citations: unknown[]
  generated_at: string
  model: string
}

async function runAgentLoop(
  dongCode: string,
  dongs: DongData[],
  clusters: ClusterData[],
  stores: StoreRecord[],
  apiKey: string
): Promise<ExplanationResult> {
  const MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-4-20250514'
  const MAX_TURNS = 12
  
  const dong = getDongByCode(dongs, dongCode)
  const systemPrompt = await loadPrompts()
  
  const userMessage = `행정동코드 ${dongCode} (${dong?.시군구 || ''} ${dong?.행정동 || ''})를 설명해줘.
1) get_dong_summary로 시작해서, 2) 업종·건물·인접 동 도구로 이 동의 성격을 좌우하는 장소와 업종을 직접 확인하고,
3) 대단지 아파트·시장·대학·업무지구 같은 랜드마크가 보이면 웹 검색으로 세대수·시설을 확인한 뒤,
4) 정해진 형식으로 써.`
  
  interface Message {
    role: 'user' | 'assistant'
    content: unknown
  }
  
  const messages: Message[] = [{ role: 'user', content: userMessage }]
  const evidence: string[] = []
  let finalText = ''
  let citations: unknown[] = []
  
  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 4096,
        system: systemPrompt,
        tools: [...TOOL_SCHEMAS, WEB_SEARCH],
        messages
      })
    })
    
    if (!response.ok) {
      const err = await response.json()
      throw new Error(err.error?.message || 'Claude API 오류')
    }
    
    const data = await response.json()
    messages.push({ role: 'assistant', content: data.content })
    
    for (const block of data.content) {
      if (block.type === 'web_search_tool_result') {
        evidence.push(JSON.stringify(block))
      }
      if (block.type === 'text') {
        finalText = block.text
        if (block.citations) {
          citations = block.citations
        }
      }
    }
    
    if (data.stop_reason === 'pause_turn') {
      continue
    }
    
    if (data.stop_reason !== 'tool_use') {
      break
    }
    
    const toolResults: unknown[] = []
    for (const block of data.content) {
      if (block.type === 'tool_use') {
        const result = callTool(block.name, block.input, dongs, clusters, stores)
        const resultStr = JSON.stringify(result)
        evidence.push(resultStr)
        toolResults.push({
          type: 'tool_result',
          tool_use_id: block.id,
          content: resultStr
        })
      }
    }
    
    if (toolResults.length > 0) {
      messages.push({ role: 'user', content: toolResults })
    }
  }
  
  let unverified = checkNumbers(finalText, evidence)
  
  if (unverified.length > 0) {
    const fixMessage = "다음 숫자는 도구 결과에서 확인되지 않아. 도구 결과에 있는 값으로 고치거나 그 근거를 빼고 다시 써:\n" +
      unverified.map(({ num, line }) => `- ${num} (${line})`).join('\n')
    
    messages.push({ role: 'user', content: fixMessage })
    
    const fixResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 4096,
        system: systemPrompt,
        tools: [...TOOL_SCHEMAS, WEB_SEARCH],
        messages
      })
    })
    
    if (fixResponse.ok) {
      const fixData = await fixResponse.json()
      for (const block of fixData.content) {
        if (block.type === 'text') {
          finalText = block.text
        }
      }
      unverified = checkNumbers(finalText, evidence)
    }
  }
  
  return {
    dong_code: dongCode,
    text: finalText,
    unverified_numbers: unverified,
    web_citations: citations,
    generated_at: new Date().toISOString(),
    model: MODEL
  }
}

const explanationCache: Record<string, ExplanationResult> = {}

export async function POST(request: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY
  
  if (!apiKey) {
    return NextResponse.json(
      { error: 'API 키가 설정되지 않았습니다 (ANTHROPIC_API_KEY 또는 CLAUDE_API_KEY)' },
      { status: 500 }
    )
  }
  
  try {
    const body = await request.json()
    const { dong, forceRefresh } = body
    const dongCode = dong?.행정동코드
    
    if (!dongCode) {
      return NextResponse.json({ error: '행정동코드가 없습니다' }, { status: 400 })
    }
    
    if (!forceRefresh && explanationCache[dongCode]) {
      const cached = explanationCache[dongCode]
      return NextResponse.json({
        explanation: cached.text,
        web_citations: cached.web_citations,
        unverified_numbers: cached.unverified_numbers,
        generated_at: cached.generated_at,
        model: cached.model,
        cached: true
      })
    }
    
    const { dongs, clusters, stores } = await loadData()
    
    if (stores.length === 0) {
      const fallbackResult = await runFallbackExplanation(dong, body.mainCluster, body.subCluster, apiKey)
      return NextResponse.json(fallbackResult)
    }
    
    const result = await runAgentLoop(dongCode, dongs, clusters, stores, apiKey)
    
    explanationCache[dongCode] = result
    
    return NextResponse.json({
      explanation: result.text,
      web_citations: result.web_citations,
      unverified_numbers: result.unverified_numbers,
      generated_at: result.generated_at,
      model: result.model,
      cached: false
    })
  } catch (error) {
    console.error('동 설명 생성 오류:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'AI 설명 생성 중 오류가 발생했습니다' },
      { status: 500 }
    )
  }
}

async function runFallbackExplanation(
  dong: DongData,
  mainCluster: ClusterData | null,
  subCluster: ClusterData | null,
  apiKey: string
) {
  const systemPrompt = await loadPrompts()
  
  const userPrompt = `다음 행정동을 설명해줘. 지수 1 = 서울 평균, 2 = 서울 평균의 2배.

[동 정보]
- 시군구: ${dong.시군구}
- 행정동: ${dong.행정동}
- 대표특징: ${dong.대표특징} (강도: ${dong['대표특징 강도']?.toFixed(2)}, ${dong['대표특징 강도 해석']})
- 보조특징: ${dong.보조특징} (강도: ${dong['보조특징 강도']?.toFixed(2)}, ${dong['보조특징 강도 해석']})
- 업소수: ${dong.업소수}개

[상권 지수]
- 가족지수: ${dong.가족지수?.toFixed(2)}
- 생활지수: ${dong.생활지수?.toFixed(2)}
- 1인지수: ${dong['1인지수']?.toFixed(2)}
- 오피스지수: ${dong.오피스지수?.toFixed(2)}
- 건강지수: ${dong.건강지수?.toFixed(2)}

[대표특징 군집 프로필]
${mainCluster ? `- 이름: ${mainCluster.name}
- 동 수: ${mainCluster.dong_count}개
- 중앙값: 가족 ${mainCluster.median_index.가족지수}, 생활 ${mainCluster.median_index.생활지수}, 1인 ${mainCluster.median_index['1인지수']}, 오피스 ${mainCluster.median_index.오피스지수}, 건강 ${mainCluster.median_index.건강지수}` : '없음'}

[보조특징 군집 프로필]
${subCluster ? `- 이름: ${subCluster.name}
- 중앙값: 가족 ${subCluster.median_index.가족지수}, 생활 ${subCluster.median_index.생활지수}, 1인 ${subCluster.median_index['1인지수']}, 오피스 ${subCluster.median_index.오피스지수}, 건강 ${subCluster.median_index.건강지수}` : '없음'}`

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: process.env.CLAUDE_MODEL || 'claude-sonnet-4-20250514',
      max_tokens: 3000,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }]
    })
  })
  
  if (!response.ok) {
    const err = await response.json()
    throw new Error(err.error?.message || 'Claude API 오류')
  }
  
  const data = await response.json()
  const textContent = data.content?.find((c: { type: string }) => c.type === 'text')
  
  return {
    explanation: textContent?.text || '',
    web_citations: [],
    unverified_numbers: [],
    generated_at: new Date().toISOString(),
    model: process.env.CLAUDE_MODEL || 'claude-sonnet-4-20250514',
    cached: false,
    fallback: true
  }
}
