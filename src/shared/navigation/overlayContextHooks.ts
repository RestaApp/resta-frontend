import { createContext, useContext } from 'react'
import type { DetailOverlay } from './detailPaths'

export interface DetailOverlayContextValue {
  overlay: DetailOverlay | null
  /** True when overlay was opened by deep link, not by a feature page. */
  isDeepLinked: boolean
  openShiftDetail: (id: number) => void
  /** Открывает детали из глобального UI, где нет локального renderer страницы. */
  openGlobalShiftDetail: (id: number) => void
  openVacancyDetail: (id: number) => void
  openUserProfile: (id: number) => void
  /** Открывает профиль из глобального UI, где нет локального renderer страницы. */
  openGlobalUserProfile: (id: number) => void
  closeOverlay: () => void
  replaceOverlayWithPath: (path: string) => void
  setOverlay: (overlay: DetailOverlay | null) => void
}

export const DetailOverlayContext = createContext<DetailOverlayContextValue | null>(null)

interface DetailOverlayApi extends Omit<DetailOverlayContextValue, 'setOverlay'> {
  /**
   * Детали, которые рисует сама страница. Открытые по ссылке, из уведомления или
   * переходом по истории рисует общий `DetailOverlayRenderer` — странице они не видны,
   * иначе одна и та же шторка монтируется дважды.
   */
  pageOverlay: DetailOverlay | null
}

export function useDetailOverlay(): DetailOverlayApi {
  const ctx = useContext(DetailOverlayContext)
  if (!ctx) throw new Error('useDetailOverlay must be used within DetailOverlayProvider')
  return {
    overlay: ctx.overlay,
    pageOverlay: ctx.isDeepLinked ? null : ctx.overlay,
    isDeepLinked: ctx.isDeepLinked,
    openShiftDetail: ctx.openShiftDetail,
    openGlobalShiftDetail: ctx.openGlobalShiftDetail,
    openVacancyDetail: ctx.openVacancyDetail,
    openUserProfile: ctx.openUserProfile,
    openGlobalUserProfile: ctx.openGlobalUserProfile,
    closeOverlay: ctx.closeOverlay,
    replaceOverlayWithPath: ctx.replaceOverlayWithPath,
  }
}

export function useDetailOverlayInternal(): DetailOverlayContextValue {
  const ctx = useContext(DetailOverlayContext)
  if (!ctx) throw new Error('useDetailOverlayInternal must be used within DetailOverlayProvider')
  return ctx
}
