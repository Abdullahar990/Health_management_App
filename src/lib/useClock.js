'use client'
import { useEffect, useState } from 'react'

// Renders again as time passes, so a time that has started is not offered on a page left open.
export default function useClock() {
    const [, tick] = useState(0)
    useEffect(() => {
        const timer = setInterval(() => tick((n) => n + 1), 15_000)
        return () => clearInterval(timer)
    }, [])
}
