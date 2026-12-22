// components/Chart/ChartTemplateBar.tsx
// Minimalist chart bar: synced Symbol/Timeframe badge, auto-saved Chart Templates & Indicators, and Live Signal strip

import { useState } from 'react'
import clsx from 'clsx'
import type { ChartTemplate, Interval, StrategyResult, SymbolConfig, TVChartStyle } from '@/types'

interface Props {
  symbol: SymbolConfig
  interval: Interval
  strategy: StrategyResult | undefined
  isLoading: boolean
  templates: ChartTemplate[]
  activeTemplate: ChartTemplate
  onSelectTemplate: (id: string) => void
  onUpdateActiveTemplate: (patch: Partial<ChartTemplate>) => void
  onSaveAsNewTemplate: (name: string) => void
  onDeleteTemplate: (id: string) => void
  lastSavedAt: number
}

const STYLES: { label: string; value: TVChartStyle }[] = [
  { label: 'Candles', value: '1' },
  { label: 'Hollow', value: '9' },
  { label: 'Heikin Ashi', value: '8' },
  { label: 'Line', value: '2' },
]

const STUDY_OPTIONS = [
  { id: 'MASimple@tv-basicstudies', label: 'MA 50' },
  { id: 'StochasticRSI@tv-basicstudies', label: 'StochRSI' },
  { id: 'RSI@tv-basicstudies', label: 'RSI' },
  { id: 'MACD@tv-basicstudies', label: 'MACD' },
  { id: 'Volume@tv-basicstudies', label: 'Volume' },
]

