// App.tsx — QuantSight Trading Terminal
// Simple, consistent dark workspace with Default TradingView Chart, 1:1 synced predictions,
// auto-saved chart templates & layout, and a Bring-Your-Own-Key AI Prediction Bot.

import { useState, useCallback, useRef, useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import type { ChartTemplate, Interval, SymbolConfig } from '@/types'
import { SYMBOLS, INTERVALS } from '@/types'
import { useStrategy, useMTF, useNews, useLivePrice, useJournalStats } from '@/hooks/useData'
import { loadTerminalState, saveTerminalState, DEFAULT_TEMPLATES } from '@/utils/persistence'

import Header from '@/components/Layout/Header'
import SidebarBox from '@/components/Layout/SidebarBox'
import ChartTemplateBar from '@/components/Chart/ChartTemplateBar'
import TradingViewAdvancedChart from '@/components/Chart/TradingViewAdvancedChart'
import LiveCallBox from '@/components/Panels/LiveCallBox'
import StepsPanel from '@/components/Panels/StepsPanel'
import NewsPanel from '@/components/Panels/NewsPanel'
import AIConfirmationPanel from '@/components/Panels/AIConfirmationPanel'
import AIChatPanel from '@/components/Panels/AIChatPanel'
import StatArbPanel from '@/components/Panels/StatArbPanel'
import MultiTimeframePanel from '@/components/Panels/MultiTimeframePanel'
import TradingJournalView from '@/components/Journal/TradingJournalView'

const DEFAULT_SYMBOL = SYMBOLS.find(s => s.ticker === 'EURUSD=X')!

export default function App() {
  const qc = useQueryClient()
  const [initial] = useState(() => loadTerminalState(DEFAULT_SYMBOL))

  const [view, setView] = useState<'terminal' | 'journal'>(initial.view)
  const [symbol, setSymbol] = useState<SymbolConfig>(initial.symbol)
  const [customSymbols, setCustomSymbols] = useState<SymbolConfig[]>(initial.customSymbols)
  const [interval, setTimeframe] = useState<Interval>(initial.interval)
  const [period, setPeriod] = useState<string>(
    () => INTERVALS.find(i => i.value === initial.interval)?.period || '30d'
  )

  // Saved chart templates & active template
  const [templates, setTemplates] = useState<ChartTemplate[]>(initial.templates)
  const [activeTemplateId, setActiveTemplateId] = useState<string>(initial.activeTemplateId)
  const [lastSavedAt, setLastSavedAt] = useState<number>(initial.lastSavedAt)

  // Sidebar width, active tab, and stacked box order/heights (auto-saved)
  const [sidebarWidth, setSidebarWidth] = useState<number>(initial.sidebarWidth)
  const [activeTab, setActiveTab] = useState<'signal' | 'aichat' | 'mtf' | 'news' | 'stacked'>(initial.activeTab)
  const [boxOrder, setBoxOrder] = useState<string[]>(initial.boxOrder)
  const [boxHeights, setBoxHeights] = useState<Record<string, number>>(initial.boxHeights)

  const isResizingSidebar = useRef(false)
  const startSidebarX = useRef(0)
  const startSidebarWidth = useRef(sidebarWidth)

  const activeTemplate =
    templates.find(t => t.id === activeTemplateId) || templates[0] || DEFAULT_TEMPLATES[0]

  // Auto-save all user preferences, chart info, and template changes
  useEffect(() => {
    const now = Date.now()
    setLastSavedAt(now)
    saveTerminalState({
      symbol,
      interval,
      view,
      activeTab,
      sidebarWidth,
      boxOrder,
      boxHeights,
      activeTemplateId,
      templates,
      customSymbols,
      lastSavedAt: now,
    })
  }, [symbol, interval, view, activeTab, sidebarWidth, boxOrder, boxHeights, activeTemplateId, templates, customSymbols])

  const handleSymbolChange = useCallback(
    (newSymbol: SymbolConfig) => {
      setSymbol(newSymbol)
      if (
        newSymbol.category === 'Custom' &&
        !SYMBOLS.some(s => s.ticker === newSymbol.ticker) &&
        !customSymbols.some(s => s.ticker === newSymbol.ticker)
      ) {
        setCustomSymbols(prev => [...prev, newSymbol])
      }
      qc.invalidateQueries({ queryKey: ['strategy', newSymbol.ticker] })
      qc.invalidateQueries({ queryKey: ['mtf', newSymbol.ticker] })
    },
    [qc, customSymbols]
  )

  const handleInterval = useCallback((iv: Interval) => {
    setTimeframe(iv)
    const ivConfig = INTERVALS.find(i => i.value === iv)
    if (ivConfig) setPeriod(ivConfig.period)
  }, [])

  const handleExternalSync = useCallback(
    (update: { symbol?: string; interval?: Interval }) => {
      if (update.interval && update.interval !== interval) {
        handleInterval(update.interval)
      }
    },
    [interval, handleInterval]
  )

  // Template mutations (auto-saved via useEffect above)
  const handleUpdateActiveTemplate = (patch: Partial<ChartTemplate>) => {
    setTemplates(prev =>
      prev.map(t => (t.id === activeTemplate.id ? { ...t, ...patch } : t))
    )
  }

  const handleSaveAsNewTemplate = (name: string) => {
    const id = `tpl_${Date.now()}`
    const created: ChartTemplate = {
      ...activeTemplate,
      id,
      name,
    }
    setTemplates(prev => [...prev, created])
    setActiveTemplateId(id)
  }

  const handleDeleteTemplate = (id: string) => {
    setTemplates(prev => prev.filter(t => t.id !== id))
    if (activeTemplateId === id) setActiveTemplateId('default')
  }

  // Stacked boxes helpers
  const swapBoxes = (index1: number, index2: number) => {
    if (index1 < 0 || index1 >= boxOrder.length || index2 < 0 || index2 >= boxOrder.length) return
    const newOrder = [...boxOrder]
    const temp = newOrder[index1]
    newOrder[index1] = newOrder[index2]
    newOrder[index2] = temp
    setBoxOrder(newOrder)
  }

  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData('text/plain', id)
  }

  const handleDragOver = (e: React.DragEvent) => e.preventDefault()

  const handleDrop = (e: React.DragEvent, targetId: string) => {
    e.preventDefault()
    const draggedId = e.dataTransfer.getData('text/plain')
    if (!draggedId || draggedId === targetId) return
    const fromIdx = boxOrder.indexOf(draggedId)
    const toIdx = boxOrder.indexOf(targetId)
    if (fromIdx !== -1 && toIdx !== -1) {
      const newOrder = [...boxOrder]
      newOrder.splice(fromIdx, 1)
      newOrder.splice(toIdx, 0, draggedId)
      setBoxOrder(newOrder)
    }
  }

  const handleHeightChange = (id: string, newH: number) => {
    setBoxHeights(prev => ({ ...prev, [id]: newH }))
  }

  const handleMouseDownSidebarResize = (e: React.MouseEvent) => {
    e.preventDefault()
    isResizingSidebar.current = true
    startSidebarX.current = e.clientX
    startSidebarWidth.current = sidebarWidth

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!isResizingSidebar.current) return
      const deltaX = startSidebarX.current - moveEvent.clientX
      setSidebarWidth(Math.max(360, Math.min(760, startSidebarWidth.current + deltaX)))
    }

    const handleMouseUp = () => {
      isResizingSidebar.current = false
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
  }

  // Synced data hooks
  const strategyQuery = useStrategy(symbol.ticker, interval, period)
  const mtfQuery = useMTF(symbol.ticker)
  const newsQuery = useNews()
  const livePrice = useLivePrice(symbol.ticker)
  const journalStatsQuery = useJournalStats()

  const isSyncing = strategyQuery.isFetching || strategyQuery.isLoading
  const strategy = strategyQuery.data
  const mtf = mtfQuery.data
  const news = newsQuery.data
  const openTradesCount = journalStatsQuery.data?.open_trades ?? 0

  const handleRefresh = useCallback(() => {
    qc.invalidateQueries({ queryKey: ['strategy', symbol.ticker] })
    qc.invalidateQueries({ queryKey: ['mtf', symbol.ticker] })
    qc.invalidateQueries({ queryKey: ['news'] })
    qc.invalidateQueries({ queryKey: ['journalStats'] })
    qc.invalidateQueries({ queryKey: ['journal'] })
    qc.invalidateQueries({ queryKey: ['statarb'] })
  }, [qc, symbol])

  const rightPanelTabs = [
    { key: 'signal',  label: 'SIGNAL'   },
    { key: 'aichat',  label: 'AI BOT'   },
    { key: 'mtf',     label: 'MTF & ARB'},
    { key: 'news',    label: 'NEWS'     },
    { key: 'stacked', label: 'LAYOUT'   },
  ] as const

  const renderBoxContent = (id: string) => {
    switch (id) {
      case 'call':
        return (
          <LiveCallBox
            strategy={strategy}
            symbol={symbol.ticker}
            interval={interval}
            currentPrice={livePrice?.price ?? null}
            decimals={symbol.decimals}
            syncing={isSyncing}
            onLogSuccess={handleRefresh}
          />
        )
      case 'aichat':
        return (
          <div className="h-[380px]">
            <AIChatPanel
              symbol={symbol}
              interval={interval}
              livePrice={livePrice}
              strategy={strategy}
              mtf={mtf}
              news={news}
            />
          </div>
        )
      case 'news':
        return (
          <NewsPanel
            news={news}
            loading={newsQuery.isLoading}
            currentSymbol={symbol.ticker}
          />
        )
      case 'steps':
        return (
          <StepsPanel
            strategy={strategy}
            mtf={mtf}
            symbol={symbol.ticker}
            currentPrice={livePrice?.price ?? null}
            decimals={symbol.decimals}
            onLogSuccess={handleRefresh}
          />
        )
      case 'others':
        return (
          <div className="p-3 space-y-3 bg-black">
            <AIConfirmationPanel strategy={strategy} loading={isSyncing} />
            <StatArbPanel
              strategy={strategy}
              category={symbol.category}
              currentSymbol={symbol.ticker}
              onLogSuccess={handleRefresh}
            />
          </div>
        )
      default:
        return null
    }
  }

  const getBoxConfig = (id: string) => {
    switch (id) {
      case 'call':
        return {
          title: `Signal & Call · ${interval.toUpperCase()}`,
          badge: strategy?.signal || 'SYNCING',
          badgeColor: strategy?.signal?.includes('BUY')
            ? 'bg-emerald-950 text-emerald-400 border-emerald-500'
            : strategy?.signal?.includes('SELL')
            ? 'bg-red-950 text-red-400 border-red-500'
            : 'border-zinc-700 text-zinc-400',
        }
      case 'aichat':
        return { title: 'AI Prediction Bot', badge: 'BYO API KEY', badgeColor: 'border-white text-white' }
      case 'news':
        return { title: 'Macro Calendar', badge: 'CPI · FOMC · NFP', badgeColor: 'border-zinc-700 text-zinc-300' }
      case 'steps':
        return { title: 'Strategy Steps', badge: '50 EMA + STOCH', badgeColor: 'border-zinc-700 text-zinc-300' }
      case 'others':
        return { title: 'AI Eval & Stat-Arb', badge: `${strategy?.ai_confirmation?.confidence ?? 0}% CONF`, badgeColor: 'border-zinc-700 text-zinc-300' }
      default:
        return { title: id, badge: undefined, badgeColor: undefined }
    }
  }

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-black text-white font-mono">
      <Header
        symbol={symbol}
        customSymbols={customSymbols}
        livePrice={livePrice}
        interval={interval}
        onSymbol={handleSymbolChange}
        onInterval={handleInterval}
        onRefresh={handleRefresh}
        isLoading={isSyncing}
        decimals={symbol.decimals}
        view={view}
        onView={setView}
        openTradesCount={openTradesCount}
      />

      {view === 'journal' ? (
        <div className="flex-1 overflow-hidden min-h-0">
          <TradingJournalView />
        </div>
      ) : (
        <div className="flex flex-1 overflow-hidden min-h-0">
          {/* ─── LEFT: DEFAULT TRADINGVIEW CHART + TEMPLATE BAR ─── */}
          <div className="flex flex-col flex-1 min-w-0 border-r border-border bg-black">
            <ChartTemplateBar
              symbol={symbol}
              interval={interval}
              strategy={strategy}
              isLoading={isSyncing}
              templates={templates}
              activeTemplate={activeTemplate}
              onSelectTemplate={setActiveTemplateId}
              onUpdateActiveTemplate={handleUpdateActiveTemplate}
              onSaveAsNewTemplate={handleSaveAsNewTemplate}
              onDeleteTemplate={handleDeleteTemplate}
              lastSavedAt={lastSavedAt}
            />

            <div className="flex-1 min-h-0 relative bg-[#131722]">
              <TradingViewAdvancedChart
                symbolTicker={symbol.ticker}
                interval={interval}
                template={activeTemplate}
                onExternalSync={handleExternalSync}
              />
            </div>
          </div>

          {/* ─── RESIZE HANDLE ─── */}
          <div
            onMouseDown={handleMouseDownSidebarResize}
            className="w-1 bg-zinc-950 hover:bg-white cursor-col-resize flex-shrink-0 transition-colors z-30"
            title="Drag to resize sidebar"
          />

          {/* ─── RIGHT SIDEBAR ─── */}
          <div
            style={{ width: `${sidebarWidth}px` }}
            className="flex-shrink-0 flex flex-col overflow-hidden bg-black border-l border-border"
          >
            {/* Consistent Tab Navbar */}
            <div className="flex items-center border-b border-border flex-shrink-0 bg-zinc-950 overflow-x-auto scrollbar-thin select-none">
              <div className="flex flex-nowrap items-center w-full">
                {rightPanelTabs.map(tab => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`flex-1 px-3 py-2.5 text-2xs font-mono font-bold uppercase tracking-wider transition-colors border-r border-border last:border-r-0 whitespace-nowrap text-center ${
                      activeTab === tab.key
                        ? 'bg-white text-black'
                        : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-hidden min-h-0 flex flex-col">
              {activeTab === 'signal' && (
                <div className="h-full overflow-y-auto p-2.5 space-y-3 scrollbar-thin">
                  <LiveCallBox
                    strategy={strategy}
                    symbol={symbol.ticker}
                    interval={interval}
                    currentPrice={livePrice?.price ?? null}
                    decimals={symbol.decimals}
                    syncing={isSyncing}
                    onLogSuccess={handleRefresh}
                  />
                  <StepsPanel
                    strategy={strategy}
                    mtf={mtf}
                    symbol={symbol.ticker}
                    currentPrice={livePrice?.price ?? null}
                    decimals={symbol.decimals}
                    onLogSuccess={handleRefresh}
                  />
                </div>
              )}

              {activeTab === 'aichat' && (
                <div className="h-full flex flex-col overflow-hidden">
                  <div className="flex-1 min-h-0">
                    <AIChatPanel
                      symbol={symbol}
                      interval={interval}
                      livePrice={livePrice}
                      strategy={strategy}
                      mtf={mtf}
                      news={news}
                    />
                  </div>
                </div>
              )}

              {activeTab === 'mtf' && (
                <div className="h-full overflow-y-auto p-2.5 space-y-3 scrollbar-thin">
                  <AIConfirmationPanel strategy={strategy} loading={isSyncing} />
                  <MultiTimeframePanel mtf={mtf} loading={mtfQuery.isLoading} />
                  <StatArbPanel
                    strategy={strategy}
                    category={symbol.category}
                    currentSymbol={symbol.ticker}
                    onLogSuccess={handleRefresh}
                  />
                </div>
              )}

              {activeTab === 'news' && (
                <div className="h-full overflow-hidden">
                  <NewsPanel
                    news={news}
                    loading={newsQuery.isLoading}
                    currentSymbol={symbol.ticker}
                  />
                </div>
              )}

              {activeTab === 'stacked' && (
                <div className="flex-1 overflow-y-auto space-y-3 p-2.5 bg-black scrollbar-thin">
                  <div className="flex justify-end">
                    <button
                      onClick={() => setBoxOrder(['call', 'aichat', 'news', 'steps', 'others'])}
                      className="px-2.5 py-1 text-3xs text-zinc-400 hover:text-white border border-border"
                    >
                      ↺ RESET LAYOUT
                    </button>
                  </div>
                  {boxOrder.map((boxId, idx) => {
                    const cfg = getBoxConfig(boxId)
                    return (
                      <SidebarBox
                        key={boxId}
                        id={boxId}
                        title={cfg.title}
                        badge={cfg.badge}
                        badgeColor={cfg.badgeColor}
                        height={boxHeights[boxId] || 320}
                        onHeightChange={handleHeightChange}
                        onMoveUp={() => swapBoxes(idx, idx - 1)}
                        onMoveDown={() => swapBoxes(idx, idx + 1)}
                        isFirst={idx === 0}
                        isLast={idx === boxOrder.length - 1}
                        onDragStart={handleDragStart}
                        onDragOver={handleDragOver}
                        onDrop={handleDrop}
                        defaultAutoFit={boxId !== 'aichat'}
                      >
                        {renderBoxContent(boxId)}
                      </SidebarBox>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
