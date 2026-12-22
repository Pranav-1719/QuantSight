// components/Layout/Header.tsx — Minimalist Terminal Header with Bullseye Logo & Custom Ticker Search

import { useState } from 'react'
import clsx from 'clsx'
import type { LivePrice, SymbolConfig, Interval } from '@/types'
import { SYMBOLS, INTERVALS } from '@/types'
import { fmtPrice, fmtChange, fmtPct } from '@/utils/chartUtils'
import BrandLogo from '@/components/Layout/BrandLogo'

interface HeaderProps {
  symbol: SymbolConfig
  customSymbols?: SymbolConfig[]
  livePrice: LivePrice | null
  interval: Interval
  onSymbol: (s: SymbolConfig) => void
  onInterval: (i: Interval) => void
  onRefresh: () => void
  isLoading?: boolean
  decimals?: number
  view: 'terminal' | 'journal'
  onView: (v: 'terminal' | 'journal') => void
  openTradesCount?: number
}

const CATEGORIES = ['Forex', 'India', 'Commodity', 'Crypto', 'Custom']

export default function Header({
  symbol,
  customSymbols = [],
  livePrice,
  interval,
  onSymbol,
  onInterval,
  onRefresh,
  isLoading,
  decimals = 5,
  view,
  onView,
  openTradesCount = 0,
}: HeaderProps) {
  const [open, setOpen] = useState(false)
  const [cat, setCat] = useState<string>('Forex')
  const [tickerInput, setTickerInput] = useState('')

  const price = livePrice?.price ?? 0
  const change = livePrice?.change ?? 0
  const changePct = livePrice?.change_pct ?? 0

  const allSymbols = [...SYMBOLS, ...customSymbols]

  const handleCustomTickerSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const raw = tickerInput.trim().toUpperCase()
    if (!raw) return
    const existing = allSymbols.find(s => s.ticker.toUpperCase() === raw)
    if (existing) {
      onSymbol(existing)
    } else {
      const dec = raw.endsWith('=X') && !raw.includes('JPY') ? 5 : raw.includes('JPY') ? 3 : 2
      onSymbol({
        label: raw.replace('.NS', '').replace('=X', ''),
        ticker: raw,
        category: 'Custom',
        decimals: dec,
      })
    }
    setTickerInput('')
    setOpen(false)
  }

  return (
    <div className="flex items-center gap-0 h-11 border-b border-border flex-shrink-0 relative z-50 bg-black font-mono text-sm select-none">
      {/* Brand with Gunsight / Bullseye Emblem */}
      <div className="flex items-center gap-2.5 px-3.5 h-full border-r border-border">
        <BrandLogo size={22} />
        <span className="font-black text-sm tracking-widest text-white">QUANTSIGHT</span>
      </div>

      {/* Navigation: Terminal / Journal */}
      <div className="flex items-center h-full border-r border-border">
        <button
          onClick={() => onView('terminal')}
          className={clsx(
            'px-4 h-full text-xs font-bold uppercase tracking-wider transition-colors border-r border-border',
            view === 'terminal'
              ? 'bg-white text-black'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-950'
          )}
        >
          TERMINAL
        </button>
        <button
          onClick={() => onView('journal')}
          className={clsx(
            'px-4 h-full text-xs font-bold uppercase tracking-wider transition-colors flex items-center gap-2',
            view === 'journal'
              ? 'bg-white text-black'
              : 'text-zinc-400 hover:text-white hover:bg-zinc-950'
          )}
        >
          <span>JOURNAL</span>
          {openTradesCount > 0 && (
            <span
              className={clsx(
                'px-1.5 py-0.2 text-2xs font-bold',
                view === 'journal' ? 'bg-black text-white' : 'bg-zinc-800 text-white'
              )}
            >
              {openTradesCount}
            </span>
          )}
        </button>
      </div>

      {/* Symbol Selector + Custom Ticker Search */}
      <div className="relative h-full">
        <button
          onClick={() => setOpen(!open)}
          className="flex items-center gap-2.5 px-3.5 h-full border-r border-border hover:bg-zinc-950 transition-colors"
        >
          <div>
            <div className="font-black text-white text-sm leading-tight">{symbol.label}</div>
            <div className="text-3xs text-zinc-400 text-left font-bold">{symbol.ticker}</div>
          </div>
          <span className="text-zinc-400 text-xs font-bold">{open ? '▲' : '▼'}</span>
        </button>

        {open && (
          <div className="absolute top-11 left-0 w-80 shadow-2xl z-50 bg-black border border-zinc-700">
            {/* Custom Ticker Search */}
            <form onSubmit={handleCustomTickerSubmit} className="p-2 border-b border-border bg-zinc-950 flex gap-1.5">
              <input
                type="text"
                value={tickerInput}
                onChange={e => setTickerInput(e.target.value)}
                placeholder="Any ticker (e.g. AAPL, NVDA, BTC-USD)..."
                className="flex-1 bg-black border border-border px-2 py-1 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
              />
              <button
                type="submit"
                className="px-2.5 py-1 bg-white text-black text-2xs font-bold border border-white hover:bg-zinc-200"
              >
                LOAD
              </button>
            </form>

            {/* Category tabs */}
            <div className="flex border-b border-border bg-zinc-950">
              {CATEGORIES.map(c => (
                <button
                  key={c}
                  onClick={() => setCat(c)}
                  className={clsx(
                    'flex-1 py-1.5 text-3xs uppercase tracking-wider transition-colors',
                    cat === c ? 'bg-white text-black font-bold' : 'text-zinc-400 hover:text-white'
                  )}
                >
                  {c}
                </button>
              ))}
            </div>

            {/* Symbol list */}
            <div className="max-h-64 overflow-y-auto divide-y divide-zinc-900">
              {allSymbols.filter(s => s.category === cat).length === 0 ? (
                <div className="p-3 text-2xs text-zinc-500 text-center">
                  Enter any Yahoo/TradingView ticker above to load and save it here.
                </div>
              ) : (
                allSymbols
                  .filter(s => s.category === cat)
                  .map(s => (
                    <button
                      key={s.ticker}
                      onClick={() => {
                        onSymbol(s)
                        setOpen(false)
                      }}
                      className={clsx(
                        'w-full text-left px-3.5 py-2 flex items-center justify-between hover:bg-zinc-900 transition-colors',
                        symbol.ticker === s.ticker && 'bg-zinc-900 text-white font-bold'
                      )}
                    >
                      <span className="text-white text-xs">{s.label}</span>
                      <span className="text-2xs text-zinc-500">{s.ticker}</span>
                    </button>
                  ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Live price quote */}
      <div className="flex items-center gap-3 px-3.5 h-full border-r border-border">
        <div>
          <div className="font-black text-base text-white tracking-wider leading-tight">
            {price > 0 ? fmtPrice(price, decimals) : '—'}
          </div>
          <div className="flex items-center gap-1.5 text-2xs text-zinc-400 font-bold">
            <span>{change !== 0 ? fmtChange(change, decimals) : '0.00'}</span>
            <span>({changePct !== 0 ? fmtPct(changePct) : '0.00%'})</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-3xs text-zinc-400 font-bold">LIVE</span>
        </div>
      </div>

      {/* Single Master Interval Selector */}
      {view === 'terminal' && (
        <div className="flex items-center h-full border-r border-border px-2 gap-1">
          {INTERVALS.map(iv => (
            <button
              key={iv.value}
              onClick={() => onInterval(iv.value)}
              className={clsx(
                'px-2.5 py-1 text-xs font-bold transition-colors border',
                interval === iv.value
                  ? 'bg-white text-black border-white'
                  : 'text-zinc-400 border-transparent hover:text-white'
              )}
            >
              {iv.label}
            </button>
          ))}
        </div>
      )}

      {/* Right actions */}
      <div className="ml-auto flex items-center h-full px-3 gap-2">
        {isLoading && (
          <div className="flex items-center gap-1.5 text-2xs text-zinc-400">
            <div className="w-1.5 h-1.5 bg-white animate-ping" />
            <span>SYNCING</span>
          </div>
        )}
        <button
          onClick={onRefresh}
          className="px-2.5 py-1 text-2xs border border-border text-zinc-400 hover:text-white hover:border-zinc-500 transition-colors"
        >
          ↺ SYNC
        </button>
      </div>

      {open && <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />}
    </div>
  )
}
