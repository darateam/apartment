import { NextRequest, NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'

interface DongData {
  행정동코드: string
  시군구: string
  행정동: string
}

let dongsData: DongData[] | null = null

async function loadDongs() {
  if (!dongsData) {
    const dongsPath = path.join(process.cwd(), 'data', 'dongs.json')
    try {
      dongsData = JSON.parse(await fs.readFile(dongsPath, 'utf-8'))
    } catch {
      dongsData = []
    }
  }
  return dongsData!
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const query = searchParams.get('q')?.trim()
  
  if (!query || query.length < 2) {
    return NextResponse.json({ success: false, error: '2글자 이상 입력' })
  }
  
  const apiKey = process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY
  if (!apiKey) {
    return NextResponse.json({ success: false, error: 'API 키 없음' })
  }
  
  const dongs = await loadDongs()
  const dongList = [...new Set(dongs.map(d => `${d.시군구} ${d.행정동}`))].join(', ')
  
  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-opus-5',
        max_tokens: 200,
        messages: [{
          role: 'user',
          content: `"${query}"는 서울시 어느 구 어느 행정동에 있는 주소/건물이야? 
웹 검색해서 정확한 행정동을 찾아줘.

반드시 아래 형식으로만 답해:
시군구: OO구
행정동: OO동

모르면 "모름"이라고만 답해.`
        }]
      })
    })
    
    if (!response.ok) {
      return NextResponse.json({ success: false, error: 'Claude API 오류' })
    }
    
    const data = await response.json()
    const text = data.content?.[0]?.text || ''
    
    const guMatch = text.match(/시군구:\s*(\S+구)/)
    const dongMatch = text.match(/행정동:\s*(\S+동)/)
    
    if (guMatch && dongMatch) {
      const gu = guMatch[1]
      const dong = dongMatch[1]
      
      let match = dongs.find(d => d.시군구.includes(gu) && d.행정동 === dong)
      
      if (!match) {
        match = dongs.find(d => d.시군구.includes(gu) && d.행정동.includes(dong.replace(/\d+가?$/, '')))
      }
      
      if (!match) {
        match = dongs.find(d => d.행정동 === dong)
      }
      
      if (match) {
        return NextResponse.json({ 
          success: true, 
          dongCode: match.행정동코드,
          dongName: match.행정동,
          sigungu: match.시군구
        })
      }
      
      return NextResponse.json({ success: false, error: `${gu} ${dong} 데이터에 없음` })
    }
    
    return NextResponse.json({ success: false, error: '행정동을 찾을 수 없음', aiResponse: text })
    
  } catch (err) {
    return NextResponse.json({ success: false, error: String(err) })
  }
}
