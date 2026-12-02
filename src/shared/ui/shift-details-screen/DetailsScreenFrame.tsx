import type { ReactNode } from 'react'
import { DrawerBody } from '@/components/ui/drawer'
import { DrawerTitleBar } from '@/components/ui/drawer-title-bar'

interface DetailsScreenFrameProps {
  title: ReactNode
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}

/** Наполнение шторки деталей: шапка с крестиком, прокручиваемое тело, футер действий. */
export function DetailsScreenFrame({ title, onClose, children, footer }: DetailsScreenFrameProps) {
  return (
    <>
      <DrawerTitleBar title={title} onClose={onClose} />
      <DrawerBody className="ui-density-stack">{children}</DrawerBody>
      {footer}
    </>
  )
}
