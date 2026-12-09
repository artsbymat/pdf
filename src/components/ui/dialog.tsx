import { useEffect, useRef, type ComponentProps } from 'react'

export function Dialog({
  className,
  onClose,
  onPointerDown,
  onClick,
  ...props
}: ComponentProps<'dialog'>) {
  const ref = useRef<HTMLDialogElement>(null)
  const startedOnBackdrop = useRef(false)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      {...props}
      ref={ref}
      data-slot="dialog-content"
      className={className}
      onPointerDown={(event) => {
        onPointerDown?.(event)
        const { left, right, top, bottom } =
          event.currentTarget.getBoundingClientRect()
        startedOnBackdrop.current =
          event.target === event.currentTarget &&
          (event.clientX < left ||
            event.clientX >= right ||
            event.clientY < top ||
            event.clientY >= bottom)
      }}
      onClick={(event) => {
        onClick?.(event)
        const startedOutside = startedOnBackdrop.current
        startedOnBackdrop.current = false
        if (
          !startedOutside ||
          event.defaultPrevented ||
          event.target !== event.currentTarget
        )
          return
        const { left, right, top, bottom } =
          event.currentTarget.getBoundingClientRect()
        if (
          event.clientX < left ||
          event.clientX >= right ||
          event.clientY < top ||
          event.clientY >= bottom
        )
          event.currentTarget.close()
      }}
      onClose={(event) => {
        if (!event.currentTarget.open) onClose?.(event)
      }}
    />
  )
}
