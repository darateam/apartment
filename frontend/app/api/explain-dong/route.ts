import { NextRequest, NextResponse } from 'next/server'

const SYSTEM_PROMPT = `당신은 HY(에치와이, 한국야쿠르트)의 지역 영업 전략 분석가다. HY는 발효유·건강음료를 정기구독으로 판매하며, 두 채널이 있다.
- **FM(프레시 매니저)**: 가정·사무실을 직접 방문해 배달·판매하는 현장 판매원
- **프레딧(Fredit)**: 온라인 주문·정기배송 플랫폼

주어진 행정동의 상권 분석 결과를 읽고, **이 동이 어떤 동네이고, 그래서 정기구독·FM 활동을 어떻게 해야 하는지** 설명한다.

### 작성 원칙
1. 숫자를 나열하지 않는다. 숫자는 근거로만 쓰고, 설명의 중심은 **전략적 의미**다.
2. 특징마다 **특징 → 그래서 → 근거** 순서로 쓴다.
3. 데이터로 확인되지 않는 추정은 반드시 "가설 (○○ 필요) : 내용" 형식으로 쓴다.
4. 대표특징 강도가 '약함'·'혼재'이거나 보조특징 강도가 '강함' 이상이면, 두 특징의 전략을 섞어 제안한다.
5. 어려운 한자어를 쓰지 않는다. 짧은 문장으로 쓴다.

### 출력 구조 (마크다운)
## {시군구} {행정동}
**한 줄 정의**: …

**특징과 전략적 의미**
1. {특징 제목}
   - 특징: …
   - 그래서: …
   - 근거: 상권데이터 : …

**종합 전략 방향**: "{전략 이름}" — 한 문장

**확인할 것**: 사내 데이터로 검증할 항목 2~3개`

export async function POST(request: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY || process.env.CLAUDE_API_KEY
  
  if (!apiKey) {
    return NextResponse.json(
      { error: 'API 키가 설정되지 않았습니다 (ANTHROPIC_API_KEY 또는 CLAUDE_API_KEY)' },
      { status: 500 }
    )
  }

  try {
    const body = await request.json()
    const { dong, mainCluster, subCluster } = body

    const userPrompt = `다음 행정동을 설명해줘. 지수 1 = 시도 평균, 2 = 시도 평균의 2배.

[동 정보]
- 시군구: ${dong.시군구}
- 행정동: ${dong.행정동}
- 대표특징: ${dong.대표특징} (강도: ${dong['대표특징 강도']}, ${dong['대표특징 강도 해석']})
- 보조특징: ${dong.보조특징} (강도: ${dong['보조특징 강도']}, ${dong['보조특징 강도 해석']})
- 업소수: ${dong.업소수}개
- 가족지수: ${dong.가족지수?.toFixed(2)}
- 생활지수: ${dong.생활지수?.toFixed(2)}
- 1인지수: ${dong['1인지수']?.toFixed(2)}
- 오피스지수: ${dong.오피스지수?.toFixed(2)}
- 건강지수: ${dong.건강지수?.toFixed(2)}

[대표특징 군집 프로필]
${mainCluster ? `- 이름: ${mainCluster.name}
- 동 수: ${mainCluster.dong_count}개
- 지수 중앙값: 가족 ${mainCluster.median_index.가족지수}, 생활 ${mainCluster.median_index.생활지수}, 1인 ${mainCluster.median_index['1인지수']}, 오피스 ${mainCluster.median_index.오피스지수}, 건강 ${mainCluster.median_index.건강지수}` : '없음'}

[보조특징 군집 프로필]  
${subCluster ? `- 이름: ${subCluster.name}
- 동 수: ${subCluster.dong_count}개
- 지수 중앙값: 가족 ${subCluster.median_index.가족지수}, 생활 ${subCluster.median_index.생활지수}, 1인 ${subCluster.median_index['1인지수']}, 오피스 ${subCluster.median_index.오피스지수}, 건강 ${subCluster.median_index.건강지수}` : '없음'}`

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-5-6',
        max_tokens: 1500,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: userPrompt }]
      })
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.error?.message || 'Claude API 오류')
    }

    const data = await response.json()
    const textContent = data.content?.find((c: { type: string }) => c.type === 'text')
    const explanation = textContent?.text || ''

    return NextResponse.json({ explanation })
  } catch (error) {
    console.error('Claude API 오류:', error)
    return NextResponse.json(
      { error: 'AI 설명 생성 중 오류가 발생했습니다' },
      { status: 500 }
    )
  }
}
