import { NextResponse } from 'next/server'
import validation from '@/data/validation.json'

export async function GET() {
  return NextResponse.json(validation)
}
