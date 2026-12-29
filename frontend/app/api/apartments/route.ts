import { NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'

export async function GET() {
  try {
    const dataPath = path.join(process.cwd(), 'data', 'apartments.json')
    const data = await fs.readFile(dataPath, 'utf-8')
    const apartments = JSON.parse(data)
    return NextResponse.json(apartments)
  } catch (error) {
    console.error('Error loading apartments:', error)
    return NextResponse.json({ error: 'Failed to load apartments' }, { status: 500 })
  }
}
