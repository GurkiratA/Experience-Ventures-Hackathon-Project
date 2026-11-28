import type { HTMLAttributes, ReactNode } from 'react'
import { useId } from 'react'
import { cx } from './cx'

export interface CardProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** Optional heading, sentence case. Rendered as an h2 and used as the section's name. */
  title?: ReactNode
  children?: ReactNode
  className?: string
}

/** White rounded card with a soft plum shadow and roomy 24px padding. */
export function Card({ title, children, className, ...rest }: CardProps) {
  const titleId = useId()
  return (
    <section
      aria-labelledby={title ? titleId : undefined}
      {...rest}
      className={cx('rounded-card bg-card p-6 text-ink shadow-soft', className)}
    >
      {title && (
        <h2 id={titleId} className="mb-4 font-heading text-heading text-ink">
          {title}
        </h2>
      )}
      {children}
    </section>
  )
}
