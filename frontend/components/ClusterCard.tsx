'use client'

import { Cluster, CLUSTER_COLORS } from '@/types'

interface Props {
  cluster: Cluster
}

const CLUSTER_DETAILS: Record<string, { description: string, target: string, strategy: string }> = {
  '가족 주거': {
    description: '아이를 키우는 가정이 많은 아파트 단지 중심 지역. 학원, 소아과, 아동용품점 비중이 서울 평균보다 높습니다.',
    target: '어린이 음료, 가족 묶음 구독, 아파트 단지 내 접점',
    strategy: '학원가 하원 동선, 아파트 단지 게시판, 입주민 커뮤니티 활용'
  },
  '생활 주거': {
    description: '오래 거주한 주민이 많은 성숙한 주거지역. 슈퍼, 세탁소, 미용실 등 생활밀착형 가게가 많습니다.',
    target: '건강 기능성 제품, 중장년 타겟, 단골 관계 형성',
    strategy: '동네 슈퍼/약국 사장님과 협력, 정기 방문으로 신뢰 구축'
  },
  '1인·청년 주거': {
    description: '대학가, 고시촌, 원룸 밀집 지역. 편의점, 코인세탁소, 원룸중개소가 많습니다.',
    target: '소용량/1인 패키지, 간편식, 온라인 주문 유도',
    strategy: '무인매장/편의점 입점, SNS 마케팅, 배달 중심'
  },
  '오피스 상권': {
    description: '사무실과 업무시설이 밀집한 지역. 점심 식당, 카페, 인쇄소 등 직장인 대상 업종이 많습니다.',
    target: '사무실 정기배달, 기업 복지 제안, 점심시간 접점',
    strategy: 'B2B 영업, 오피스 빌딩 관리실 협력, 구독 할인 제안'
  },
  '혼합 상권': {
    description: '주거와 상업이 섞인 번화가. 음식점, 주점, 카페 등 유동인구 대상 업종이 발달했습니다.',
    target: '충동 구매 유도, 무인매장/팝업, 짧은 체험 제공',
    strategy: '유동인구 많은 시간대 집중, 시식/샘플링, 무인매장'
  }
}

function ClusterBarChart({ cluster, color }: { cluster: Cluster, color: string }) {
  const items = [
    { label: '가족', value: cluster.median_index?.가족지수 || 0 },
    { label: '생활', value: cluster.median_index?.생활지수 || 0 },
    { label: '1인', value: cluster.median_index?.['1인지수'] || 0 },
    { label: '오피스', value: cluster.median_index?.오피스지수 || 0 },
    { label: '건강', value: cluster.median_index?.건강지수 || 0 }
  ]
  const maxValue = Math.max(...items.map(i => i.value), 2)

  return (
    <div className="space-y-1">
      {items.map(item => (
        <div key={item.label} className="flex items-center gap-2">
          <span className="text-[10px] text-gray-500 w-10">{item.label}</span>
          <div className="flex-1 h-3 bg-gray-100 rounded overflow-hidden relative">
            <div className="absolute left-[40%] top-0 bottom-0 w-px bg-orange-300" title="서울 평균" />
            <div 
              className="h-full rounded" 
              style={{ width: `${(item.value / maxValue) * 100}%`, backgroundColor: color }}
            />
          </div>
          <span className="text-[10px] text-gray-600 w-6 text-right">{item.value.toFixed(1)}</span>
        </div>
      ))}
    </div>
  )
}

export default function ClusterCard({ cluster }: Props) {
  const color = CLUSTER_COLORS[cluster.name] || '#607D8B'
  const details = CLUSTER_DETAILS[cluster.name] || { description: '', target: '', strategy: '' }

  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow">
      <div className="p-3" style={{ borderTop: `4px solid ${color}` }}>
        <div className="flex items-start justify-between mb-2">
          <h3 className="text-base font-bold text-gray-900">{cluster.name}</h3>
          <span className="px-2 py-0.5 text-xs font-semibold rounded-full text-white" style={{ backgroundColor: color }}>
            {cluster.dong_count}개 동
          </span>
        </div>

        <p className="text-xs text-gray-600 mb-3 leading-relaxed">{details.description}</p>

        <ClusterBarChart cluster={cluster} color={color} />

        <div className="mt-3 grid grid-cols-2 gap-1.5 text-[10px]">
          <div className="bg-gray-50 rounded p-1.5">
            <p className="text-gray-400">업소 수</p>
            <p className="font-semibold text-gray-700">{cluster.store_sum.toLocaleString()}개</p>
          </div>
          <div className="bg-gray-50 rounded p-1.5">
            <p className="text-gray-400">동당 업소</p>
            <p className="font-semibold text-gray-700">{Math.round(cluster.median_stores_per_dong).toLocaleString()}개</p>
          </div>
        </div>

        <div className="mt-2 p-2 bg-blue-50 rounded text-[10px]">
          <p className="text-blue-700 font-semibold mb-0.5">타겟</p>
          <p className="text-gray-600">{details.target}</p>
        </div>

        <div className="mt-1.5 text-[10px]">
          <p className="text-gray-400 mb-0.5">대표 동</p>
          <p className="text-gray-600">{cluster.top_dongs.slice(0, 3).join(', ')}</p>
        </div>
      </div>
    </div>
  )
}
