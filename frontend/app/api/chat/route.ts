import { NextRequest, NextResponse } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'

const SYSTEM_PROMPT = `당신은 HY(에치와이, 한국야쿠르트)의 지역 영업 전략 분석가입니다.

HY는 발효유·건강음료를 정기구독으로 판매하며, 두 채널이 있습니다:
- **FM(프레시 매니저)**: 가정·사무실을 직접 방문해 배달·판매하는 현장 판매원
- **프레딧(Fredit)**: 온라인 주문·정기배송 플랫폼

사용자가 아파트명이나 지역명을 물어보면, 해당 지역의 행정동을 찾아서 분석해주세요.
사용자의 질문에 친절하고 전문적으로 답변하세요.

답변 원칙:
1. 아파트명/지역명이 언급되면 해당 행정동을 찾아서 상권 분석
2. 구체적인 수치와 근거 제시
3. FM 활동이나 프레딧 전략과 연결
4. 어려운 용어는 쉽게 풀어서 설명`

const APARTMENT_DONG_MAP: Record<string, string> = {
  '헬리오시티': '송파구 가락1동',
  '잠실엘스': '송파구 잠실4동',
  '잠실리센츠': '송파구 잠실6동',
  '래미안퍼스티지': '서초구 반포4동',
  '아크로리버파크': '서초구 반포4동',
  '반포자이': '서초구 반포2동',
  '타워팰리스': '강남구 도곡2동',
  '아이파크': '용산구 한강로2동',
  '래미안원베일리': '서초구 반포1동',
  '디에이치아너힐즈': '강남구 개포1동',
  '힐스테이트': '강남구 대치4동',
  '자이': '강남구 삼성1동',
  '푸르지오': '마포구 상암동',
  '롯데캐슬': '송파구 문정2동',
  '래미안': '강남구 대치2동',
  '센트럴파크': '송파구 잠실3동',
  '트리마제': '성동구 성수1가2동',
  '갤러리아포레': '성동구 성수1가1동',
  '서울숲': '성동구 성수1가1동',
  '마포래미안푸르지오': '마포구 아현동',
  '목동': '양천구 목1동',
  '압구정': '강남구 압구정동',
  '청담': '강남구 청담동',
  '여의도': '영등포구 여의동',
  '용산': '용산구 한강로2동',
  '성수': '성동구 성수1가1동',
  '판교': '분당구 판교동',
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY
  
  if (!apiKey) {
    return NextResponse.json(
      { error: 'API 키가 설정되지 않았습니다' },
      { status: 500 }
    )
  }

  try {
    const body = await request.json()
    const { message, dong, history, allDongs } = body

    let foundDong = dong
    let searchResult = null

    if (!dong && allDongs && message) {
      for (const [apt, dongName] of Object.entries(APARTMENT_DONG_MAP)) {
        if (message.includes(apt)) {
          const [gu, name] = dongName.split(' ')
          foundDong = allDongs.find((d: any) => d.시군구 === gu && d.행정동 === name)
          if (foundDong) {
            searchResult = { type: 'apartment', name: apt, dong: dongName }
            break
          }
        }
      }

      if (!foundDong) {
        for (const d of allDongs) {
          if (message.includes(d.행정동) || message.includes(`${d.시군구} ${d.행정동}`)) {
            foundDong = d
            searchResult = { type: 'dong', name: `${d.시군구} ${d.행정동}` }
            break
          }
        }
      }

      if (!foundDong) {
        for (const d of allDongs) {
          if (message.includes(d.시군구)) {
            foundDong = d
            searchResult = { type: 'gu', name: d.시군구 }
            break
          }
        }
      }
    }

    let contextPrompt = ''
    if (foundDong) {
      contextPrompt = `
[분석 대상 행정동]
- 위치: ${foundDong.시군구} ${foundDong.행정동}
- 대표특징: ${foundDong.대표특징} (강도: ${foundDong['대표특징 강도 해석']})
- 보조특징: ${foundDong.보조특징} (강도: ${foundDong['보조특징 강도 해석']})
- 업소수: ${foundDong.업소수}개
- 지수: 가족 ${foundDong.가족지수?.toFixed(2)}, 생활 ${foundDong.생활지수?.toFixed(2)}, 1인 ${foundDong['1인지수']?.toFixed(2)}, 오피스 ${foundDong.오피스지수?.toFixed(2)}, 건강 ${foundDong.건강지수?.toFixed(2)}
`
    }

    const messages = []
    
    if (history && history.length > 0) {
      for (const msg of history) {
        if (msg.role === 'user' || msg.role === 'assistant') {
          messages.push({ role: msg.role, content: msg.content })
        }
      }
    }

    messages.push({
      role: 'user',
      content: contextPrompt + '\n\n사용자 질문: ' + message
    })

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-opus-4-20250514',
        max_tokens: 1500,
        system: SYSTEM_PROMPT,
        messages
      })
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.error?.message || 'Claude API 오류')
    }

    const data = await response.json()
    const textContent = data.content?.find((c: { type: string }) => c.type === 'text')
    const responseText = textContent?.text || ''

    return NextResponse.json({ 
      response: responseText,
      foundDong: foundDong ? {
        행정동코드: foundDong.행정동코드,
        시군구: foundDong.시군구,
        행정동: foundDong.행정동
      } : null,
      searchResult
    })
  } catch (error) {
    console.error('Chat API 오류:', error)
    return NextResponse.json(
      { error: '응답 생성 중 오류가 발생했습니다' },
      { status: 500 }
    )
  }
}
