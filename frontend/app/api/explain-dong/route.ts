import { NextRequest, NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'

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

interface DongDetails {
  시군구: string
  행정동: string
  total_stores: number
  center: { lon: number; lat: number }
  top_subcategories: Array<{ name: string; count: number; share_pct: number }>
  major_categories: Record<string, number>
  group_breakdown: Record<string, Record<string, number>>
  buildings_by_id: Array<{
    building: string | null
    address: string | null
    stores: number
    share_pct: number
    top_categories: Record<string, number>
  }>
  buildings_by_name: Array<{ building: string; stores: number; share_pct: number }>
}

let dongsData: DongData[] | null = null
let clustersData: ClusterData[] | null = null
let dongDetailsData: Record<string, DongDetails> | null = null

async function loadData() {
  const dataDir = path.join(process.cwd(), 'data')
  
  if (!dongsData) {
    const dongsPath = path.join(dataDir, 'dongs.json')
    try {
      dongsData = JSON.parse(await fs.readFile(dongsPath, 'utf-8'))
    } catch (e) {
      throw new Error(`dongs.json 로드 실패: ${dongsPath}`)
    }
  }
  
  if (!clustersData) {
    const clustersPath = path.join(dataDir, 'clusters.json')
    try {
      clustersData = JSON.parse(await fs.readFile(clustersPath, 'utf-8'))
    } catch (e) {
      throw new Error(`clusters.json 로드 실패: ${clustersPath}`)
    }
  }
  
  if (!dongDetailsData) {
    const detailsPath = path.join(dataDir, 'dong_details.json')
    try {
      dongDetailsData = JSON.parse(await fs.readFile(detailsPath, 'utf-8'))
    } catch (e) {
      throw new Error(
        `dong_details.json 로드 실패: ${detailsPath}\n` +
        `원본 CSV를 다운로드하고 build_dong_details.py를 실행하세요:\n` +
        `  cd backend/scripts\n` +
        `  python build_dong_details.py <원본csv>\n` +
        `그 다음 frontend/data로 복사하세요.`
      )
    }
  }
  
  return { dongs: dongsData!, clusters: clustersData!, details: dongDetailsData! }
}

function getDongByCode(dongs: DongData[], code: string): DongData | undefined {
  return dongs.find(d => d.행정동코드 === code)
}

function getClusterByName(clusters: ClusterData[], name: string): ClusterData | undefined {
  return clusters.find(c => c.name === name)
}

function findDetailsByName(details: Record<string, DongDetails>, sigungu: string, dong: string): DongDetails | undefined {
  for (const [, detail] of Object.entries(details)) {
    if (detail.시군구 === sigungu && detail.행정동 === dong) {
      return detail
    }
  }
  return undefined
}

function getDongSummary(
  dongs: DongData[],
  clusters: ClusterData[],
  dongCode: string
) {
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

function getDongCategories(details: Record<string, DongDetails>, dongCode: string, sigungu?: string, dong?: string, topN = 15) {
  let d: DongDetails | undefined = details[dongCode]
  if (!d && sigungu && dong) {
    d = findDetailsByName(details, sigungu, dong)
  }
  if (!d) return { error: `${sigungu || ''} ${dong || dongCode} 상세정보 없음` }
  
  return {
    total_stores: d.total_stores,
    top_subcategories: d.top_subcategories.slice(0, topN),
    major_categories: d.major_categories,
    group_breakdown: d.group_breakdown
  }
}

function getDongBuildings(details: Record<string, DongDetails>, dongCode: string, sigungu?: string, dong?: string, topN = 8) {
  let d: DongDetails | undefined = details[dongCode]
  if (!d && sigungu && dong) {
    d = findDetailsByName(details, sigungu, dong)
  }
  if (!d) return { error: `${sigungu || ''} ${dong || dongCode} 상세정보 없음` }
  
  return {
    total_stores: d.total_stores,
    by_building_id: d.buildings_by_id.slice(0, topN),
    by_building_name: d.buildings_by_name.slice(0, topN),
    note: "건물명은 약 50%가 비어 있음. by_building_name은 이름이 있는 업소만 센 값"
  }
}

function getNeighborDongs(
  dongs: DongData[],
  details: Record<string, DongDetails>,
  dongCode: string,
  sigungu?: string,
  dong?: string,
  n = 5
) {
  let d: DongDetails | undefined = details[dongCode]
  if (!d && sigungu && dong) {
    d = findDetailsByName(details, sigungu, dong)
  }
  if (!d || !d.center) return { error: `${sigungu || ''} ${dong || dongCode} 중심점 없음` }
  
  const center = d.center
  const distances: { code: string; km: number }[] = []
  
  for (const [code, detail] of Object.entries(details)) {
    if (code === dongCode || !detail.center) continue
    const c = detail.center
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
  
  try { explainer = await fs.readFile(explainerPath, 'utf-8') } catch { /* ignore */ }
  try { hyContext = await fs.readFile(hyContextPath, 'utf-8') } catch { /* ignore */ }
  try { example = await fs.readFile(examplePath, 'utf-8') } catch { /* ignore */ }
  
  if (!explainer && !hyContext && !example) {
    throw new Error('프롬프트 파일을 찾을 수 없습니다: prompts/dong_explainer.md, prompts/hy_context.md, prompts/example_garak1.md')
  }
  
  return `${explainer}\n\n---\n# HY 사업 맥락\n${hyContext}\n\n---\n# 모범 답안 (형식·톤을 따를 것, 내용은 복사하지 말 것)\n${example}`
}

function callTool(
  toolName: string,
  args: Record<string, unknown>,
  dongs: DongData[],
  clusters: ClusterData[],
  details: Record<string, DongDetails>,
  currentDong?: DongData
): unknown {
  const dongCode = args.dong_code as string
  const sigungu = currentDong?.시군구
  const dongName = currentDong?.행정동
  
  switch (toolName) {
    case 'get_dong_summary':
      return getDongSummary(dongs, clusters, dongCode)
    case 'get_dong_categories':
      return getDongCategories(details, dongCode, sigungu, dongName, (args.top_n as number) || 15)
    case 'get_dong_buildings':
      return getDongBuildings(details, dongCode, sigungu, dongName, (args.top_n as number) || 8)
    case 'get_neighbor_dongs':
      return getNeighborDongs(dongs, details, dongCode, sigungu, dongName, (args.n as number) || 5)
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
  details: Record<string, DongDetails>,
  apiKey: string
): Promise<ExplanationResult> {
  const MODEL = process.env.CLAUDE_MODEL || 'claude-opus-5'
  const MAX_TURNS = 12
  
  const dong = getDongByCode(dongs, dongCode)
  const systemPrompt = await loadPrompts()
  
  const userMessage = `행정동코드 ${dongCode} (${dong?.시군구 || ''} ${dong?.행정동 || ''})를 분석해줘.

**반드시 아래 순서대로 진행:**
1) get_dong_summary로 지수와 군집 정보 확인
2) get_dong_categories로 업종 구성 확인  
3) get_dong_buildings로 주요 건물 확인
4) 필요시 웹 검색으로 아파트 세대수/시설 확인

**반드시 아래 형식 그대로 출력:**

**한 줄 정의**: {이 동네가 어떤 동네인지 1~2문장. 숫자 나열 금지}

**특징과 전략적 의미**

1. **{특징 제목 - 동네 모습을 한 문장으로}**
   - {동네가 어떤 모습인지}
   - 전략 Tip: {HY FM이 어떻게 해야 하는지}
   - 근거: 상권데이터 : {수치}

2. **{특징 제목}**
   - {동네가 어떤 모습인지}
   - 전략 Tip: {HY FM이 어떻게 해야 하는지}
   - 근거: 상권데이터 : {수치}

(4~6개 특징)

**중요**: "종합 전략 방향" 섹션은 출력하지 말 것.`
  
  interface Message {
    role: 'user' | 'assistant'
    content: unknown
  }
  
  const messages: Message[] = [{ role: 'user', content: userMessage }]
  const evidence: string[] = []
  let finalText = ''
  let citations: unknown[] = []
  
  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const requestBody = JSON.stringify({
      model: MODEL,
      max_tokens: 4096,
      system: systemPrompt,
      tools: [...TOOL_SCHEMAS, WEB_SEARCH],
      messages
    })
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: Buffer.from(requestBody, 'utf-8')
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
        const result = callTool(block.name, block.input, dongs, clusters, details, dong)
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
    
    const fixRequestBody = JSON.stringify({
      model: MODEL,
      max_tokens: 4096,
      system: systemPrompt,
      tools: [...TOOL_SCHEMAS, WEB_SEARCH],
      messages
    })
    const fixResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: Buffer.from(fixRequestBody, 'utf-8')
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
    const dongCode = dong?.행정동코드 || dong?.['행정동코드']
    
    if (!dongCode) {
      console.error('행정동코드 없음:', JSON.stringify(body))
      return NextResponse.json({ error: '행정동코드가 없습니다', receivedBody: body }, { status: 400 })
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
    
    const { dongs, clusters, details } = await loadData()
    
    const result = await runAgentLoop(dongCode, dongs, clusters, details, apiKey)
    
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
