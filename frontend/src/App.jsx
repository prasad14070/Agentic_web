import React, { useState, useRef, useEffect, useCallback } from 'react'
import {
  Bot, Send, ShoppingBag, RefreshCw, X, Filter,
  Monitor, ChevronRight, Zap, LogIn, Eye, EyeOff,
  Globe, MousePointer2, ShoppingCart, CreditCard, CheckCircle2,
  AlertTriangle, Search, ArrowRight, Package
} from 'lucide-react'
import { useShopAgent } from './hooks/useShopAgent'
import { ProductCard } from './components/ProductCard'
import { ChatMessage } from './components/ChatMessage'
import { PurchaseModal } from './components/PurchaseModal'

const EXAMPLE_PROMPTS = [
  "Find Nike shoes under ₹7000 with 4+ rating",
  "Best wireless earbuds under ₹3000",
  "Samsung 5G phone under ₹20000",
  "Adidas running shoes size 10 under ₹5000",
  "Gaming chair under ₹15000",
]

const STEP_ICONS = {
  open: Globe, navigate: Globe, loaded: CheckCircle2, search_page: Search,
  login_required: LogIn, login_page: LogIn, credentials_entered: LogIn,
  login_done: CheckCircle2, logging_in: LogIn, finding_button: MousePointer2,
  cart_added: ShoppingCart, buy_now_clicked: Zap, checkout_start: CreditCard,
  cart_page: ShoppingCart, checkout_page: CheckCircle2, address_required: Package,
  checkout_error: AlertTriangle, manual_required: Eye, start: Bot, login: LogIn,
}

const STEP_COLORS = {
  loaded: '#00c853', search_page: '#00c853', cart_added: '#00c853',
  checkout_page: '#00c853', login_done: '#00c853',
  login_required: '#ff9900', login: '#ff9900', login_page: '#ff9900',
  credentials_entered: '#ff9900', logging_in: '#ff9900',
  checkout_error: '#ff4d4d', manual_required: '#ff4d4d',
  finding_button: '#a78bfa', buy_now_clicked: '#a78bfa',
  start: '#a78bfa', navigate: '#7090c0', open: '#7090c0',
  cart_page: '#2874f0', checkout_start: '#2874f0',
}

