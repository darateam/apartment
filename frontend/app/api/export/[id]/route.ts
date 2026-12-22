import { NextRequest, NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const dataPath = path.join(process.cwd(), 'data', 'dongs.json')
    const data = await fs.readFile(dataPath, 'utf-8')
    const dongs = JSON.parse(data)

    const headers = [
      '행정동코드', '시군구', '행정동', '업소수',
      '가족 업종 업소수', '생활 업종 업소수', '1인 업종 업소수', '오피스 업종 업소수', '건강 업종 업소수',
      '가족지수', '생활지수', '1인지수', '오피스지수', '건강지수',
      '음식업 비중', '주점 비중', '부동산중개 비중', '카페 비중', '숙박 비중',
      '대표특징', '보조특징', '대표특징 강도', '보조특징 강도', '대표특징 강도 해석', '보조특징 강도 해석'
    ]

    const BOM = '\uFEFF'
    let csv = BOM + headers.join(',') + '\n'

    for (const dong of dongs) {
      const row = headers.map(h => {
        const val = dong[h]
        if (val === null || val === undefined) return ''
        if (typeof val === 'string' && (val.includes(',') || val.includes('"') || val.includes('\n'))) {
          return `"${val.replace(/"/g, '""')}"`
        }
        return val
      })
      csv += row.join(',') + '\n'
    }

    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="seoul_dong_analysis_${params.id}.csv"`
      }
    })
  } catch (error) {
    console.error('Export error:', error)
    return NextResponse.json({ error: '내보내기 실패' }, { status: 500 })
  }
}
