import type { ReactNode } from 'react'
import { cx } from '@/ui'

/** Phone-width column on the calm ground; every mother screen sits in one. */
export function MotherFrame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="flex min-h-dvh justify-center bg-ground font-body text-ink">
      <div className={cx('relative flex min-h-dvh w-full max-w-[430px] flex-col', className)}>{children}</div>
    </div>
  )
}
