'use client'
import { createContext, useContext, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ask, plain, supabase } from './supabase'
import { isoDay } from './slots'

const SessionContext = createContext(null)
export const useSession = () => useContext(SessionContext)

export function SessionProvider({ children }) {
    const router = useRouter()
    const [loading, setLoading] = useState(true)
    const [session, setSession] = useState(null)
    const [asleep, setAsleep] = useState(false)
    // True from "Start demo" until the clinic exists, so nobody reads a clinic that is still being built.
    const [starting, setStarting] = useState(false)

    const signOut = async () => {
        await ask(supabase.auth.signOut({ scope: 'local' }))
        setSession(null)
        setStarting(false)
    }

    useEffect(() => {
        const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next))
        const check = async () => {
            let result = await ask(supabase.auth.getSession())
            if (!result.down && result.data?.session) {
                const user = await ask(supabase.auth.getUser())
                if (user.down) result = user
                else if (user.error) {
                    // The demo account was deleted (after 24 hours).
                    await ask(supabase.auth.signOut({ scope: 'local' }))
                    router.replace('/auth/register')
                }
            }
            if (result.down) setAsleep(true)
            setLoading(false)
        }
        check()
        return () => data.subscription.unsubscribe()
    }, [router])

    // Returns an error message, or '' when the visitor can go on (live or sample data).
    const start = async (name) => {
        // One time budget for both calls, so sample data appears within 8 seconds.
        const deadline = Date.now() + 7500
        setStarting(true)
        let result = session ? {} : await ask(supabase.auth.signInAnonymously(), 7500)
        if (!result.error) {
            result = await ask(supabase.rpc('start_demo', { p_name: name, p_today: isoDay() }), deadline - Date.now())
        }
        if (result.down) setAsleep(true)
        else if (result.error?.status === 429) return 'Too many demos were started from your network. Try again in an hour.'
        else if (result.error) return plain(result.error)
        else setStarting(false)
        return ''
    }

    return (
        <SessionContext.Provider value={{ loading, session, asleep, setAsleep, starting, start, signOut }}>
            {children}
        </SessionContext.Provider>
    )
}
