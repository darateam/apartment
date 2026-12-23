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
    dongsData = JSON.parse(await fs.readFile(path.join(dataDir, 'dongs.json'), 'utf-8'))
  }
  if (!clustersData) {
    clustersData = JSON.parse(await fs.readFile(path.join(dataDir, 'clusters.json'), 'utf-8'))
  }
  if (!dongDetailsData) {
    dongDetailsData = JSON.parse(await fs.readFile(path.join(dataDir, 'dong_details.json'), 'utf-8'))
  }
  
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
  
  const result: Record<string, unknown> = { dong }
  if (dong.대표특징) {
    const mainCluster = getClusterByName(clusters, dong.대표특징)
    if (mainCluster) result.main_cluster = mainCluster
  }
  return result
}

function getDongCategories(details: Record<string, DongDetails>, dongCode: string) {
  const d = details[dongCode]
  if (!d) return { error: 'not found' }
  return {
    total_stores: d.total_stores,
    top_subcategories: d.top_subcategories.slice(0, 15),
    major_categories: d.major_categories,
    group_breakdown: d.group_breakdown
  }
}

function getDongBuildings(details: Record<string, DongDetails>, dongCode: string) {
  const d = details[dongCode]
  if (!d) return { error: 'not found' }
  return {
    total_stores: d.total_stores,
    buildings: d.buildings_by_id.slice(0, 8)
  }
}

const TOOLS = [
  { name: "get_dong_summary", description: "Get cluster info for dong", input_schema: { type: "object", properties: { dong_code: { type: "string" } }, required: ["dong_code"] } },
  { name: "get_dong_categories", description: "Get store categories for dong", input_schema: { type: "object", properties: { dong_code: { type: "string" } }, required: ["dong_code"] } },
  { name: "get_dong_buildings", description: "Get top buildings for dong", input_schema: { type: "object", properties: { dong_code: { type: "string" } }, required: ["dong_code"] } }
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

async function runAgent(dongCode: string, dongs: DongData[], clusters: ClusterData[], details: Record<string, DongDetails>, apiKey: string) {
  const MODEL = 'claude-sonnet-4-20250514'
  const dong = getDongByCode(dongs, dongCode)
  
  const system = `You analyze Seoul dong commercial districts for HY sales strategy.
Index 1 = Seoul average. Output in Korean:
**han jul jeongui**: 1-2 sentence summary
**teukjing-gwa jeonlyagjeog uimi**
1. **Feature** - Description, jeonlyag Tip, geungeo: data
(4-6 features, NO jonghab jeonlyag banghyang section)`

  const user = `Analyze dong ${dongCode} (${dong?.시군구 || ''} ${dong?.행정동 || ''}). Call tools then write Korean analysis.`

  interface Msg { role: string; content: unknown }
  const messages: Msg[] = [{ role: 'user', content: user }]
  let finalText = ''
  
  for (let i = 0; i < 10; i++) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: 4096, system, tools: TOOLS, messages })
    })
    
    if (!res.ok) {
      const err = await res.json()
      throw new Error(err.error?.message || 'API error')
    }
    
    const data = await res.json()
    messages.push({ role: 'assistant', content: data.content })
    
    for (const b of data.content) {
      if (b.type === 'text') finalText = b.text
    }
    
    if (data.stop_reason !== 'tool_use') break
    
    const results: unknown[] = []
    for (const b of data.content) {
      if (b.type === 'tool_use') {
        const r = callTool(b.name, b.input, dongs, clusters, details)
        results.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(r) })
      }
    }
    if (results.length) messages.push({ role: 'user', content: results })
  }
  
  return { text: finalText, model: MODEL }
}

const cache: Record<string, { text: string; model: string; at: string }> = {}

export async function POST(request: NextRequest) {
  const apiKey = process.env.CLAUDE_API_KEY || process.env.ANTHROPIC_API_KEY
  if (!apiKey) return NextResponse.json({ error: 'No API key' }, { status: 500 })
  
  try {
    const body = await request.json()
    const dongCode = body.dong?.행정동코드
    if (!dongCode) return NextResponse.json({ error: 'No dong code' }, { status: 400 })
    
    if (!body.forceRefresh && cache[dongCode]) {
      return NextResponse.json({ explanation: cache[dongCode].text, model: cache[dongCode].model, cached: true })
    }
    
    const { dongs, clusters, details } = await loadData()
    const result = await runAgent(dongCode, dongs, clusters, details, apiKey)
    cache[dongCode] = { text: result.text, model: result.model, at: new Date().toISOString() }
    
    return NextResponse.json({ explanation: result.text, model: result.model, cached: false })
  } catch (e) {
    console.error('Error:', e)
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Error' }, { status: 500 })
  }
}
