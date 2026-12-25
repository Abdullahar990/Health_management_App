'use client'
import { useLayoutEffect, useRef } from 'react'

// The kit's glass segmented control; the thumb is measured, so labels can have any length.
export default function Segmented({ label, items, value, onChange }) {
    const ref = useRef(null)
    useLayoutEffect(() => {
        const group = ref.current
        const scroller = group.parentElement
        // Fades the edge while there are more choices to scroll to.
        const more = () => scroller.toggleAttribute('data-more', scroller.scrollWidth - scroller.scrollLeft > scroller.clientWidth + 1)
        const place = () => {
            more()
            const on = group.querySelector('[aria-pressed="true"]')
            group.style.setProperty('--x', `${on?.offsetLeft ?? 0}px`)
            group.style.setProperty('--w', `${on?.offsetWidth ?? 0}px`)
        }
        place()
        const watcher = new ResizeObserver(place)
        watcher.observe(group)
        watcher.observe(scroller)
        scroller.addEventListener('scroll', more, { passive: true })
        // The sliding thumb counts as content until it arrives, so measure again then.
        group.addEventListener('transitionend', more)
        return () => {
            watcher.disconnect()
            scroller.removeEventListener('scroll', more)
            group.removeEventListener('transitionend', more)
        }
    })
    return (
        <div className="segmented-shell glass" data-refract>
            <div className="segmented-scroll">
                <div ref={ref} className="segmented" role="group" aria-label={label}>
                    <span className="thumb" aria-hidden="true" />
                    {items.map(([key, text]) => (
                        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>{text}</button>
                    ))}
                </div>
            </div>
        </div>
    )
}