export default function App() {
  const [input, setInput] = useState('')
  const [sortBy, setSortBy] = useState('relevance')
  const [view, setView] = useState('chat') // 'chat' | 'browser' | 'products'
  const [loginForm, setLoginForm] = useState({ email: '', password: '', show: false })
  const [showPassword, setShowPassword] = useState(false)
  const chatEndRef = useRef(null)
  const browserEndRef = useRef(null)
  const inputRef = useRef(null)

  const {
    messages, products, status, agentStatus,
    purchaseFlow, platforms, selectedPlatforms, setSelectedPlatforms,
    browserSteps, liveScreenshot, browserOpen, loginRequired,
    sendMessage, sendSearch, selectProduct,
    confirmPurchase, submitCredentials, setPurchaseFlow, setLoginRequired, API_URL,
  } = useShopAgent()

  // Auto-switch to browser view when agent opens browser
  useEffect(() => {
    if (browserOpen) setView('browser')
  }, [browserOpen])

  // Switch to products when results arrive
  useEffect(() => {
    if (products.length > 0) setView('products')
  }, [products.length])

  // Auto-switch to browser when automation starts
  useEffect(() => {
    if (loginRequired) setView('browser')
  }, [loginRequired])

  useEffect(() => {
    if (view === 'chat') chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, agentStatus, view])

  useEffect(() => {
    if (view === 'browser') browserEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [browserSteps, view])

  const handleSubmit = useCallback(() => {
    if (!input.trim() || status === 'searching') return
    const text = input.trim()
    setInput('')
    sendSearch(text)
    setView('chat')
  }, [input, status, sendSearch])

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit() }
  }

  const handleCredentials = () => {
    if (!loginForm.email || !loginForm.password) return
    submitCredentials(loginForm.email, loginForm.password)
    setLoginForm({ email: '', password: '', show: false })
    setLoginRequired(null)
  }

  const sortedProducts = [...products].sort((a, b) => {
    if (sortBy === 'price_asc') return a.price - b.price
    if (sortBy === 'price_desc') return b.price - a.price
    if (sortBy === 'rating') return (b.rating || 0) - (a.rating || 0)
    return 0
  })

  const isSearching = status === 'searching'
  const isConnected = status !== 'disconnected' && status !== 'error'
  const hasProducts = products.length > 0
  const hasBrowserActivity = browserSteps.length > 0

  const platformColor = (p) => p === 'flipkart' ? '#2874f0' : '#ff9900'

  return (
    <div style={{
      display: 'flex', height: '100vh', background: '#060610',
      fontFamily: '"DM Sans", "Space Grotesk", sans-serif', overflow: 'hidden',
      color: '#e0e0f0',
    }}>

      {/* ── LEFT SIDEBAR ─── */}
      <div style={{
        width: 320, minWidth: 300, maxWidth: 340,
        display: 'flex', flexDirection: 'column',
        borderRight: '1px solid #111128',
        background: '#070712',
      }}>
        {/* Header */}
        <div style={{
          padding: '14px 16px 12px', borderBottom: '1px solid #111128',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{
              width: 34, height: 34, borderRadius: 10,
              background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <ShoppingBag size={16} color="#fff" />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 14, letterSpacing: '-0.3px', color: '#fff' }}>ShopAgent</div>
              <div style={{ fontSize: 10, color: isConnected ? '#00c853' : '#ff4d4d', display: 'flex', alignItems: 'center', gap: 3 }}>
                <span style={{ width: 5, height: 5, borderRadius: '50%', background: isConnected ? '#00c853' : '#ff4d4d', display: 'inline-block' }} />
                {isConnected ? 'AI Ready' : 'Connecting…'}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 5 }}>
            {['flipkart', 'amazon'].map(p => {
              const on = selectedPlatforms.includes(p)
              return (
                <button key={p} onClick={() => setSelectedPlatforms(prev =>
                  prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p]
                )} style={{
                  padding: '3px 8px', fontSize: 10, fontWeight: 700,
                  borderRadius: 6, cursor: 'pointer', transition: 'all 0.15s',
                  background: on ? platformColor(p) + '18' : '#0d0d1a',
                  border: `1px solid ${on ? platformColor(p) + '44' : '#1a1a2e'}`,
                  color: on ? platformColor(p) : '#444',
                  textTransform: 'capitalize', fontFamily: 'inherit',
                }}>
                  {p}
                </button>
              )
            })}
          </div>
        </div>

        {/* Tab switcher */}
        <div style={{ display: 'flex', padding: '8px 12px', gap: 4, borderBottom: '1px solid #111128' }}>
          {[
            { key: 'chat', label: 'Chat', icon: Bot },
            { key: 'browser', label: 'Browser', icon: Monitor, badge: hasBrowserActivity },
            { key: 'products', label: `Products${hasProducts ? ` (${products.length})` : ''}`, icon: ShoppingBag, badge: hasProducts },
          ].map(({ key, label, icon: Icon, badge }) => (
            <button key={key} onClick={() => setView(key)} style={{
              flex: 1, padding: '6px 4px', fontSize: 11, fontWeight: 600,
              borderRadius: 7, cursor: 'pointer', transition: 'all 0.15s',
              background: view === key ? '#1a1a35' : 'transparent',
              border: `1px solid ${view === key ? '#2a2a55' : 'transparent'}`,
              color: view === key ? '#a78bfa' : '#555',
              fontFamily: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
              position: 'relative',
            }}>
              <Icon size={11} />
              {label}
              {badge && key !== 'chat' && (
                <span style={{
                  position: 'absolute', top: 2, right: 4,
                  width: 5, height: 5, borderRadius: '50%',
                  background: key === 'browser' && isSearching ? '#ff9900' : '#00c853',
                  animation: key === 'browser' && isSearching ? 'pulse 1s ease infinite' : 'none',
                }} />
              )}
            </button>
          ))}
        </div>

        {/* Content area */}
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>

          {/* ── CHAT VIEW ── */}
          {view === 'chat' && (
            <div style={{ flex: 1, padding: '14px 14px 8px' }}>
              {messages.length === 0 && (
                <div style={{ textAlign: 'center', paddingTop: 30 }}>
                  <div style={{
                    width: 52, height: 52, margin: '0 auto 14px',
                    background: '#0f0f25', border: '1px solid #1e1e3e',
                    borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <Bot size={24} color="#a78bfa" />
                  </div>
                  <p style={{ fontSize: 14, fontWeight: 600, color: '#e0e0f0', marginBottom: 4 }}>AI Shopping Assistant</p>
                  <p style={{ fontSize: 11, color: '#444', marginBottom: 18, lineHeight: 1.6 }}>
                    I browse real websites, handle login, add to cart & checkout for you.
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {EXAMPLE_PROMPTS.map((p, i) => (
                      <button key={i} onClick={() => { setInput(p); inputRef.current?.focus() }} style={{
                        padding: '8px 12px', background: '#0c0c1e',
                        border: '1px solid #181830', borderRadius: 9,
                        color: '#666', fontSize: 11, cursor: 'pointer',
                        textAlign: 'left', fontFamily: 'inherit', transition: 'all 0.15s',
                      }}
                        onMouseEnter={e => { e.currentTarget.style.borderColor = '#a78bfa33'; e.currentTarget.style.color = '#aaa' }}
                        onMouseLeave={e => { e.currentTarget.style.borderColor = '#181830'; e.currentTarget.style.color = '#666' }}>
                        <ChevronRight size={10} style={{ marginRight: 5, verticalAlign: 'middle', opacity: 0.4 }} />{p}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map(msg => <ChatMessage key={msg.id} message={msg} />)}
              {isSearching && agentStatus && (
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '7px 11px', background: '#0f0f1e',
                  borderRadius: 9, marginBottom: 10, border: '1px solid #1a1a2e',
                }}>
                  <div style={{ display: 'flex', gap: 3 }}>
                    {[0, 1, 2].map(i => (
                      <div key={i} style={{
                        width: 5, height: 5, borderRadius: '50%', background: '#a78bfa',
                        animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite`,
                      }} />
                    ))}
                  </div>
                  <span style={{ fontSize: 11, color: '#666' }}>{agentStatus}</span>
                </div>
              )}
              {isSearching && (
                <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
                  {Object.entries(platforms).map(([p, state]) => {
                    if (!selectedPlatforms.includes(p)) return null
                    const color = platformColor(p)
                    return (
                      <div key={p} style={{
                        flex: 1, padding: '6px 10px', background: '#0c0c1e',
                        border: `1px solid ${state === 'loading' ? color + '44' : '#181830'}`,
                        borderRadius: 8, display: 'flex', alignItems: 'center', gap: 7,
                      }}>
                        <span style={{
                          width: 6, height: 6, borderRadius: '50%',
                          background: state === 'loading' ? color : state === 'done' ? '#00c853' : '#2a2a3a',
                          display: 'inline-block', transition: 'background 0.3s',
                          animation: state === 'loading' ? 'pulse 1s ease infinite' : 'none',
                        }} />
                        <span style={{ fontSize: 10, color: state === 'done' ? '#00c853' : '#555', textTransform: 'capitalize' }}>{p}</span>
                      </div>
                    )
                  })}
                </div>
              )}
              <div ref={chatEndRef} />
            </div>
          )}

          {/* ── BROWSER VIEW ── */}
          {view === 'browser' && (
            <div style={{ flex: 1, padding: '10px 12px 8px' }}>
              {!hasBrowserActivity && (
                <div style={{ textAlign: 'center', paddingTop: 40, color: '#333' }}>
                  <Monitor size={32} style={{ margin: '0 auto 10px', display: 'block', opacity: 0.3 }} />
                  <p style={{ fontSize: 11 }}>Browser activity will appear here when agent starts</p>
                </div>
              )}
              {browserSteps.map((step, i) => {
                const Icon = STEP_ICONS[step.event] || Globe
                const color = STEP_COLORS[step.event] || '#556'
                const isLatest = i === browserSteps.length - 1
                return (
                  <div key={step.id} style={{
                    display: 'flex', gap: 10, marginBottom: 10,
                    opacity: isLatest ? 1 : 0.6,
                    animation: isLatest ? 'fadeIn 0.25s ease' : 'none',
                  }}>
                    <div style={{
                      width: 24, height: 24, borderRadius: 7, flexShrink: 0,
                      background: color + '18', border: `1px solid ${color}33`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <Icon size={11} color={color} />
                    </div>
                    <div style={{ flex: 1 }}>
                      <p style={{ fontSize: 11, color: '#aaa', lineHeight: 1.4, marginBottom: 4 }}>{step.message}</p>
                      {step.screenshot && (
                        <img
                          src={`${API_URL}/screenshot/${step.screenshot}`}
                          alt="browser"
                          style={{
                            width: '100%', borderRadius: 8,
                            border: '1px solid #1a1a2e',
                            maxHeight: 160, objectFit: 'cover',
                            objectPosition: 'top',
                          }}
                          onError={e => e.target.style.display = 'none'}
                        />
                      )}
                    </div>
                  </div>
                )
              })}
              {/* Login form if needed */}
              {loginRequired && (
                <div style={{
                  margin: '10px 0', padding: 14, background: '#0f0f1e',
                  border: '1px solid #ff990033', borderRadius: 12,
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                    <LogIn size={14} color="#ff9900" />
                    <span style={{ fontSize: 12, fontWeight: 600, color: '#ff9900' }}>
                      {loginRequired.platform.charAt(0).toUpperCase() + loginRequired.platform.slice(1)} Login Required
                    </span>
                  </div>
                  <p style={{ fontSize: 11, color: '#666', marginBottom: 12, lineHeight: 1.5 }}>
                    Enter your credentials to continue. They're used only for this session.
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    <input
                      type="email"
                      placeholder="Email / Phone"
                      value={loginForm.email}
                      onChange={e => setLoginForm(f => ({ ...f, email: e.target.value }))}
                      style={{
                        padding: '8px 11px', background: '#0c0c1a',
                        border: '1px solid #222240', borderRadius: 8,
                        color: '#e0e0f0', fontSize: 12, outline: 'none', fontFamily: 'inherit',
                      }}
                    />
                    <div style={{ position: 'relative' }}>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Password"
                        value={loginForm.password}
                        onChange={e => setLoginForm(f => ({ ...f, password: e.target.value }))}
                        onKeyDown={e => e.key === 'Enter' && handleCredentials()}
                        style={{
                          width: '100%', padding: '8px 34px 8px 11px', background: '#0c0c1a',
                          border: '1px solid #222240', borderRadius: 8,
                          color: '#e0e0f0', fontSize: 12, outline: 'none', fontFamily: 'inherit',
                          boxSizing: 'border-box',
                        }}
                      />
                      <button onClick={() => setShowPassword(s => !s)} style={{
                        position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)',
                        background: 'none', border: 'none', cursor: 'pointer', color: '#555', padding: 0,
                      }}>
                        {showPassword ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>
                    </div>
                    <button onClick={handleCredentials} style={{
                      padding: '9px', background: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
                      border: 'none', borderRadius: 8, color: '#fff', fontSize: 12,
                      fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                    }}>
                      <LogIn size={13} /> Login & Continue
                    </button>
                    <button onClick={() => { setLoginRequired(null) }} style={{
                      padding: '7px', background: 'none',
                      border: '1px solid #1a1a2e', borderRadius: 8, color: '#555',
                      fontSize: 11, cursor: 'pointer', fontFamily: 'inherit',
                    }}>
                      Skip — I'll complete manually
                    </button>
                  </div>
                </div>
              )}
              {isSearching && hasBrowserActivity && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 0' }}>
                  {[0, 1, 2].map(i => (
                    <div key={i} style={{
                      width: 4, height: 4, borderRadius: '50%', background: '#a78bfa',
                      animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite`,
                    }} />
                  ))}
                  <span style={{ fontSize: 10, color: '#555' }}>Agent working…</span>
                </div>
              )}
              <div ref={browserEndRef} />
            </div>
          )}

          {/* ── PRODUCTS VIEW ── */}
          {view === 'products' && (
            <div style={{ flex: 1, padding: '10px 12px' }}>
              {hasProducts ? (
                <>
                  {/* Sort bar */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 12, flexWrap: 'wrap' }}>
                    <Filter size={11} color="#444" />
                    {[
                      { key: 'relevance', label: 'Best' },
                      { key: 'price_asc', label: '↑ Price' },
                      { key: 'price_desc', label: '↓ Price' },
                      { key: 'rating', label: '★ Rating' },
                    ].map(s => (
                      <button key={s.key} onClick={() => setSortBy(s.key)} style={{
                        padding: '3px 8px', fontSize: 10, borderRadius: 6,
                        background: sortBy === s.key ? '#1a1a35' : 'transparent',
                        border: `1px solid ${sortBy === s.key ? '#a78bfa44' : '#181830'}`,
                        color: sortBy === s.key ? '#a78bfa' : '#555',
                        cursor: 'pointer', fontFamily: 'inherit',
                      }}>
                        {s.label}
                      </button>
                    ))}
                  </div>
                  {sortedProducts.map((p, i) => (
                    <ProductCard key={p.id} product={p} index={i} onSelect={selectProduct} compact />
                  ))}
                </>
              ) : (
                <div style={{ textAlign: 'center', paddingTop: 40, color: '#333' }}>
                  <ShoppingBag size={32} style={{ margin: '0 auto 10px', display: 'block', opacity: 0.3 }} />
                  <p style={{ fontSize: 11 }}>No products yet — run a search first</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Input */}
        <div style={{ padding: '10px 12px', borderTop: '1px solid #111128' }}>
          <div style={{
            display: 'flex', background: '#0c0c1e',
            border: `1px solid ${isSearching ? '#a78bfa33' : '#181830'}`,
            borderRadius: 12, overflow: 'hidden', transition: 'border-color 0.2s',
          }}>
            <input
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder="Search products…"
              disabled={isSearching || !isConnected}
              style={{
                flex: 1, padding: '10px 12px', background: 'none',
                border: 'none', color: '#e0e0f0', fontSize: 12,
                outline: 'none', fontFamily: 'inherit',
              }}
            />
            <button onClick={handleSubmit} disabled={!input.trim() || isSearching || !isConnected} style={{
              padding: '10px 14px',
              background: input.trim() && !isSearching ? 'linear-gradient(135deg, #7c3aed, #4f46e5)' : 'transparent',
              border: 'none', cursor: input.trim() ? 'pointer' : 'not-allowed',
              display: 'flex', alignItems: 'center', transition: 'background 0.2s',
            }}>
              {isSearching
                ? <RefreshCw size={14} color="#555" style={{ animation: 'spin 1s linear infinite' }} />
                : <Send size={14} color={input.trim() ? '#fff' : '#333'} />}
            </button>
          </div>
        </div>
      </div>

      {/* ── RIGHT PANEL: LIVE BROWSER VIEW ── */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: '#050510' }}>

        {/* Browser chrome bar */}
        <div style={{
          padding: '10px 16px', borderBottom: '1px solid #111128',
          display: 'flex', alignItems: 'center', gap: 12,
          background: '#070712',
        }}>
          {/* Traffic lights */}
          <div style={{ display: 'flex', gap: 5 }}>
            {['#ff5f56', '#ffbd2e', '#27c93f'].map(c => (
              <div key={c} style={{ width: 11, height: 11, borderRadius: '50%', background: c, opacity: 0.8 }} />
            ))}
          </div>

          {/* URL bar */}
          <div style={{
            flex: 1, padding: '5px 12px', background: '#0c0c1e',
            border: '1px solid #181830', borderRadius: 8,
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            <Globe size={11} color={isSearching ? '#00c853' : '#444'} style={{
              animation: isSearching ? 'spin 2s linear infinite' : 'none', flexShrink: 0,
            }} />
            <span style={{ fontSize: 11, color: '#444', flex: 1, fontFamily: 'monospace' }}>
              {isSearching
                ? (agentStatus || 'Agent browsing…')
                : liveScreenshot ? 'Page loaded' : 'Waiting for agent…'}
            </span>
            {isSearching && (
              <div style={{
                width: 60, height: 3, background: '#1a1a2e', borderRadius: 2, overflow: 'hidden',
              }}>
                <div style={{
                  height: '100%', background: '#7c3aed', borderRadius: 2,
                  animation: 'loadbar 1.5s ease-in-out infinite',
                }} />
              </div>
            )}
          </div>

          {/* Status badge */}
          <div style={{
            padding: '3px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700,
            background: isSearching ? '#7c3aed18' : '#0f0f1e',
            border: `1px solid ${isSearching ? '#7c3aed44' : '#181830'}`,
            color: isSearching ? '#a78bfa' : '#333',
            display: 'flex', alignItems: 'center', gap: 5,
          }}>
            <Bot size={10} />
            {isSearching ? 'Agent Active' : 'Standby'}
          </div>
        </div>

        {/* Main viewport */}
        <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
          {liveScreenshot ? (
            <div style={{ width: '100%', height: '100%', position: 'relative' }}>
              <img
                key={liveScreenshot}
                src={`${API_URL}/screenshot/${liveScreenshot}`}
                alt="Live browser"
                style={{
                  width: '100%', height: '100%',
                  objectFit: 'cover', objectPosition: 'top',
                  animation: 'fadeIn 0.3s ease',
                }}
                onError={e => e.target.style.display = 'none'}
              />
              {/* Agent cursor overlay */}
              {isSearching && (
                <div style={{
                  position: 'absolute', bottom: 20, right: 20,
                  padding: '6px 12px', background: 'rgba(0,0,0,0.85)',
                  borderRadius: 8, display: 'flex', alignItems: 'center', gap: 7,
                  border: '1px solid #2a2a3a', backdropFilter: 'blur(4px)',
                }}>
                  <MousePointer2 size={12} color="#a78bfa" style={{ animation: 'bounce 1s ease-in-out infinite' }} />
                  <span style={{ fontSize: 11, color: '#a78bfa' }}>
                    {browserSteps.length > 0 ? browserSteps[browserSteps.length - 1].message : 'Agent navigating…'}
                  </span>
                </div>
              )}
            </div>
          ) : (
            /* Empty state — waiting */
            <div style={{
              height: '100%', display: 'flex', flexDirection: 'column',
              alignItems: 'center', justifyContent: 'center', gap: 16,
            }}>
              <div style={{
                width: 80, height: 80, borderRadius: 20,
                background: '#0c0c1e', border: '1px solid #181830',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <Monitor size={36} color="#1e1e3e" />
              </div>
              <div style={{ textAlign: 'center' }}>
                <p style={{ fontSize: 15, fontWeight: 600, color: '#2a2a4a', marginBottom: 6 }}>Browser Agent</p>
                <p style={{ fontSize: 12, color: '#1a1a2a', lineHeight: 1.6, maxWidth: 320 }}>
                  When you search for a product, the AI will browse<br />
                  real sites here in real time — live screenshots streaming.
                </p>
              </div>
              {/* Flow diagram */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8 }}>
                {[
                  { icon: Search, label: 'Search', color: '#4f46e5' },
                  { icon: Globe, label: 'Browse', color: '#7c3aed' },
                  { icon: LogIn, label: 'Login', color: '#ff9900' },
                  { icon: ShoppingCart, label: 'Add Cart', color: '#2874f0' },
                  { icon: CreditCard, label: 'Checkout', color: '#00c853' },
                ].map(({ icon: Icon, label, color }, i, arr) => (
                  <React.Fragment key={label}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
                      <div style={{
                        width: 36, height: 36, borderRadius: 10, background: color + '14',
                        border: `1px solid ${color}33`, display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        <Icon size={16} color={color} />
                      </div>
                      <span style={{ fontSize: 9, color: '#333', fontWeight: 600 }}>{label}</span>
                    </div>
                    {i < arr.length - 1 && <ArrowRight size={12} color="#1e1e3e" />}
                  </React.Fragment>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Step timeline strip at bottom */}
        {hasBrowserActivity && (
          <div style={{
            borderTop: '1px solid #111128', padding: '10px 16px',
            background: '#070712', maxHeight: 140, overflowY: 'auto',
          }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {browserSteps.slice(-6).map((step, i) => {
                const Icon = STEP_ICONS[step.event] || Globe
                const color = STEP_COLORS[step.event] || '#445'
                const isLatest = i === browserSteps.slice(-6).length - 1
                return (
                  <div key={step.id} style={{
                    display: 'flex', alignItems: 'center', gap: 9,
                    opacity: isLatest ? 1 : 0.45,
                    animation: isLatest ? 'slideIn 0.2s ease' : 'none',
                  }}>
                    <div style={{
                      width: 18, height: 18, borderRadius: 5, flexShrink: 0,
                      background: color + '18', border: `1px solid ${color}33`,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <Icon size={9} color={color} />
                    </div>
                    <span style={{ fontSize: 10, color: isLatest ? '#888' : '#444', flex: 1 }}>{step.message}</span>
                    {step.screenshot && (
                      <img
                        src={`${API_URL}/screenshot/${step.screenshot}`}
                        style={{ width: 50, height: 28, objectFit: 'cover', objectPosition: 'top', borderRadius: 4, border: '1px solid #1a1a2e' }}
                        onError={e => e.target.style.display = 'none'}
                      />
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* Purchase Modal */}
      <PurchaseModal
        flow={purchaseFlow}
        onConfirm={confirmPurchase}
        onCancel={() => { setPurchaseFlow(null); confirmPurchase(false) }}
        apiUrl={API_URL}
      />

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap');
        @keyframes bounce { 0%,60%,100%{transform:translateY(0)} 30%{transform:translateY(-5px)} }
        @keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }
        @keyframes fadeIn { from{opacity:0} to{opacity:1} }
        @keyframes slideIn { from{opacity:0;transform:translateY(4px)} to{opacity:1;transform:translateY(0)} }
        @keyframes loadbar {
          0%{width:0%;margin-left:0}
          50%{width:60%;margin-left:20%}
          100%{width:0%;margin-left:100%}
        }
        ::-webkit-scrollbar{width:4px}
        ::-webkit-scrollbar-track{background:transparent}
        ::-webkit-scrollbar-thumb{background:#1a1a2e;border-radius:2px}
        * { box-sizing: border-box; }
      `}</style>
    </div>
  )
}