export default function ChartTemplateBar({
  symbol,
  interval,
  strategy,
  isLoading,
  templates,
  activeTemplate,
  onSelectTemplate,
  onUpdateActiveTemplate,
  onSaveAsNewTemplate,
  onDeleteTemplate,
  lastSavedAt,
}: Props) {
  const [tplOpen, setTplOpen] = useState(false)
  const [newName, setNewName] = useState('')

  const toggleStudy = (studyId: string) => {
    const exists = activeTemplate.studies.includes(studyId)
    const next = exists
      ? activeTemplate.studies.filter(s => s !== studyId)
      : [...activeTemplate.studies, studyId]
    onUpdateActiveTemplate({ studies: next })
  }

  const isBuy = strategy?.signal?.includes('BUY')
  const isSell = strategy?.signal?.includes('SELL')
  const synced =
    !isLoading &&
    strategy &&
    (!strategy.symbol || strategy.symbol === symbol.ticker) &&
    (!strategy.interval || strategy.interval === interval)

  return (
    <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-border bg-black font-mono text-xs select-none relative flex-shrink-0">
      {/* Left: Synced Chart Status + Template Controls */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex items-center gap-1.5 px-2 py-0.5 bg-zinc-950 border border-border">
          <span
            className={clsx(
              'w-1.5 h-1.5 rounded-full',
              isLoading || !synced ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'
            )}
          />
          <span className="text-2xs font-bold text-white">
            {symbol.label} · {interval.toUpperCase()}
          </span>
          <span className="text-3xs text-zinc-500 hidden sm:inline">
            {isLoading || !synced ? 'SYNCING' : 'SYNCED'}
          </span>
        </div>

        {/* Template Popover Button */}
        <div className="relative">
          <button
            onClick={() => setTplOpen(p => !p)}
            className="flex items-center gap-1.5 px-2.5 py-0.5 bg-zinc-950 border border-border hover:border-zinc-500 text-2xs text-zinc-200 transition-colors"
            title="Manage auto-saved chart templates & indicators"
          >
            <span className="text-zinc-400">TEMPLATE:</span>
            <strong className="text-white">{activeTemplate.name}</strong>
            <span className="text-zinc-500">{tplOpen ? '▲' : '▼'}</span>
          </button>

          {tplOpen && (
            <div className="absolute left-0 top-8 w-80 bg-black border border-zinc-700 shadow-2xl z-50 p-3 space-y-3">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <span className="text-2xs font-bold text-white uppercase">Chart Templates (Auto-Saved)</span>
                <button onClick={() => setTplOpen(false)} className="text-zinc-500 hover:text-white">✕</button>
              </div>

              {/* Saved Templates List */}
              <div className="space-y-1 max-h-36 overflow-y-auto">
                {templates.map(t => (
                  <div key={t.id} className="flex items-center gap-1">
                    <button
                      onClick={() => onSelectTemplate(t.id)}
                      className={clsx(
                        'flex-1 text-left px-2 py-1 text-2xs border transition-colors',
                        t.id === activeTemplate.id
                          ? 'bg-white text-black border-white font-bold'
                          : 'bg-zinc-950 text-zinc-300 border-border hover:border-zinc-500'
                      )}
                    >
                      {t.name}
                    </button>
                    {!['default', 'clean', 'heikin', 'momentum'].includes(t.id) && (
                      <button
                        onClick={() => onDeleteTemplate(t.id)}
                        className="px-1.5 py-1 text-2xs border border-border text-zinc-500 hover:text-red-400"
                        title="Delete template"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Chart Style */}
              <div className="pt-2 border-t border-border">
                <div className="text-3xs text-zinc-400 uppercase mb-1.5">Chart Style</div>
                <div className="grid grid-cols-4 gap-1">
                  {STYLES.map(s => (
                    <button
                      key={s.value}
                      onClick={() => onUpdateActiveTemplate({ style: s.value })}
                      className={clsx(
                        'py-1 text-3xs border font-bold transition-colors',
                        activeTemplate.style === s.value
                          ? 'bg-white text-black border-white'
                          : 'bg-zinc-950 text-zinc-400 border-border hover:text-white'
                      )}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Default Indicators */}
              <div className="pt-2 border-t border-border">
                <div className="text-3xs text-zinc-400 uppercase mb-1.5">Chart Studies</div>
                <div className="flex flex-wrap gap-1">
                  {STUDY_OPTIONS.map(st => {
                    const active = activeTemplate.studies.includes(st.id)
                    return (
                      <button
                        key={st.id}
                        onClick={() => toggleStudy(st.id)}
                        className={clsx(
                          'px-2 py-1 text-3xs border font-bold transition-colors',
                          active
                            ? 'bg-white text-black border-white'
                            : 'bg-zinc-950 text-zinc-400 border-border hover:text-white'
                        )}
                      >
                        {active ? '✓ ' : '+ '}{st.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Save New Named Template */}
              <div className="pt-2 border-t border-border flex items-center gap-1.5">
                <input
                  type="text"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  placeholder="Save as new template..."
                  className="flex-1 bg-zinc-950 border border-border px-2 py-1 text-2xs text-white focus:outline-none focus:border-white"
                />
                <button
                  onClick={() => {
                    if (!newName.trim()) return
                    onSaveAsNewTemplate(newName.trim())
                    setNewName('')
                  }}
                  className="px-2 py-1 bg-white text-black text-2xs font-bold border border-white hover:bg-zinc-200"
                >
                  SAVE
                </button>
              </div>
            </div>
          )}
        </div>

        <span className="text-3xs text-zinc-500 hidden lg:inline" title={new Date(lastSavedAt).toLocaleTimeString()}>
          ✓ AUTO-SAVED
        </span>
      </div>

      {/* Right: Compact Live Prediction Pill (Synced to Chart) */}
      <div className="flex items-center gap-2 flex-shrink-0">
        {synced && strategy ? (
          <div className="flex items-center gap-2 text-2xs">
            <span
              className={clsx(
                'px-2 py-0.5 font-bold border',
                isBuy
                  ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/60'
                  : isSell
                  ? 'bg-red-950/60 text-red-300 border-red-500/60'
                  : 'bg-zinc-950 text-zinc-400 border-border'
              )}
            >
              {strategy.signal}
            </span>
            {(isBuy || isSell) && (
              <span className="text-zinc-300 hidden md:inline">
                E <strong className="text-white">{strategy.entry.toFixed(symbol.decimals)}</strong> ·
                SL <span className="text-red-400">{strategy.sl.toFixed(symbol.decimals)}</span> ·
                TP <span className="text-emerald-400">{strategy.tp.toFixed(symbol.decimals)}</span> ·
                1:{strategy.rr.toFixed(1)}
              </span>
            )}
          </div>
        ) : (
          <span className="text-2xs text-zinc-500">UPDATING SIGNAL...</span>
        )}
      </div>
    </div>
  )
}
