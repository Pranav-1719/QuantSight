// components/Chart/TradingViewAdvancedChart.tsx
// Default TradingView Advanced Real-Time Chart — synced 1:1 with active symbol, interval, and saved template

import { useEffect, useRef } from 'react'
import type { ChartTemplate, Interval } from '@/types'

interface Props {
  symbolTicker: string
  interval: Interval
  template: ChartTemplate
  onExternalSync?: (update: { symbol?: string; interval?: Interval }) => void
}

// Map yfinance tickers to exact TradingView symbols
const TV_SYMBOL_MAP: Record<string, string> = {
  // Forex
  'EURUSD=X': 'FX:EURUSD',
  'GBPUSD=X': 'FX:GBPUSD',
  'USDJPY=X': 'FX:USDJPY',
  'USDINR=X': 'FX_IDC:USDINR',
  'EURINR=X': 'FX_IDC:EURINR',
  'GBPINR=X': 'FX_IDC:GBPINR',
  'AUDUSD=X': 'FX:AUDUSD',
  'USDCAD=X': 'FX:USDCAD',
  // Indian Stocks & Indices
  '^NSEI': 'NSE:NIFTY',
  '^BSESN': 'BSE:SENSEX',
  'RELIANCE.NS': 'NSE:RELIANCE',
  'TCS.NS': 'NSE:TCS',
  'HDFCBANK.NS': 'NSE:HDFCBANK',
  'INFY.NS': 'NSE:INFY',
  'WIPRO.NS': 'NSE:WIPRO',
  'ICICIBANK.NS': 'NSE:ICICIBANK',
  'TATAMOTORS.NS': 'NSE:TATAMOTORS',
  'SBIN.NS': 'NSE:SBIN',
  'ITC.NS': 'NSE:ITC',
  // Commodities
  'GC=F': 'TVC:GOLD',
  'SI=F': 'TVC:SILVER',
  'CL=F': 'TVC:USOIL',
  'BZ=F': 'TVC:UKOIL',
  'NG=F': 'TVC:NATGAS',
  'HG=F': 'TVC:COPPER',
  // Crypto
  'BTC-USD': 'BINANCE:BTCUSDT',
  'ETH-USD': 'BINANCE:ETHUSDT',
}

// Map QuantSight intervals to TradingView resolutions
const TV_INTERVAL_MAP: Record<string, string> = {
  '1m': '1',
  '5m': '5',
  '15m': '15',
  '1h': '60',
  '4h': '240',
  '1d': 'D',
  '1wk': 'W',
  '1w': 'W',
}

const REVERSE_TV_INTERVAL_MAP: Record<string, Interval> = {
  '1': '1m',
  '5': '5m',
  '15': '15m',
  '60': '1h',
  '240': '4h',
  '1D': '1d',
  D: '1d',
  '1W': '1wk',
  W: '1wk',
}

export function resolveTradingViewSymbol(ticker: string): string {
  const upper = ticker.trim().toUpperCase()
  if (TV_SYMBOL_MAP[upper]) return TV_SYMBOL_MAP[upper]
  if (upper.includes(':')) return upper
  if (upper.endsWith('.NS')) return `NSE:${upper.replace('.NS', '')}`
  if (upper.endsWith('.BO')) return `BSE:${upper.replace('.BO', '')}`
  if (upper.endsWith('=X')) {
    const pair = upper.replace('=X', '')
    return pair.includes('INR') ? `FX_IDC:${pair}` : `FX:${pair}`
  }
  if (upper.endsWith('-USD')) return `COINBASE:${upper.replace('-USD', 'USD')}`
  return upper
}

export default function TradingViewAdvancedChart({
  symbolTicker,
  interval,
  template,
  onExternalSync,
}: Props) {
  const containerId = 'tradingview_default_chart_container'
  const tvSymbol = resolveTradingViewSymbol(symbolTicker)
  const tvInterval = TV_INTERVAL_MAP[interval] || '15'
  const containerRef = useRef<HTMLDivElement>(null)
  const studiesKey = template.studies.join('|')

  // Listen for any TradingView postMessage resolution/symbol updates
  useEffect(() => {
    if (!onExternalSync) return
    const handleMessage = (event: MessageEvent) => {
      if (typeof event.origin !== 'string' || !event.origin.includes('tradingview.com')) return
      try {
        const payload = typeof event.data === 'string' ? JSON.parse(event.data) : event.data
        if (!payload || typeof payload !== 'object') return
        const name = payload.name || payload.event
        const res = payload.data?.interval || payload.data?.resolution || payload.interval
        if ((name === 'interval-change' || name === 'tv-widget-resolution') && res && REVERSE_TV_INTERVAL_MAP[res]) {
          onExternalSync({ interval: REVERSE_TV_INTERVAL_MAP[res] })
        }
      } catch {
        // Ignore non-JSON TradingView messages
      }
    }
    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [onExternalSync])

  useEffect(() => {
    let cancelled = false

    const initWidget = () => {
      if (cancelled || typeof (window as any).TradingView === 'undefined') return
      const container = document.getElementById(containerId)
      if (!container) return
      container.innerHTML = ''

      new (window as any).TradingView.widget({
        autosize: true,
        symbol: tvSymbol,
        interval: tvInterval,
        timezone: template.timezone || 'Etc/UTC',
        theme: 'dark',
        style: template.style || '1',
        locale: 'en',
        enable_publishing: false,
        hide_top_toolbar: false,
        hide_side_toolbar: false,
        allow_symbol_change: false, // Header controls symbol so chart & prediction always stay synced
        save_image: true,
        withdateranges: true,
        details: false,
        hotlist: false,
        calendar: false,
        container_id: containerId,
        studies: template.studies,
        disabled_features: ['header_symbol_search', 'header_resolutions'],
      })
    }

    const existingScript = document.getElementById('tradingview-widget-script') as HTMLScriptElement | null
    if (!existingScript) {
      const script = document.createElement('script')
      script.id = 'tradingview-widget-script'
      script.src = 'https://s3.tradingview.com/tv.js'
      script.async = true
      script.onload = initWidget
      document.head.appendChild(script)
    } else if (typeof (window as any).TradingView !== 'undefined') {
      initWidget()
    } else {
      existingScript.addEventListener('load', initWidget, { once: true })
    }

    return () => {
      cancelled = true
    }
  }, [tvSymbol, tvInterval, template.style, template.timezone, studiesKey])

  return (
    <div ref={containerRef} className="w-full h-full relative bg-[#131722] flex flex-col">
      <div id={containerId} className="w-full h-full flex-1" />
    </div>
  )
}
