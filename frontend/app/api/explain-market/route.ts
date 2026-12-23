import { NextRequest, NextResponse } from 'next/server'
import https from 'https'

interface Market {
  mrktNm: string
  mrktType: string
  rdnmadr: string
  lnmadr: string
  mrktEstblCycle: string
  latitude: string
  longitude: string
  storNumber: string
  trtmntPrdlst: string
  pblicToiletYn: string
  prkplceYn: string
  estblYear: string
  phoneNumber: string
}

function callClaude(apiKey: string, body: object): Promise<{ content: Array<{ type: string; text?: string }>; stop_reason: string }> {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body)
    const req = https.request({
      hostname: 'api.anthropic.com',
      path: '/v1/messages',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Length': Buffer.byteLength(data, 'utf8')
      }
    }, res => {
      let responseData = ''
      res.on('data', chunk => responseData += chunk)
      res.on('end', () => {
        try {
          const json = JSON.parse(responseData)
          if (json.error) reject(new Error(json.error.message || 'API error'))
          else resolve(json)
        } catch (e) { reject(e) }
      })
    })
    req.on('error', reject)
    req.write(data, 'utf8')
    req.end()
  })
}

const cache: Record<string, string> = {}

export async function POST(request: NextRequest) {
  const apiKey = process.env.CLAUDE_API_KEY || process.env.ANTHROPIC_API_KEY
  if (!apiKey) return NextResponse.json({ error: 'API 키가 설정되지 않았습니다' }, { status: 500 })

  try {
    const body = await request.json()
    const market: Market = body.market
    if (!market?.mrktNm) return NextResponse.json({ error: '시장 정보가 없습니다' }, { status: 400 })

    const cacheKey = market.mrktNm
    if (cache[cacheKey]) {
      return NextResponse.json({ explanation: cache[cacheKey], cached: true })
    }

    const MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-5-6'

    const system = `You analyze traditional markets in Korea for HY (Korean Yakult) FM sales strategy.
HY sells fermented milk and health drinks via subscription. FM (Fresh Manager) delivers door-to-door.

Traditional markets are excellent locations for FM because:
- High foot traffic of local residents
- Regular customers who visit frequently
- Opportunity to build personal relationships
- Older demographics who prefer health products

IMPORTANT: 
- Do NOT use any emojis or special Unicode characters in the output. Use only standard Korean text and punctuation.
- Write concise, actionable insights.

Write analysis in Korean with EXACTLY this format:

**한 줄 정의**: (1-2 sentence summary of this market's characteristics and potential)

**특징과 전략**

1. **(Feature title - plain text only)**
   - 설명: (2-3 sentences explaining this market characteristic)
   - 전략 Tip: (Specific advice for HY FM - when to visit, what products to recommend, how to approach)
   - 상권데이터: (Cite specific data from the market info)

2. **(Next feature)**
   - 설명: (explanation)
   - 전략 Tip: (strategy)
   - 상권데이터: (data)

(Write 3-4 features total based on the market data provided)`

    const marketInfo = `
시장명: ${market.mrktNm}
시장유형: ${market.mrktType}
주소: ${market.rdnmadr}
개설주기: ${market.mrktEstblCycle || '정보없음'}
점포수: ${market.storNumber || '정보없음'}개
취급품목: ${market.trtmntPrdlst || '정보없음'}
개설연도: ${market.estblYear || '정보없음'}년
주차장: ${market.prkplceYn === 'Y' ? '있음' : '없음'}
화장실: ${market.pblicToiletYn === 'Y' ? '있음' : '없음'}
`

    const user = `다음 전통시장을 분석해주세요:\n${marketInfo}`

    const response = await callClaude(apiKey, {
      model: MODEL,
      max_tokens: 2048,
      system,
      messages: [{ role: 'user', content: user }]
    })

    let resultText = ''
    for (const block of response.content) {
      if (block.type === 'text' && block.text) {
        resultText = block.text
      }
    }

    cache[cacheKey] = resultText
    return NextResponse.json({ explanation: resultText, cached: false })
  } catch (e) {
    console.error('Error:', e)
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Error' }, { status: 500 })
  }
}
