/**
 * Компонент состояния загрузки
 */

import { memo } from 'react'
import { Loader } from '@/components/ui/loader'

export const LoadingState = memo(function LoadingState() {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-4 ui-density-page">
      <Loader size="lg" />
    </div>
  )
})
