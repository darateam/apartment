import { NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'

let marketsData: unknown[] | null = null

export async function GET() {
  try {
    if (!marketsData) {
      const dataPath = path.join(process.cwd(), 'data', 'markets.json')
      const fileContent = await fs.readFile(dataPath, 'utf-8')
      marketsData = JSON.parse(fileContent)
    }
    return NextResponse.json(marketsData)
  } catch (error) {
    console.error('시장 데이터 로드 실패:', error)
    return NextResponse.json({ error: '시장 데이터를 불러올 수 없습니다' }, { status: 500 })
  }
}
