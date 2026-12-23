import { NextRequest, NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import Anthropic from '@anthropic-ai/sdk'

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
      throw new Error(`dongs.json load failed: ${dongsPath}`)
    }
  }
  
  if (!clustersData) {
    const clustersPath = path.join(dataDir, 'clusters.json')
    try {
      clustersData = JSON.parse(await fs.readFile(clustersPath, 'utf-8'))
    } catch (e) {
      throw new Error(`clusters.json load failed: ${clustersPath}`)
    }
  }
  
  if (!dongDetailsData) {
    const detailsPath = path.join(dataDir, 'dong_details.json')
    try {
      dongDetailsData = JSON.parse(await fs.readFile(detailsPath, 'utf-8'))
    } catch (e) {
      throw new Error(`dong_details.json load failed: ${detailsPath}`)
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

function getDongSummary(dongs: DongData[], clusters: ClusterData[], dongCode: string) {
  const dong = getDongByCode(dongs, dongCode)
  if (!dong) return { error: `code ${dongCode} not found` }
  
  const result: Record<string, unknown> = { dong }
  if (dong.대표특징) {
    const mainCluster = getClusterByName(clusters, dong.대표특징)
    if (mainCluster) result.main_cluster_profile = mainCluster
  }
  if (dong.보조특징) {
    const subCluster = getClusterByName(clusters, dong.보조특징)
    if (subCluster) result.sub_cluster_profile = subCluster
  }
  result.note = "index 1 = city average"
  return result
}

function getDongCategories(details: Record<string, DongDetails>, dongCode: string, sigungu?: string, dong?: string, topN = 15) {
  let d: DongDetails | undefined = details[dongCode]
  if (!d && sigungu && dong) {
    d = findDetailsByName(details, sigungu, dong)
  }
  if (!d) return { error: `${sigungu || ''} ${dong || dongCode} not found` }
  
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
  if (!d) return { error: `${sigungu || ''} ${dong || dongCode} not found` }
  
  return {
    total_stores: d.total_stores,
    by_building_id: d.buildings_by_id.slice(0, topN),
    by_building_name: d.buildings_by_name.slice(0, topN)
  }
}

function getNeighborDongs(dongs: DongData[], details: Record<string, DongDetails>, dongCode: string, sigungu?: string, dong?: string, n = 5) {
  let d: DongDetails | undefined = details[dongCode]
  if (!d && sigungu && dong) {
    d = findDetailsByName(details, sigungu, dong)
  }
  if (!d || !d.center) return { error: `${sigungu || ''} ${dong || dongCode} center not found` }
  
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
      main_feature: dong?.대표특징
    }
  })
  
  return { neighbors }
}

const TOOL_SCHEMAS: Anthropic.Tool[] = [
  {
    name: "get_dong_summary",
    description: "Get cluster results and indices for the dong",
    input_schema: { type: "object" as const, properties: { dong_code: { type: "string", description: "8-digit dong code" } }, required: ["dong_code"] }
  },
  {
    name: "get_dong_categories",
    description: "Get store category breakdown for the dong",
    input_schema: { type: "object" as const, properties: { dong_code: { type: "string" }, top_n: { type: "integer" } }, required: ["dong_code"] }
  },
  {
    name: "get_dong_buildings",
    description: "Get top buildings by store count in the dong",
    input_schema: { type: "object" as const, properties: { dong_code: { type: "string" }, top_n: { type: "integer" } }, required: ["dong_code"] }
  },
  {
    name: "get_neighbor_dongs",
    description: "Get nearby dongs and their clusters",
    input_schema: { type: "object" as const, properties: { dong_code: { type: "string" }, n: { type: "integer" } }, required: ["dong_code"] }
  }
]

function callTool(toolName: string, args: Record<string, unknown>, dongs: DongData[], clusters: ClusterData[], details: Record<string, DongDetails>, currentDong?: DongData): unknown {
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
      return { error: `unknown tool ${toolName}` }
  }
}

interface ExplanationResult {
  dong_code: string
  text: string
  generated_at: string
  model: string
}

async function runAgentLoop(dongCode: string, dongs: DongData[], clusters: ClusterData[], details: Record<string, DongDetails>, apiKey: string): Promise<ExplanationResult> {
  const MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-4-20250514'
  const MAX_TURNS = 10
  
  const client = new Anthropic({ apiKey })
  const dong = getDongByCode(dongs, dongCode)
  
  const systemPrompt = `You are an expert analyzing Seoul administrative dong commercial districts for HY (Korean Yakult) FM sales strategy.
HY sells fermented milk and health drinks via subscription. FM (Fresh Manager) delivers door-to-door.

Index interpretation: 1 = Seoul average. 1.5 = 50% above average. 0.5 = 50% below average.

Output format (in Korean):
**한 줄 정의**: Brief 1-2 sentence summary of what kind of neighborhood this is

**특징과 전략적 의미**

1. **Feature title**
   - Description of neighborhood characteristic
   - 전략 Tip: How HY FM should approach this
   - 근거: 상권데이터 : specific numbers

(4-6 features total)

Do NOT include "종합 전략 방향" section.`

  const userMessage = `Analyze dong code ${dongCode} (${dong?.시군구 || ''} ${dong?.행정동 || ''}).
Call get_dong_summary, get_dong_categories, get_dong_buildings in order, then write analysis in Korean.`

  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: userMessage }]
  let finalText = ''
  
  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 4096,
      system: systemPrompt,
      tools: TOOL_SCHEMAS,
      messages
    })
    
    messages.push({ role: 'assistant', content: response.content })
    
    for (const block of response.content) {
      if (block.type === 'text') {
        finalText = block.text
      }
    }
    
    if (response.stop_reason !== 'tool_use') {
      break
    }
    
    const toolResults: Anthropic.ToolResultBlockParam[] = []
    for (const block of response.content) {
      if (block.type === 'tool_use') {
        const result = callTool(block.name, block.input as Record<string, unknown>, dongs, clusters, details, dong)
        toolResults.push({
          type: 'tool_result',
          tool_use_id: block.id,
          content: JSON.stringify(result)
        })
      }
    }
    
    if (toolResults.length > 0) {
      messages.push({ role: 'user', content: toolResults })
    }
  }
  
  return {
    dong_code: dongCode,
    text: finalText,
    generated_at: new Date().toISOString(),
    model: MODEL
  }
}

const explanationCache: Record<string, ExplanationResult> = {}

export async function POST(request: NextRequest) {
  const apiKey = process.env.CLAUDE_API_KEY || process.env.ANTHROPIC_API_KEY
  
  if (!apiKey) {
    return NextResponse.json({ error: 'API key not configured (CLAUDE_API_KEY or ANTHROPIC_API_KEY)' }, { status: 500 })
  }
  
  try {
    const body = await request.json()
    const { dong, forceRefresh } = body
    const dongCode = dong?.행정동코드 || dong?.['행정동코드']
    
    if (!dongCode) {
      return NextResponse.json({ error: 'dong code missing', receivedBody: body }, { status: 400 })
    }
    
    if (!forceRefresh && explanationCache[dongCode]) {
      const cached = explanationCache[dongCode]
      return NextResponse.json({
        explanation: cached.text,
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
      generated_at: result.generated_at,
      model: result.model,
      cached: false
    })
  } catch (error) {
    console.error('Dong explanation error:', error)
    return NextResponse.json({ error: error instanceof Error ? error.message : 'AI explanation generation failed' }, { status: 500 })
  }
}
