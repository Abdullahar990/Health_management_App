'use client'
import { useState } from 'react'
import { dayParts, days, longDay, shortDay, slotStates } from '@/lib/booking'
import { dateLimits } from '@/lib/slots'
import useClock from '@/lib/useClock'

const WHY = { taken: 'Taken', passed: 'Passed', current: 'Yours now' }

const firstOpen = (appointments, doctor, own) =>
    days().find((d) => slotStates(appointments, doctor, d, new Date(), own).some((s) => s.state === 'free')) ?? days()[0]

// Day, then half-hour slot. `value` is { date, time }; time is '' until chosen.
export function useSlot(appointments, doctor, own) {
    useClock()
    const [value, setValue] = useState(() => ({ date: firstOpen(appointments, doctor, own), time: '' }))
    // A time that was taken meanwhile is no longer chosen.
    const free = value.time && slotStates(appointments, doctor, value.date, new Date(), own).some((s) => s.time === value.time && s.state === 'free')
    return [{ date: value.date, time: free ? value.time : '' }, setValue]
}

export default function SlotPicker({ appointments, doctor, own, value, onChange }) {
    const { min, max } = dateLimits()
    const strip = days()
    const inRange = value.date >= min && value.date <= max
    const slots = inRange ? slotStates(appointments, doctor, value.date, new Date(), own) : []
    const none = inRange && !slots.some((s) => s.state === 'free')

    return (
        <>
            <fieldset>
                <legend>Day</legend>
                <div className="days-box"><div className="days">
                    {strip.map((date) => {
                        const p = dayParts(date)
                        return (
                            <label key={date} className="day">
                                <input type="radio" name="day" checked={value.date === date} onChange={() => onChange({ date, time: '' })} aria-label={longDay(date)} />
                                <span aria-hidden="true"><small>{p.weekday.slice(0, 3)}</small><b>{p.day}</b><small>{p.month.slice(0, 3)}</small></span>
                            </label>
                        )
                    })}
                </div></div>
                <label className="later">Or a later day
                    <input type="date" min={min} max={max} value={value.date} onChange={(e) => e.target.value && onChange({ date: e.target.value, time: '' })} />
                </label>
            </fieldset>
            {!inRange && <p className="problem" role="alert">Choose a day from {shortDay(min)} to {shortDay(max)} {max.slice(0, 4)}.</p>}
            {none && <p role="status">No time is free on {longDay(value.date)}. Choose another day.</p>}
            {[['Morning', (t) => t < '12:00'], ['Afternoon', (t) => t >= '12:00']].map(([title, part]) => slots.length > 0 && (
                <fieldset key={title}>
                    <legend>{title}</legend>
                    <div className="slots">
                        {slots.filter((s) => part(s.time)).map(({ time, state }) => (
                            <label key={time} className="slot">
                                <input type="radio" name="time" disabled={state !== 'free'} checked={value.time === time} onChange={() => onChange({ date: value.date, time })} />
                                <span>{time}{WHY[state] && <small>{WHY[state]}</small>}</span>
                            </label>
                        ))}
                    </div>
                </fieldset>
            ))}
        </>
    )
}

export function Choice({ name, legend, options, value, onChange }) {
    return (
        <fieldset>
            <legend>{legend}</legend>
            <div className="chips">
                {options.map((option) => (
                    <label key={option} className="chip">
                        <input type="radio" name={name} checked={value === option} onChange={() => onChange(option)} />
                        <span>{option}</span>
                    </label>
                ))}
            </div>
        </fieldset>
    )
}
