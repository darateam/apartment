import { NextRequest, NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'

interface BuildingInfo {
  building: string | null
  address: string | null
  stores: number
  share_pct: number
}

interface DongDetails {
  시군구: string
  행정동: string
  total_stores: number
  buildings_by_id: BuildingInfo[]
  buildings_by_name: Array<{ building: string; stores: number; share_pct: number }>
}

let dongDetailsData: Record<string, DongDetails> | null = null
let dongsData: Array<{ 행정동코드: string; 시군구: string; 행정동: string }> | null = null

async function loadData() {
  const dataDir = path.join(process.cwd(), 'data')
  
  if (!dongDetailsData) {
    const detailsPath = path.join(dataDir, 'dong_details.json')
    try {
      dongDetailsData = JSON.parse(await fs.readFile(detailsPath, 'utf-8'))
    } catch {
      dongDetailsData = {}
    }
  }
  
  if (!dongsData) {
    const dongsPath = path.join(dataDir, 'dongs.json')
    try {
      dongsData = JSON.parse(await fs.readFile(dongsPath, 'utf-8'))
    } catch {
      dongsData = []
    }
  }
  
  return { details: dongDetailsData!, dongs: dongsData! }
}

function searchBuildings(
  details: Record<string, DongDetails>,
  dongs: Array<{ 행정동코드: string; 시군구: string; 행정동: string }>,
  query: string
) {
  const results: Array<{
    apartmentName: string
    dongCode: string
    dongName: string
    sigungu: string
    stores: number
    sharePct: number
    address: string
  }> = []
  
  for (const [dongCode, detail] of Object.entries(details)) {
    if (!detail.buildings_by_id) continue
    
    for (const building of detail.buildings_by_id) {
      const buildingName = (building.building || '').toLowerCase()
      const address = (building.address || '').toLowerCase()
      
      if (buildingName.includes(query) || address.includes(query)) {
        const dongInfo = dongs.find(d => d.행정동코드 === dongCode)
        const displayName = building.building || building.address || '(이름 없음)'
        
        if (!results.some(r => r.apartmentName === displayName && r.dongCode === dongCode)) {
          results.push({
            apartmentName: displayName,
            dongCode,
            dongName: dongInfo?.행정동 || detail.행정동,
            sigungu: dongInfo?.시군구 || detail.시군구,
            stores: building.stores,
            sharePct: building.share_pct,
            address: building.address || ''
          })
        }
      }
    }
    
    for (const building of detail.buildings_by_name || []) {
      if (!building.building) continue
      
      const buildingName = building.building.toLowerCase()
      if (buildingName.includes(query) && !results.some(r => r.apartmentName === building.building && r.dongCode === dongCode)) {
        const dongInfo = dongs.find(d => d.행정동코드 === dongCode)
        results.push({
          apartmentName: building.building,
          dongCode,
          dongName: dongInfo?.행정동 || detail.행정동,
          sigungu: dongInfo?.시군구 || detail.시군구,
          stores: building.stores,
          sharePct: building.share_pct,
          address: ''
        })
      }
    }
  }
  
  return results
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const query = searchParams.get('q')?.trim().toLowerCase()
  
  if (!query || query.length < 2) {
    return NextResponse.json({ results: [] })
  }
  
  const { details, dongs } = await loadData()
  
  let results = searchBuildings(details, dongs, query)
  
  if (results.length === 0) {
    const roadName = query.replace(/\s*\d+[-\d]*\s*$/g, '').trim()
    if (roadName && roadName !== query && roadName.length >= 2) {
      results = searchBuildings(details, dongs, roadName)
    }
  }
  
  results.sort((a, b) => b.stores - a.stores)
  
  return NextResponse.json({ results: results.slice(0, 20) })
}
