// utils/persistence.ts — Auto-save user preferences, chart templates, layout, and per-user AI config

import type {
  AIChatConfig,
  AIChatMessage,
  ChartTemplate,
  Interval,
  SymbolConfig,
} from '@/types'

const KEYS = {
  STATE: 'quantsight_terminal_state_v3',
  AI_CONFIG: 'quantsight_ai_config_v1',
  AI_MESSAGES: 'quantsight_ai_messages_v1',
} as const

export const DEFAULT_TEMPLATES: ChartTemplate[] = [
  {
    id: 'default',
    name: 'QuantSight Default',
    style: '1',
    studies: ['MASimple@tv-basicstudies', 'StochasticRSI@tv-basicstudies'],
    timezone: 'Etc/UTC',
  },
  {
    id: 'clean',
    name: 'Clean Price Action',
    style: '1',
    studies: [],
    timezone: 'Etc/UTC',
  },
  {
    id: 'heikin',
    name: 'Heikin Ashi Flow',
    style: '8',
    studies: ['MASimple@tv-basicstudies', 'StochasticRSI@tv-basicstudies'],
    timezone: 'Etc/UTC',
  },
  {
    id: 'momentum',
    name: 'EMA + RSI + Volume',
    style: '1',
    studies: ['MASimple@tv-basicstudies', 'RSI@tv-basicstudies', 'Volume@tv-basicstudies'],
    timezone: 'Etc/UTC',
  },
]

export interface PersistedTerminalState {
  symbol: SymbolConfig
  interval: Interval
  view: 'terminal' | 'journal'
  activeTab: 'signal' | 'aichat' | 'mtf' | 'news' | 'stacked'
  sidebarWidth: number
  boxOrder: string[]
  boxHeights: Record<string, number>
  activeTemplateId: string
  templates: ChartTemplate[]
  customSymbols: SymbolConfig[]
  lastSavedAt: number
}

export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return { ...fallback, ...JSON.parse(raw) }
  } catch {
    return fallback
  }
}

export function loadRawJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function saveJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage quota errors
  }
}

export function loadTerminalState(defaultSymbol: SymbolConfig): PersistedTerminalState {
  const defaults: PersistedTerminalState = {
    symbol: defaultSymbol,
    interval: '15m',
    view: 'terminal',
    activeTab: 'signal',
    sidebarWidth: 440,
    boxOrder: ['call', 'aichat', 'news', 'steps', 'others'],
    boxHeights: {
      call: 340,
      aichat: 380,
      news: 340,
      steps: 320,
      others: 340,
    },
    activeTemplateId: 'default',
    templates: DEFAULT_TEMPLATES,
    customSymbols: [],
    lastSavedAt: Date.now(),
  }

  const loaded = loadJSON<PersistedTerminalState>(KEYS.STATE, defaults)
  if (!Array.isArray(loaded.templates) || loaded.templates.length === 0) {
    loaded.templates = DEFAULT_TEMPLATES
  }
  if (!Array.isArray(loaded.boxOrder) || loaded.boxOrder.length === 0) {
    loaded.boxOrder = defaults.boxOrder
  }
  if (!loaded.symbol?.ticker) {
    loaded.symbol = defaultSymbol
  }
  return loaded
}

export function saveTerminalState(state: PersistedTerminalState): void {
  saveJSON(KEYS.STATE, { ...state, lastSavedAt: Date.now() })
}

export function loadAIConfig(): AIChatConfig {
  return loadJSON<AIChatConfig>(KEYS.AI_CONFIG, {
    provider: 'gemini',
    apiKey: '',
    model: 'gemini-2.5-flash',
    baseUrl: '',
  })
}

export function saveAIConfig(cfg: AIChatConfig): void {
  saveJSON(KEYS.AI_CONFIG, cfg)
}

export function loadAIMessages(): AIChatMessage[] {
  const msgs = loadRawJSON<AIChatMessage[]>(KEYS.AI_MESSAGES, [])
  return Array.isArray(msgs) ? msgs : []
}

export function saveAIMessages(msgs: AIChatMessage[]): void {
  saveJSON(KEYS.AI_MESSAGES, msgs.slice(-40))
}
