import { NextResponse } from 'next/server'
import clusters from '@/data/clusters.json'

export async function GET() {
  return NextResponse.json(clusters)
}
