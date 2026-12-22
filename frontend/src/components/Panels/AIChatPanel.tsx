// components/Panels/AIChatPanel.tsx
// Per-User API-Key AI Trading Assistant — synced with live chart, prediction, MTF, and macro news

import { useState, useRef, useEffect } from 'react'
import clsx from 'clsx'
import type {
  AIChatConfig,
  AIChatMessage,
  AIChatProvider,
  LivePrice,
  MTFResult,
  NewsItem,
  StrategyResult,
  SymbolConfig,
  Interval,
} from '@/types'
import { sendAIChat } from '@/api/client'
import { loadAIConfig, loadAIMessages, saveAIConfig, saveAIMessages } from '@/utils/persistence'

interface Props {
  symbol: SymbolConfig
  interval: Interval
  livePrice: LivePrice | null
  strategy: StrategyResult | undefined
  mtf: MTFResult | undefined
  news: NewsItem[] | undefined
}

const PROVIDERS: { id: AIChatProvider; label: string; defaultModel: string; placeholder: string }[] = [
  { id: 'gemini', label: 'Google Gemini', defaultModel: 'gemini-2.5-flash', placeholder: 'AIza...' },
  { id: 'openai', label: 'OpenAI', defaultModel: 'gpt-4o-mini', placeholder: 'sk-...' },
  { id: 'groq', label: 'Groq (Fast)', defaultModel: 'llama-3.3-70b-versatile', placeholder: 'gsk_...' },
  { id: 'openrouter', label: 'OpenRouter', defaultModel: 'openai/gpt-4o-mini', placeholder: 'sk-or-...' },
  { id: 'anthropic', label: 'Anthropic Claude', defaultModel: 'claude-3-5-sonnet-latest', placeholder: 'sk-ant-...' },
  { id: 'custom', label: 'Custom (OpenAI API)', defaultModel: 'gpt-4o-mini', placeholder: 'Your API key' },
]

const QUICK_PROMPTS = [
  'Analyze the current chart setup and prediction',
  'Is Entry, SL, and TP well placed right now?',
  'Check MTF alignment and macro news risks',
  'What confirmation should I wait for next?',
]

