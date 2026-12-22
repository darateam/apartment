import { NextResponse } from 'next/server'
import dongs from '@/data/dongs.json'

export async function GET() {
  return NextResponse.json(dongs)
}
