'use client';

import { useEffect, useState, useRef } from 'react'
import {
  TrendingUp,
  TrendingDown,
  RefreshCw,
  DollarSign,
  Bell,
  X,
  BarChart2,
  BookOpen,
  Clipboard,
  Plus,
  Minus,
  AlertCircle
} from 'lucide-react'

// Full-featured Crypto Tracker component
// Features included:
// - Portfolio Simulator (localStorage)
// - Price Alerts (in-app + Browser notifications)
// - Compare Mode (compare 2 coins)
// - Sentiment Indicator (simple based on average 24h change)
// - Quick News Panel (coin status updates from CoinGecko if available)

export default function CryptoTracker() {
  const [cryptos, setCryptos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [search, setSearch] = useState('')
  const [lastUpdate, setLastUpdate] = useState(new Date())

  // Portfolio state saved to localStorage
  const [portfolio, setPortfolio] = useState(() => {
    try {
      const raw = localStorage.getItem('ct_portfolio')
      return raw ? JSON.parse(raw) : []
    } catch (e) { return [] }
  })

  // Alerts saved to localStorage
  const [alerts, setAlerts] = useState(() => {
    try {
      const raw = localStorage.getItem('ct_alerts')
      return raw ? JSON.parse(raw) : []
    } catch (e) { return [] }
  })

  // Compare mode
  const [compareSet, setCompareSet] = useState([])
  const [selectedCoinNews, setSelectedCoinNews] = useState(null)
  const [newsLoading, setNewsLoading] = useState(false)
  const [showNewsModal, setShowNewsModal] = useState(false)

  const intervalRef = useRef(null)
  const alertCheckRef = useRef(null)

  // Fetch top coins (20 by default)
  const fetchCryptoData = async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch(
        'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=50&page=1&sparkline=false&price_change_percentage=24h'
      )

      if (!response.ok) throw new Error('Failed to fetch data')

      const data = await response.json()
      setCryptos(data)
      setLastUpdate(new Date())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCryptoData()
    intervalRef.current = setInterval(fetchCryptoData, 60000)

    // alert checking
    alertCheckRef.current = setInterval(() => {
      checkAlerts()
    }, 20000)

    return () => {
      clearInterval(intervalRef.current)
      clearInterval(alertCheckRef.current)
    }
  }, [])

  useEffect(() => {
    try { localStorage.setItem('ct_portfolio', JSON.stringify(portfolio)) } catch (e) {}
  }, [portfolio])

  useEffect(() => {
    try { localStorage.setItem('ct_alerts', JSON.stringify(alerts)) } catch (e) {}
  }, [alerts])

  // Simple browser notification helper
  const sendNotification = (title, body) => {
    if (typeof window === 'undefined') return
    if (Notification && Notification.permission === 'granted') {
      try { new Notification(title, { body }) } catch (e) {}
    }
  }

  const requestNotificationPermission = async () => {
    if (!('Notification' in window)) return
    if (Notification.permission === 'default') await Notification.requestPermission()
  }

  // Alerts check: loop through active alerts and compare prices
  const checkAlerts = () => {
    if (!cryptos || cryptos.length === 0) return
    alerts.forEach(alert => {
      const coin = cryptos.find(c => c.id === alert.coinId)
      if (!coin) return
      const price = coin.current_price
      const triggered = alert.type === 'above' ? price >= alert.price : price <= alert.price
      if (triggered && !alert.triggered) {
        // Mark triggered
        setAlerts(prev => prev.map(a => a.id === alert.id ? { ...a, triggered: true, triggeredAt: new Date() } : a))
        // in-app + browser notification
        sendNotification(`Alert: ${coin.name}`, `${coin.symbol.toUpperCase()} is ${formatPrice(price)} (${alert.type} ${formatPrice(alert.price)})`)
      }
    })
  }

  // Portfolio helpers
  const addToPortfolio = (coinId, amount) => {
    const coin = cryptos.find(c => c.id === coinId)
    if (!coin) return
    setPortfolio(prev => {
      const exists = prev.find(p => p.coinId === coinId)
      if (exists) {
        return prev.map(p => p.coinId === coinId ? { ...p, amount: p.amount + amount } : p)
      }
      return [...prev, { coinId, amount, addedAt: new Date() }]
    })
  }

  const removeFromPortfolio = (coinId) => {
    setPortfolio(prev => prev.filter(p => p.coinId !== coinId))
  }

  // Alerts management
  const createAlert = (coinId, type, price) => {
    const id = `${coinId}_${Date.now()}`
    setAlerts(prev => [...prev, { id, coinId, type, price, createdAt: new Date(), triggered: false }])
  }

  const removeAlert = (id) => setAlerts(prev => prev.filter(a => a.id !== id))

  // Compare Mode
  const toggleCompare = (coinId) => {
    setCompareSet(prev => {
      if (prev.includes(coinId)) return prev.filter(id => id !== coinId)
      if (prev.length >= 2) return [prev[1], coinId] // keep recent two
      return [...prev, coinId]
    })
  }

  // News panel: CoinGecko has status_updates endpoint
  const fetchCoinNews = async (coinId) => {
    setNewsLoading(true)
    try {
      const res = await fetch(`https://api.coingecko.com/api/v3/coins/${coinId}/status_updates`)
      if (!res.ok) throw new Error('No news')
      const data = await res.json()
      setSelectedCoinNews({ coinId, updates: data.status_updates || [] })
      setShowNewsModal(true)
    } catch (e) {
      setSelectedCoinNews({ coinId, updates: [] })
      setShowNewsModal(true)
    } finally {
      setNewsLoading(false)
    }
  }

  // Utility formatting
  const formatPrice = (price) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: price < 1 ? 6 : 2
    }).format(price)
  }

  const formatMarketCap = (cap) => {
    if (cap >= 1e12) return `$${(cap / 1e12).toFixed(2)}T`
    if (cap >= 1e9) return `$${(cap / 1e9).toFixed(2)}B`
    if (cap >= 1e6) return `$${(cap / 1e6).toFixed(2)}M`
    return `$${cap.toFixed(0)}`
  }

  // Derived analytics
  const portfolioValuation = () => {
    return portfolio.reduce((sum, p) => {
      const coin = cryptos.find(c => c.id === p.coinId)
      if (!coin) return sum
      return sum + (coin.current_price * p.amount)
    }, 0)
  }

  const portfolioCost = () => {
    // assume cost basis is current price at time of add (simplified)
    return portfolio.reduce((sum, p) => {
      const coin = cryptos.find(c => c.id === p.coinId)
      if (!coin) return sum
      return sum + (coin.current_price * p.amount)
    }, 0)
  }

  const portfolioPnL = () => {
    return portfolioValuation() - portfolioCost()
  }

  // Simple sentiment based on average 24h change of displayed coins
  const sentiment = () => {
    if (!cryptos || cryptos.length === 0) return { avg: 0, label: 'Neutral' }
    const list = filteredCryptos()
    if (list.length === 0) return { avg: 0, label: 'Neutral' }
    const avg = list.reduce((s, c) => s + (c.price_change_percentage_24h || 0), 0) / list.length
    const label = avg > 1 ? 'Bullish' : avg < -1 ? 'Bearish' : 'Neutral'
    return { avg, label }
  }

  const filteredCryptos = () => (
    cryptos.filter(crypto =>
      crypto.name.toLowerCase().includes(search.toLowerCase()) ||
      crypto.symbol.toLowerCase().includes(search.toLowerCase())
    )
  )

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-6">
      <div className="container mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-4">
            <div className="bg-gradient-to-r from-yellow-400 to-orange-500 p-3 rounded-xl">
              <DollarSign className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-2xl md:text-4xl font-bold text-white">Crypto Tracker — Pro</h1>
              <p className="text-purple-300 text-sm mt-1">Last update: {lastUpdate.toLocaleTimeString('th-TH')}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button onClick={fetchCryptoData} disabled={loading} className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 disabled:bg-purple-800 text-white px-4 py-2 rounded-lg shadow">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button onClick={requestNotificationPermission} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg shadow">
              <Bell className="w-4 h-4" /> Enable Notifications
            </button>
          </div>
        </div>

        {/* Controls */}
        <div className="mb-6 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <input type="text" placeholder="ค้นหาสกุลเงิน... (Bitcoin, ETH, etc.)" value={search} onChange={(e) => setSearch(e.target.value)} className="col-span-2 px-4 py-3 bg-white/10 backdrop-blur-sm border border-purple-500/30 rounded-xl text-white placeholder-purple-300 focus:outline-none" />

          <div className="flex gap-2">
            <button onClick={() => { setSearch(''); setCompareSet([]) }} className="px-4 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl">Clear</button>
            <button onClick={() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })} className="px-4 py-3 bg-slate-700 hover:bg-slate-600 text-white rounded-xl">Go to Portfolio</button>
          </div>
        </div>

        {/* Sentiment & Quick Summary */}
        <div className="mb-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white/5 p-4 rounded-xl border border-purple-500/20">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-purple-300">Market Sentiment</p>
                <h3 className="text-white font-bold text-lg">{sentiment().label}</h3>
                <p className="text-sm text-purple-300">Avg 24h: {sentiment().avg.toFixed(2)}%</p>
              </div>
              <div className="text-4xl">
                {sentiment().avg >= 0 ? <TrendingUp className="w-8 h-8 text-green-300" /> : <TrendingDown className="w-8 h-8 text-red-300" />}
              </div>
            </div>
          </div>

          <div className="bg-white/5 p-4 rounded-xl border border-purple-500/20">
            <p className="text-sm text-purple-300">Top coins shown</p>
            <h3 className="text-white font-bold text-lg">{filteredCryptos().length}</h3>
            <p className="text-sm text-purple-300">Data from CoinGecko</p>
          </div>

          <div className="bg-white/5 p-4 rounded-xl border border-purple-500/20">
            <p className="text-sm text-purple-300">Portfolio Value</p>
            <h3 className="text-white font-bold text-lg">{formatPrice(portfolioValuation())}</h3>
            <p className={`text-sm ${portfolioPnL() >= 0 ? 'text-green-300' : 'text-red-300'}`}>PnL: {formatPrice(portfolioPnL())}</p>
          </div>
        </div>

        {/* Crypto Grid */}
        
        {error && (
          <div className="bg-red-500/20 border border-red-500 text-red-200 px-6 py-4 rounded-lg mb-6">
            <p className="font-medium">เกิดข้อผิดพลาด: {error}</p>
          </div>
        )}

        {loading && cryptos.length === 0 ? (
        <div className="flex justify-center items-center py-20">
            <div className="animate-spin animate-pulse rounded-full h-16 w-16 border-b-4 border-purple-500"></div>
        </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredCryptos().map((crypto) => (
              <div key={crypto.id} className="bg-white/10 backdrop-blur-md border border-purple-500/20 rounded-xl p-4 hover:shadow-2xl transition-all">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <img src={crypto.image} alt={crypto.name} className="w-12 h-12 rounded-full" />
                    <div>
                      <h3 className="font-bold text-white">{crypto.name}</h3>
                      <p className="text-purple-300 text-sm uppercase">{crypto.symbol}</p>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="text-white font-bold">{formatPrice(crypto.current_price)}</p>
                    <p className="text-sm text-purple-300">#{crypto.market_cap_rank}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between mt-3">
                  <div className={`flex items-center gap-2 px-3 py-1 rounded-lg ${crypto.price_change_percentage_24h >= 0 ? 'bg-green-500/20 text-green-300' : 'bg-red-500/20 text-red-300'}`}>
                    {crypto.price_change_percentage_24h >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                    <span className="font-bold">{Math.abs(crypto.price_change_percentage_24h).toFixed(2)}%</span>
                  </div>

                  <div className="flex gap-2">
                    <button onClick={() => { toggleCompare(crypto.id) }} className={`px-3 py-1 rounded-lg border ${compareSet.includes(crypto.id) ? 'bg-indigo-600 text-white' : 'border-purple-500 text-white'}`}>
                      Compare
                    </button>

                    <button onClick={() => fetchCoinNews(crypto.id)} className="px-3 py-1 rounded-lg border border-purple-500 text-white">News</button>

                    <button onClick={() => {
                      const amt = prompt(`Enter amount of ${crypto.symbol.toUpperCase()} to add to portfolio (e.g. 0.1)`)
                      if (!amt) return
                      const num = parseFloat(amt)
                      if (isNaN(num)) return alert('Invalid number')
                      addToPortfolio(crypto.id, num)
                    }} className="px-3 py-1 rounded-lg bg-emerald-600 text-white">Add</button>
                  </div>
                </div>

                <div className="mt-3 text-sm space-y-2">
                  <div className="flex justify-between text-purple-300"><span>Market Cap</span><span className="text-white">{formatMarketCap(crypto.market_cap)}</span></div>
                  <div className="flex justify-between text-purple-300"><span>Volume 24h</span><span className="text-white">{formatMarketCap(crypto.total_volume)}</span></div>
                </div>

                {/* Alert quick create */}
                <div className="mt-3 flex gap-2">
                  <input type="number" step="0.0001" placeholder="Alert price (USD)" id={`alert-${crypto.id}`} className="w-full px-3 py-2 bg-white/5 rounded-lg text-white" />
                  <select id={`alert-type-${crypto.id}`} className="px-2 py-2 bg-white/5 rounded-lg text-white">
                    <option value="above">Above</option>
                    <option value="below">Below</option>
                  </select>
                  <button onClick={() => {
                    const priceInput = document.getElementById(`alert-${crypto.id}`)
                    const typeInput = document.getElementById(`alert-type-${crypto.id}`)
                    if (!priceInput || !typeInput) return
                    const price = parseFloat(priceInput.value)
                    const type = typeInput.value
                    if (isNaN(price)) return alert('Invalid price')
                    createAlert(crypto.id, type, price)
                    priceInput.value = ''
                  }} className="px-3 py-2 bg-yellow-500 rounded-lg">Set</button>
                </div>

              </div>
            ))}
          </div>
        )}

        {/* Compare Panel */}
        {compareSet.length > 0 && (
          <div className="mt-8 bg-white/5 p-4 rounded-xl border border-purple-500/20">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-white font-bold">Compare ({compareSet.length}/2)</h3>
              <div className="flex gap-2">
                <button onClick={() => setCompareSet([])} className="px-3 py-1 rounded-lg bg-red-600 text-white">Clear</button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {compareSet.map(id => {
                const c = cryptos.find(x => x.id === id)
                if (!c) return null
                return (
                  <div key={id} className="p-4 bg-white/6 rounded-lg">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <img src={c.image} className="w-10 h-10 rounded-full" />
                        <div>
                          <h4 className="text-white font-bold">{c.name}</h4>
                          <p className="text-sm text-purple-300">{c.symbol}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-white font-bold">{formatPrice(c.current_price)}</p>
                        <p className="text-sm text-purple-300">Rank #{c.market_cap_rank}</p>
                      </div>
                    </div>

                    <div className="mt-3 text-sm space-y-2">
                      <div className="flex justify-between"><span className="text-purple-300">24h Change</span><span className="text-white">{c.price_change_percentage_24h?.toFixed(2)}%</span></div>
                      <div className="flex justify-between"><span className="text-purple-300">Market Cap</span><span className="text-white">{formatMarketCap(c.market_cap)}</span></div>
                      <div className="flex justify-between"><span className="text-purple-300">Volume</span><span className="text-white">{formatMarketCap(c.total_volume)}</span></div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Portfolio Section */}
        <div id="portfolio" className="mt-12 bg-white/5 p-6 rounded-xl border border-purple-500/20">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-white font-bold">Portfolio Simulator</h3>
            <div className="flex gap-2">
              <button onClick={() => { const csv = portfolio.map(p => ({ coinId: p.coinId, amount: p.amount })); navigator.clipboard.writeText(JSON.stringify(csv)); alert('Portfolio copied to clipboard') }} className="px-3 py-1 rounded-lg bg-slate-700 text-white">Export</button>
              <button onClick={() => setPortfolio([])} className="px-3 py-1 rounded-lg bg-red-600 text-white">Clear</button>
            </div>
          </div>

          {portfolio.length === 0 ? (
            <p className="text-purple-300">ยังไม่มีเหรียญในพอร์ต — ไปที่รายการเหรียญแล้วกด Add เพื่อเพิ่ม</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {portfolio.map(p => {
                const coin = cryptos.find(c => c.id === p.coinId)
                if (!coin) return null
                return (
                  <div key={p.coinId} className="p-4 bg-white/6 rounded-lg flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <img src={coin.image} className="w-10 h-10 rounded-full" />
                      <div>
                        <div className="text-white font-bold">{coin.name} <span className="text-sm text-purple-300">({p.amount})</span></div>
                        <div className="text-sm text-purple-300">Value: {formatPrice(coin.current_price * p.amount)}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => removeFromPortfolio(p.coinId)} className="px-3 py-1 rounded-lg bg-red-600 text-white">Remove</button>
                      <button onClick={() => {
                        const add = prompt('Add amount to this position')
                        const num = parseFloat(add)
                        if (isNaN(num)) return
                        addToPortfolio(p.coinId, num)
                      }} className="px-3 py-1 rounded-lg bg-emerald-600 text-white">Add</button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

        </div>

        {/* Alerts List */}
        <div className="mt-6 bg-white/5 p-4 rounded-xl border border-purple-500/20">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-white font-bold">Price Alerts</h3>
            <div className="text-sm text-purple-300">{alerts.length} alerts</div>
          </div>

          {alerts.length === 0 ? (
            <p className="text-purple-300">ยังไม่มีการตั้งค่าแจ้งเตือน</p>
          ) : (
            <div className="space-y-2">
              {alerts.map(a => {
                const coin = cryptos.find(c => c.id === a.coinId)
                return (
                  <div key={a.id} className="flex items-center justify-between p-3 bg-white/6 rounded-lg">
                    <div>
                      <div className="text-white font-bold">{coin ? coin.name : a.coinId} <span className="text-sm text-purple-300">{a.type} {formatPrice(a.price)}</span></div>
                      <div className="text-sm text-purple-300">Created: {new Date(a.createdAt).toLocaleString()}</div>
                      {a.triggered && <div className="text-sm text-green-300">Triggered at {new Date(a.triggeredAt).toLocaleString()}</div>}
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => removeAlert(a.id)} className="px-3 py-1 rounded-lg bg-red-600 text-white">Delete</button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* News Modal */}
        {showNewsModal && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 backdrop-blur-lg">
            <div className="bg-slate-900 w-11/12 md:w-2/3 p-6 rounded-xl border border-purple-500/20 shadow-2xl transition-all">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-white font-bold">News for {selectedCoinNews?.coinId}</h3>
                <button onClick={() => setShowNewsModal(false)} className="p-2 bg-red-600 rounded-full"><X className="w-4 h-4 text-white" /></button>
              </div>

              {newsLoading ? (
                <div className="py-8 text-center text-purple-300">Loading...</div>
              ) : (
                <div className="space-y-3 max-h-96 overflow-auto">
                  {selectedCoinNews?.updates?.length > 0 ? selectedCoinNews.updates.map(u => (
                    <div key={u.project} className="p-3 bg-white/6 rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <div className="text-white font-bold">{u.user || u.project || ''}</div>
                          <div className="text-sm text-purple-300">{new Date(u.created_at).toLocaleString()}</div>
                        </div>
                        <div className="text-sm text-purple-300">Category: {u.category}</div>
                      </div>
                      <p className="text-purple-200 text-sm">{u.description}</p>
                    </div>
                  )) : (
                    <div className="text-center text-purple-300">No recent status updates from CoinGecko for this coin.</div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="mt-8 text-center text-purple-300 text-sm">Data powered by CoinGecko API</div>

      </div>
    </div>
  )
}