export default function AIChatPanel({
  symbol,
  interval,
  livePrice,
  strategy,
  mtf,
  news,
}: Props) {
  const [config, setConfig] = useState<AIChatConfig>(() => loadAIConfig())
  const [messages, setMessages] = useState<AIChatMessage[]>(() => loadAIMessages())
  const [showSettings, setShowSettings] = useState<boolean>(() => !loadAIConfig().apiKey)
  const [showKey, setShowKey] = useState(false)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    saveAIConfig(config)
  }, [config])

  useEffect(() => {
    saveAIMessages(messages)
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleProviderChange = (prov: AIChatProvider) => {
    const info = PROVIDERS.find(p => p.id === prov)
    setConfig(prev => ({
      ...prev,
      provider: prov,
      model: info?.defaultModel || prev.model,
    }))
  }

  const buildContext = (): Record<string, unknown> => ({
    symbol: symbol.ticker,
    label: symbol.label,
    interval,
    live_price: livePrice?.price ?? strategy?.entry ?? null,
    change_pct: livePrice?.change_pct ?? null,
    signal: strategy?.signal ?? 'LOADING',
    entry: strategy?.entry ?? null,
    sl: strategy?.sl ?? null,
    tp: strategy?.tp ?? null,
    rr: strategy?.rr ?? null,
    ema50: strategy?.ema50 ?? null,
    stoch_k: strategy?.stoch_k ?? null,
    stoch_d: strategy?.stoch_d ?? null,
    stoch_state: strategy?.stoch_state ?? null,
    atr: strategy?.atr ?? null,
    ha_pattern: strategy?.ha_pattern?.pattern ?? null,
    ai_verdict: strategy?.ai_confirmation?.verdict ?? null,
    ai_confidence: strategy?.ai_confirmation?.confidence ?? null,
    setup: strategy?.setup ?? [],
    mtf_bias: mtf?.overall?.bias ?? null,
    mtf_daily: mtf?.overall?.daily_bias ?? null,
    mtf_h4: mtf?.overall?.h4_bias ?? null,
    mtf_h1: mtf?.h1?.signal ?? null,
    mtf_m15: mtf?.m15?.signal ?? null,
    top_news: (news ?? []).slice(0, 4).map(n => ({
      title: n.title,
      impact: n.impact,
      actual: n.actual,
      forecast: n.forecast,
      previous: n.previous,
    })),
  })

  const handleSend = async (promptText?: string) => {
    const text = (promptText ?? input).trim()
    if (!text || sending) return
    if (!config.apiKey.trim()) {
      setShowSettings(true)
      setError('Add your own API key first to start chatting.')
      return
    }

    setError(null)
    if (!promptText) setInput('')

    const userMsg: AIChatMessage = {
      id: `${Date.now()}-u`,
      role: 'user',
      content: text,
      timestamp: Date.now(),
    }
    const nextHistory = [...messages, userMsg]
    setMessages(nextHistory)
    setSending(true)

    try {
      const res = await sendAIChat({
        provider: config.provider,
        api_key: config.apiKey.trim(),
        model: config.model.trim() || undefined,
        base_url: config.baseUrl.trim() || undefined,
        messages: nextHistory.slice(-12).map(m => ({ role: m.role, content: m.content })),
        context: buildContext(),
      })

      const botMsg: AIChatMessage = {
        id: `${Date.now()}-a`,
        role: 'assistant',
        content: res.reply,
        timestamp: Date.now(),
      }
      setMessages(prev => [...prev, botMsg])
    } catch (e: any) {
      setError(e?.message || 'Failed to get AI response.')
    } finally {
      setSending(false)
    }
  }

  const hasKey = config.apiKey.trim().length > 0
  const activeProv = PROVIDERS.find(p => p.id === config.provider)

  return (
    <div className="h-full flex flex-col bg-black font-mono text-xs overflow-hidden">
      {/* Top Bar */}
      <div className="px-3 py-2 bg-zinc-950 border-b border-border flex items-center justify-between gap-2 flex-shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className={clsx('w-2 h-2 rounded-full flex-shrink-0', hasKey ? 'bg-emerald-400' : 'bg-red-500')} />
          <span className="font-bold text-white uppercase tracking-wider truncate">
            AI PREDICTION BOT
          </span>
          <span className="text-2xs text-zinc-400 truncate hidden sm:inline">
            {activeProv?.label} · {config.model || activeProv?.defaultModel}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-shrink-0">
          {messages.length > 0 && (
            <button
              onClick={() => setMessages([])}
              className="px-2 py-0.5 text-2xs border border-border text-zinc-400 hover:text-white hover:border-zinc-500"
              title="Clear chat history"
            >
              CLEAR
            </button>
          )}
          <button
            onClick={() => setShowSettings(prev => !prev)}
            className={clsx(
              'px-2.5 py-0.5 text-2xs font-bold border transition-colors',
              showSettings || !hasKey
                ? 'bg-white text-black border-white'
                : 'bg-black text-zinc-300 border-border hover:border-zinc-500'
            )}
          >
            {hasKey ? '⚙ API KEY' : '+ ADD API KEY'}
          </button>
        </div>
      </div>

      {/* Synced Chart Context Strip */}
      <div className="px-3 py-1.5 bg-zinc-950/60 border-b border-border flex items-center justify-between text-2xs text-zinc-400 flex-shrink-0">
        <span className="truncate">
          CONTEXT: <strong className="text-white">{symbol.label}</strong> · {interval.toUpperCase()}
          {strategy ? ` · ${strategy.signal}` : ''}
          {strategy?.ai_confirmation ? ` (${strategy.ai_confirmation.confidence}% CONF)` : ''}
        </span>
        <span className="text-zinc-500 flex-shrink-0">KEY LOCAL ONLY</span>
      </div>

      {/* Per-User API Key Settings Drawer */}
      {showSettings && (
        <div className="p-3 bg-zinc-950 border-b border-border space-y-2.5 flex-shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-2xs font-bold text-white uppercase tracking-wider">
              Bring Your Own API Key (Saved Only In Your Browser)
            </span>
            {hasKey && (
              <button
                onClick={() => setShowSettings(false)}
                className="text-2xs text-zinc-400 hover:text-white"
              >
                DONE ✕
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-3xs text-zinc-400 uppercase mb-1">Provider</label>
              <select
                value={config.provider}
                onChange={e => handleProviderChange(e.target.value as AIChatProvider)}
                className="w-full bg-black border border-border px-2 py-1.5 text-xs text-white focus:outline-none focus:border-white"
              >
                {PROVIDERS.map(p => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-3xs text-zinc-400 uppercase mb-1">Model</label>
              <input
                type="text"
                value={config.model}
                onChange={e => setConfig(prev => ({ ...prev, model: e.target.value }))}
                placeholder={activeProv?.defaultModel}
                className="w-full bg-black border border-border px-2 py-1.5 text-xs text-white focus:outline-none focus:border-white"
              />
            </div>
          </div>

          {config.provider === 'custom' && (
            <div>
              <label className="block text-3xs text-zinc-400 uppercase mb-1">OpenAI-Compatible Base URL</label>
              <input
                type="text"
                value={config.baseUrl}
                onChange={e => setConfig(prev => ({ ...prev, baseUrl: e.target.value }))}
                placeholder="https://api.openai.com/v1"
                className="w-full bg-black border border-border px-2 py-1.5 text-xs text-white focus:outline-none focus:border-white"
              />
            </div>
          )}

          <div>
            <label className="block text-3xs text-zinc-400 uppercase mb-1">Your API Key</label>
            <div className="flex items-center gap-1.5">
              <input
                type={showKey ? 'text' : 'password'}
                value={config.apiKey}
                onChange={e => setConfig(prev => ({ ...prev, apiKey: e.target.value }))}
                placeholder={activeProv?.placeholder || 'Paste your API key...'}
                className="flex-1 bg-black border border-border px-2 py-1.5 text-xs text-white focus:outline-none focus:border-white"
              />
              <button
                type="button"
                onClick={() => setShowKey(prev => !prev)}
                className="px-2 py-1.5 border border-border text-2xs text-zinc-400 hover:text-white"
              >
                {showKey ? 'HIDE' : 'SHOW'}
              </button>
              {hasKey && (
                <button
                  type="button"
                  onClick={() => setConfig(prev => ({ ...prev, apiKey: '' }))}
                  className="px-2 py-1.5 border border-border text-2xs text-red-400 hover:border-red-500"
                >
                  REMOVE
                </button>
              )}
            </div>
          </div>

          <p className="text-3xs text-zinc-500 leading-relaxed">
            Anyone using QuantSight can enter their own key here. Keys stay in your browser&apos;s localStorage and are never stored on the server.
          </p>
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5 scrollbar-thin min-h-0">
        {messages.length === 0 ? (
          <div className="space-y-3 py-2">
            <div className="p-3 border border-border bg-zinc-950 text-zinc-300 leading-relaxed">
              <div className="text-white font-bold mb-1">Ask QuantSight AI about {symbol.label} ({interval.toUpperCase()})</div>
              <div className="text-2xs text-zinc-400">
                I automatically read your live chart symbol, timeframe, 50 EMA, StochRSI, Entry/SL/TP levels, MTF bias, and macro calendar.
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-3xs text-zinc-500 uppercase font-bold tracking-wider">Quick Prompts</div>
              {QUICK_PROMPTS.map(q => (
                <button
                  key={q}
                  onClick={() => handleSend(q)}
                  disabled={sending}
                  className="w-full text-left px-2.5 py-2 border border-border bg-zinc-950 hover:bg-zinc-900 hover:border-zinc-500 text-zinc-200 text-2xs transition-colors"
                >
                  → {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map(m => (
            <div
              key={m.id}
              className={clsx(
                'p-2.5 border leading-relaxed whitespace-pre-wrap',
                m.role === 'user'
                  ? 'bg-zinc-900 border-zinc-700 text-white ml-4'
                  : 'bg-zinc-950 border-border text-zinc-200 mr-2'
              )}
            >
              <div className="text-3xs uppercase font-bold text-zinc-500 mb-1">
                {m.role === 'user' ? 'YOU' : `QUANTSIGHT AI (${config.provider.toUpperCase()})`}
              </div>
              <div className="text-xs">{m.content}</div>
            </div>
          ))
        )}

        {sending && (
          <div className="p-2.5 border border-border bg-zinc-950 text-zinc-400 text-2xs animate-pulse">
            Analyzing {symbol.label} ({interval.toUpperCase()})...
          </div>
        )}

        {error && (
          <div className="p-2 border border-red-500/60 bg-red-950/30 text-red-300 text-2xs">
            {error}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Chat Composer */}
      <form
        onSubmit={e => {
          e.preventDefault()
          handleSend()
        }}
        className="p-2.5 border-t border-border bg-zinc-950 flex items-center gap-2 flex-shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder={hasKey ? `Ask about ${symbol.label} (${interval})...` : 'Add your API key above to chat...'}
          disabled={sending}
          className="flex-1 bg-black border border-border px-2.5 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="px-3.5 py-2 bg-white text-black font-bold text-xs uppercase border border-white hover:bg-zinc-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          SEND
        </button>
      </form>
    </div>
  )
}
