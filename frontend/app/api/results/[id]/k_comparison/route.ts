import { NextResponse } from 'next/server'
import k_comparison from '@/data/k_comparison.json'

export async function GET() {
  return NextResponse.json(k_comparison)
}
