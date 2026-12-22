import { NextResponse } from 'next/server'
import clusters from '@/data/clusters.json'
import dongs from '@/data/dongs.json'
import k_comparison from '@/data/k_comparison.json'
import validation from '@/data/validation.json'

const data = {
  clusters,
  dongs,
  k_comparison,
  validation,
  summary: {
    total_dongs: dongs.length,
    clustered_dongs: dongs.filter((d: any) => d.대표특징 !== "소규모(제외)").length,
    small_dongs: dongs.filter((d: any) => d.대표특징 === "소규모(제외)").length,
    k: 5
  }
}

export async function GET() {
  return NextResponse.json({ analysis_id: "sample", summary: data.summary })
}
