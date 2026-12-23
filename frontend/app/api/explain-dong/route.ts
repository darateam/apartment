import { NextRequest, NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import https from 'https'

interface DongData {
  행정동코드: string
  시군구: string
  행정동: string
  업소수: number
  대표특징: string
  보조특징: string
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
  top_dongs: string[]
  [key: string]: unknown
}

interface DongDetails {
  시군구: string
  행정동: string
  total_stores: number
  top_subcategories: Array<{ name: string; count: number; share_pct: number }>
  major_categories: Record<string, number>
  group_breakdown: Record<string, Record<string, number>>
  buildings_by_id: Array<{ building: string | null; address: string | null; stores: number; share_pct: number }>
}

let dongsData: DongData[] | null = null
let clustersData: ClusterData[] | null = null  
let dongDetailsData: Record<string, DongDetails> | null = null

async function loadData() {
  const dataDir = path.join(process.cwd(), 'data')
  if (!dongsData) dongsData = JSON.parse(await fs.readFile(path.join(dataDir, 'dongs.json'), 'utf-8'))
  if (!clustersData) clustersData = JSON.parse(await fs.readFile(path.join(dataDir, 'clusters.json'), 'utf-8'))
  if (!dongDetailsData) dongDetailsData = JSON.parse(await fs.readFile(path.join(dataDir, 'dong_details.json'), 'utf-8'))
  return { dongs: dongsData!, clusters: clustersData!, details: dongDetailsData! }
}

function getDongByCode(dongs: DongData[], code: string) {
  return dongs.find(d => d.행정동코드 === code)
}

function getClusterByName(clusters: ClusterData[], name: string) {
  return clusters.find(c => c.name === name)
}

function getDongSummary(dongs: DongData[], clusters: ClusterData[], dongCode: string) {
  const dong = getDongByCode(dongs, dongCode)
  if (!dong) return { error: 'not found' }
  const result: Record<string, unknown> = {
    sigungu: dong.시군구,
    dong_name: dong.행정동,
    store_count: dong.업소수,
    main_feature: dong.대표특징,
    sub_feature: dong.보조특징,
    family_index: dong.가족지수,
    living_index: dong.생활지수,
    single_index: dong['1인지수'],
    office_index: dong.오피스지수,
    health_index: dong.건강지수
  }
  if (dong.대표특징) {
    const c = getClusterByName(clusters, dong.대표특징)
    if (c) result.main_cluster = { name: c.name, dong_count: c.dong_count, store_sum: c.store_sum }
  }
  return result
}

function getDongCategories(details: Record<string, DongDetails>, dongCode: string) {
  const d = details[dongCode]
  if (!d) return { error: 'not found' }
  return {
    total_stores: d.total_stores,
    top_categories: d.top_subcategories.slice(0, 10).map(c => ({ name: c.name, count: c.count, pct: c.share_pct })),
    major_categories: d.major_categories
  }
}

function getDongBuildings(details: Record<string, DongDetails>, dongCode: string) {
  const d = details[dongCode]
  if (!d) return { error: 'not found' }
  return {
    total_stores: d.total_stores,
    top_buildings: d.buildings_by_id.slice(0, 5).map(b => ({ 
      name: b.building || b.address || 'unknown', 
      stores: b.stores, 
      pct: b.share_pct 
    }))
  }
}

const TOOLS = [
  { name: "get_dong_summary", description: "Get indices and cluster info", input_schema: { type: "object", properties: { dong_code: { type: "string" } }, required: ["dong_code"] } },
  { name: "get_dong_categories", description: "Get store categories", input_schema: { type: "object", properties: { dong_code: { type: "string" } }, required: ["dong_code"] } },
  { name: "get_dong_buildings", description: "Get top buildings", input_schema: { type: "object", properties: { dong_code: { type: "string" } }, required: ["dong_code"] } }
]

function callTool(name: string, args: Record<string, unknown>, dongs: DongData[], clusters: ClusterData[], details: Record<string, DongDetails>) {
  const code = args.dong_code as string
  switch (name) {
    case 'get_dong_summary': return getDongSummary(dongs, clusters, code)
    case 'get_dong_categories': return getDongCategories(details, code)
    case 'get_dong_buildings': return getDongBuildings(details, code)
    default: return { error: 'unknown' }
  }
}

function callClaude(apiKey: string, body: object): Promise<{ content: Array<{ type: string; text?: string; id?: string; name?: string; input?: unknown }>; stop_reason: string }> {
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

async function runAgent(dongCode: string, dongs: DongData[], clusters: ClusterData[], details: Record<string, DongDetails>, apiKey: string) {
  const MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-5-6'
  
  const system = `You analyze Seoul dong commercial districts for HY (Korean Yakult) FM sales strategy.
HY sells fermented milk and health drinks via subscription. FM (Fresh Manager) delivers door-to-door.

Index interpretation: 1 = Seoul average. 1.5 = 50% above average. 0.5 = 50% below average.
- Family index: neighborhoods with families raising children (academies, pediatrics, taekwondo)
- Living index: long-term residential areas where people shop locally (supermarkets, laundry, hair salons)
- Single index: areas with young singles living alone (goshiwon, laundromats, convenience stores)
- Office index: business districts where workers stay during daytime (consulting, advertising, design offices)
- Health index: health-conscious areas (pilates, gyms, pharmacies)

IMPORTANT: 
- When citing building names, store names, or data, copy them EXACTLY as provided in the tool results. Do not modify, abbreviate, or guess at names.
- Do NOT use any emojis or special Unicode characters in the output. Use only standard Korean text and punctuation.
- For feature titles, use plain text only (e.g., "오피스·1인 가구보다 주거와 자영업 중심" not "오피스·1인 가구보🏠 주거와 자영업 중심")

Write analysis in Korean with EXACTLY this format:

**한 줄 정의**: (1-2 sentence summary describing what kind of neighborhood this is and its key characteristics)

**특징과 전략적 의미**

1. **(Feature title - describe the neighborhood characteristic in one phrase)**
   - 설명: (Write 2-3 detailed sentences explaining this characteristic. Describe what the neighborhood looks like, what kind of people live/work there, what their daily life is like, and why this matters.)
   - 전략 Tip: (Write specific, actionable advice for HY FM. What products to recommend? When to visit? How to approach customers? What messaging to use?)
   - 상권데이터: (Cite specific numbers from the data - indices, store counts, percentages)

2. **(Next feature title)**
   - 설명: (2-3 detailed sentences)
   - 전략 Tip: (specific actionable advice)
   - 상권데이터: (specific numbers)

(Write 4-6 features total. Each feature should have substantial 설명 content. Do NOT add any summary section at the end.)`

  const user = `Analyze dong ${dongCode}. Call get_dong_summary, get_dong_categories, get_dong_buildings, then write Korean analysis.`

  const messages: Array<{ role: string; content: unknown }> = [{ role: 'user', content: user }]
  let finalText = ''
  
  for (let i = 0; i < 10; i++) {
    const response = await callClaude(apiKey, { model: MODEL, max_tokens: 4096, system, tools: TOOLS, messages })
    messages.push({ role: 'assistant', content: response.content })
    
    for (const b of response.content) {
      if (b.type === 'text' && b.text) finalText = b.text
    }
    
    if (response.stop_reason !== 'tool_use') break
    
    const results: Array<{ type: string; tool_use_id: string; content: string }> = []
    for (const b of response.content) {
      if (b.type === 'tool_use' && b.id && b.name) {
        const r = callTool(b.name, b.input as Record<string, unknown>, dongs, clusters, details)
        results.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(r) })
      }
    }
    if (results.length) messages.push({ role: 'user', content: results })
  }
  
  return { text: finalText, model: MODEL }
}

const cache: Record<string, { text: string; model: string }> = {}

export async function POST(request: NextRequest) {
  const apiKey = process.env.CLAUDE_API_KEY || process.env.ANTHROPIC_API_KEY
  if (!apiKey) return NextResponse.json({ error: 'No API key' }, { status: 500 })
  
  try {
    const body = await request.json()
    const dongCode = body.dong?.행정동코드
    if (!dongCode) return NextResponse.json({ error: 'No dong code' }, { status: 400 })
    
    if (!body.forceRefresh && cache[dongCode]) {
      return NextResponse.json({ explanation: cache[dongCode].text, cached: true })
    }
    
    const { dongs, clusters, details } = await loadData()
    const result = await runAgent(dongCode, dongs, clusters, details, apiKey)
    cache[dongCode] = result
    
    return NextResponse.json({ explanation: result.text, model: result.model, cached: false })
  } catch (e) {
    console.error('Error:', e)
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Error' }, { status: 500 })
  }
}
