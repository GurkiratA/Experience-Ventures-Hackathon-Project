import type { LucideIcon } from 'lucide-react'
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'

export type ButtonVariant = 'primary' | 'secondary' | 'quiet'
/** mother: 56px tap height, text-lead (default). compact: nurse laptop, 40px, text-body. */
export type ButtonSize = 'mother' | 'compact'

interface ButtonOwnProps {
  variant?: ButtonVariant
  size?: ButtonSize
  /** Optional leading lucide icon (decorative). */
  icon?: LucideIcon
  fullWidth?: boolean
  className?: string
  children: ReactNode
}

export type ButtonAsButtonProps = ButtonOwnProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof ButtonOwnProps> & { href?: undefined }
export type ButtonAsLinkProps = ButtonOwnProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, keyof ButtonOwnProps> & { href: string }
/** Pass `href` to render a link styled as a button; otherwise a <button type="button">. */
export type ButtonProps = ButtonAsButtonProps | ButtonAsLinkProps

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary',
  secondary: 'bg-card text-ink border border-line',
  quiet: 'bg-transparent text-ink underline-offset-4 hover:underline',
}

const sizes: Record<ButtonSize, string> = {
  mother: 'min-h-tap px-6 text-lead gap-3',
  compact: 'min-h-10 px-4 text-body gap-2',
}

const iconSizes: Record<ButtonSize, number> = { mother: 22, compact: 18 }

function buttonClasses(variant: ButtonVariant, size: ButtonSize, fullWidth: boolean, className?: string) {
  return cx(
    'inline-flex items-center justify-center rounded-button font-body font-semibold no-underline',
    'transition-[filter] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60',
    variants[variant],
    sizes[size],
    fullWidth && 'w-full',
    className,
  )
}

export function Button(props: ButtonProps) {
  const { variant = 'primary', size = 'mother', icon: Icon, fullWidth = false, className, children, ...rest } = props
  const classes = buttonClasses(variant, size, fullWidth, className)
  const content = (
    <>
      {Icon && <Icon aria-hidden="true" size={iconSizes[size]} className="shrink-0" />}
      <span>{children}</span>
    </>
  )
  if (rest.href !== undefined) {
    const anchorProps = rest as AnchorHTMLAttributes<HTMLAnchorElement>
    return (
      <a {...anchorProps} className={classes}>
        {content}
      </a>
    )
  }
  const buttonProps = rest as ButtonHTMLAttributes<HTMLButtonElement>
  return (
    <button type="button" {...buttonProps} className={classes}>
      {content}
    </button>
  )
}
