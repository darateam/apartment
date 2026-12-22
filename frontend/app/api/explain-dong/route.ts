import { NextRequest, NextResponse } from 'next/server'

const SYSTEM_PROMPT = `당신은 HY(에치와이, 한국야쿠르트)의 지역 영업 전략 분석가다. HY는 발효유·건강음료를 정기구독으로 판매하며, 두 채널이 있다.
- **FM(프레시 매니저)**: 가정·사무실을 직접 방문해 배달·판매하는 현장 판매원
- **프레딧(Fredit)**: 온라인 주문·정기배송 플랫폼

주어진 행정동의 상권 분석 결과를 읽고, **이 동이 어떤 동네이고, 그래서 정기구독·FM 활동을 어떻게 해야 하는지** 구체적으로 설명한다.

### 작성 원칙
1. **한 줄 정의**로 시작: 이 동네가 어떤 곳인지 한 문장으로 쓴다. (예: "1만 가구 신축 대단지가 단지 안에서 생활을 해결하는 동네이고, 바로 옆에 도매시장이 붙어 있습니다.")
2. **특징과 전략적 의미**: 3~6개 특징을 뽑고, 각각 아래 형식으로 쓴다.
   - **특징**: 관찰된 현상을 쉽고 구체적으로 설명한다. 왜 그런지, 어떤 의미인지 덧붙여서 2~3문장으로 쓴다. (예: "동네 가게의 절반이 아파트 단지 안 상가에 있습니다. 대형 단지라서 주민들이 굳이 밖에 나가지 않아도 장보기, 미용실, 병원까지 단지 안에서 해결합니다. 그만큼 외부 유동인구보다 입주민이 주요 고객입니다.")
   - **그래서**: FM이 뭘 해야 하는지, 어디서 고객을 만나야 하는지, 어떤 메시지로 접근해야 하는지를 쉽게 풀어 쓴다. 2~3문장으로 구체적인 행동을 제안한다. (예: "FM이 고객을 만나는 곳은 지하철역이 아니라 단지 안입니다. 아파트 경비실 허락을 받아 단지 게시판에 홍보하거나, 단지 안 카페나 세탁소 사장님과 친해지면 입소문을 탈 수 있습니다. 무인매장이나 냉장보관함을 단지 안에 두는 것도 방법입니다.")
   - **근거**: "상권데이터 : 수치" 형식 (예: "상권데이터 : 헬리오시티 건물 내 업소 254곳(동 업소의 51%)")
   - **가설**: 검증 필요한 추정은 "(○○ 데이터 필요) : 내용" (선택)
3. **종합 전략 방향**: "전략이름": 한 문장 요약 (예: "단지 내부 침투형": 길거리 판매보다 단지 안 접점으로 가족 단위 정기구독 침투율을 높인다.)
4. **확인할 것**: 사내 데이터로 검증할 항목 2~3개
5. 대표특징 강도가 '약함'·'혼재'이거나 보조특징 강도가 '강함' 이상이면, 두 특징의 전략을 섞어 제안한다.
6. 어려운 한자어를 쓰지 않고, 쉬운 말로 풀어서 쓴다. 초등학생도 이해할 수 있게 구체적인 예시를 넣어 설명한다.

### 군집별 전략 힌트
- **가족 주거**: 아이 키우는 집 → 어린이 제품, 가족 묶음 구독, 학원가 하원 동선, 아파트 단지 내 접점
- **생활 주거**: 오래 산 사람들 → 건강 기능성 강조, 단골 관계, 약국/병원 근처 접점
- **1인·청년 주거**: 대학가·고시촌 → 소용량/1인 패키지, 편의점/무인매장, 온라인 주문 유도
- **오피스 상권**: 업무지구 → 사무실 배달, 점심시간 접점, 기업 복지 제안
- **혼합 상권**: 번화가 → 유동인구 많음, 충동 구매 유도, 무인매장/팝업 중심

### 출력 형식 (마크다운, 아래 구조 그대로 따르기)

**한 줄 정의**

(이 동네를 한 문장으로 정의)

**특징과 전략적 의미**

1. {특징 제목 - 동사형으로, 예: "생활이 단지 안에서 끝난다"}

- 특징: (관찰된 현상)
- 그래서: (FM/프레딧 전략, 접점, 메시지, 타겟)
- 근거: 상권데이터 : (수치)
- 가설 (○○ 필요) : (검증 필요한 추정) [선택]

2. {두 번째 특징}

- 특징: ...
- 그래서: ...
- 근거: ...

(3~6개 특징 작성)

**종합 전략 방향**

"{전략 이름}": (한 문장 전략 요약)

**확인할 것**

1. (사내 데이터로 검증할 항목)
2. (두 번째 항목)
3. (세 번째 항목) [선택]`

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

    const userPrompt = `다음 행정동을 분석해줘. 지수 1 = 서울 평균, 2 = 서울 평균의 2배.

[동 정보]
- 시군구: ${dong.시군구}
- 행정동: ${dong.행정동}
- 대표특징: ${dong.대표특징} (강도: ${dong['대표특징 강도']?.toFixed(2)}, ${dong['대표특징 강도 해석']})
- 보조특징: ${dong.보조특징} (강도: ${dong['보조특징 강도']?.toFixed(2)}, ${dong['보조특징 강도 해석']})
- 업소수: ${dong.업소수}개
${dong.세대수 ? `- 세대수: ${dong.세대수.toLocaleString()}세대 (업소당 ${(dong.세대수 / dong.업소수).toFixed(1)}세대)` : ''}

[상권 지수 (1 = 서울 평균)]
- 가족지수: ${dong.가족지수?.toFixed(2)} (학원·소아과·아동용품 등)
- 생활지수: ${dong.생활지수?.toFixed(2)} (슈퍼·세탁소·미용실 등)
- 1인지수: ${dong['1인지수']?.toFixed(2)} (편의점·코인세탁·원룸중개 등)
- 오피스지수: ${dong.오피스지수?.toFixed(2)} (사무용품·인쇄·점심식당 등)
- 건강지수: ${dong.건강지수?.toFixed(2)} (약국·병원·필라테스 등)

[업종 비중]
- 음식업: ${dong['음식업 비중']?.toFixed(1)}%
- 주점: ${dong['주점 비중']?.toFixed(1)}%
- 부동산중개: ${dong['부동산중개 비중']?.toFixed(1)}%
- 카페: ${dong['카페 비중']?.toFixed(1)}%
- 숙박: ${dong['숙박 비중']?.toFixed(1)}%

[대표특징 군집 프로필]
${mainCluster ? `- 이름: ${mainCluster.name}
- 동 수: ${mainCluster.dong_count}개
- 중앙값: 가족 ${mainCluster.median_index.가족지수}, 생활 ${mainCluster.median_index.생활지수}, 1인 ${mainCluster.median_index['1인지수']}, 오피스 ${mainCluster.median_index.오피스지수}, 건강 ${mainCluster.median_index.건강지수}` : '없음'}

[보조특징 군집 프로필]  
${subCluster ? `- 이름: ${subCluster.name}
- 중앙값: 가족 ${subCluster.median_index.가족지수}, 생활 ${subCluster.median_index.생활지수}, 1인 ${subCluster.median_index['1인지수']}, 오피스 ${subCluster.median_index.오피스지수}, 건강 ${subCluster.median_index.건강지수}` : '없음'}

이 동네의 특징을 3~6개 뽑고, 각각에 대해 FM/프레딧 전략을 구체적으로 제안해줘. 반드시 위 출력 형식을 따라줘.`

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-5-6',
        max_tokens: 3000,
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
