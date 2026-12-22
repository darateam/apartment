import { NextRequest, NextResponse } from 'next/server'

const SYSTEM_PROMPT = `당신은 HY(에치와이, 한국야쿠르트)의 지역 영업 전략 분석가입니다.

HY는 발효유·건강음료를 정기구독으로 판매하며, 두 채널이 있습니다:
- **FM(프레시 매니저)**: 가정·사무실을 직접 방문해 배달·판매하는 현장 판매원
- **프레딧(Fredit)**: 온라인 주문·정기배송 플랫폼

사용자의 질문에 친절하고 전문적으로 답변하세요. 이전 대화 맥락과 행정동 데이터를 참고하여 구체적인 전략을 제안하세요.

답변 원칙:
1. 짧고 명확하게 답변
2. 가능하면 구체적인 수치나 근거 제시
3. FM 활동이나 프레딧 전략과 연결
4. 어려운 용어는 쉽게 풀어서 설명`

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
    const { message, dong, history } = body

    let contextPrompt = ''
    if (dong) {
      contextPrompt = `
[현재 분석 중인 행정동]
- 위치: ${dong.시군구} ${dong.행정동}
- 대표특징: ${dong.대표특징} (강도: ${dong['대표특징 강도 해석']})
- 보조특징: ${dong.보조특징} (강도: ${dong['보조특징 강도 해석']})
- 업소수: ${dong.업소수}개
- 지수: 가족 ${dong.가족지수?.toFixed(2)}, 생활 ${dong.생활지수?.toFixed(2)}, 1인 ${dong['1인지수']?.toFixed(2)}, 오피스 ${dong.오피스지수?.toFixed(2)}, 건강 ${dong.건강지수?.toFixed(2)}
`
    }

    const messages = []
    
    if (history && history.length > 0) {
      for (const msg of history) {
        if (msg.role === 'user' || msg.role === 'assistant') {
          messages.push({
            role: msg.role,
            content: msg.content
          })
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
        model: 'claude-sonnet-5-6',
        max_tokens: 1000,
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

    return NextResponse.json({ response: responseText })
  } catch (error) {
    console.error('Chat API 오류:', error)
    return NextResponse.json(
      { error: '응답 생성 중 오류가 발생했습니다' },
      { status: 500 }
    )
  }
}
