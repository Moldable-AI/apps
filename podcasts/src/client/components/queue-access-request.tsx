import { useEffect, useRef } from 'react'
import { useIsMoldableMobileWeb } from '@moldable-ai/ui'

/** Reserve space for host-owned controls; the app cannot approve its own access. */
export function QueueAccessRequest({ requestId }: { requestId: string }) {
  const mobile = useIsMoldableMobileWeb()
  const slot = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const message = { type: 'moldable:review-agent-access', requestId }
    if (mobile) {
      window.parent.postMessage(message, '*')
      return
    }
    let previous = ''
    const update = () => {
      const rect = slot.current?.getBoundingClientRect()
      if (!rect || !rect.width || !rect.height) return
      let visible = rect.top >= 0 && rect.bottom <= window.innerHeight
      for (
        let parent = slot.current?.parentElement;
        parent;
        parent = parent.parentElement
      ) {
        const style = window.getComputedStyle(parent)
        if (/(auto|scroll|hidden)/.test(style.overflowY)) {
          const clip = parent.getBoundingClientRect()
          if (rect.top < clip.top || rect.bottom > clip.bottom) visible = false
        }
      }
      if (!visible) {
        if (previous !== 'hidden')
          window.parent.postMessage({ ...message, anchor: null }, '*')
        previous = 'hidden'
        return
      }
      const anchor = {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
      }
      const key = JSON.stringify(anchor)
      if (key === previous) return
      previous = key
      window.parent.postMessage({ ...message, anchor }, '*')
    }
    update()
    // Includes popover animation, scrolling, resizing and repositioning.
    const timer = window.setInterval(update, 200)
    return () => {
      window.clearInterval(timer)
      window.parent.postMessage({ ...message, anchor: null }, '*')
    }
  }, [mobile, requestId])
  return (
    <div
      ref={slot}
      style={mobile ? undefined : { height: 224 }}
      aria-label="Access request"
    >
      <p className="queue-stage">Waiting for your permission</p>
    </div>
  )
}
