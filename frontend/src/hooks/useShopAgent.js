import { useEffect, useRef, useState, useCallback } from 'react'
import { v4 as uuidv4 } from 'uuid'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'
const WS_URL = API_URL.replace('http', 'ws')

export function useShopAgent() {
  const [messages, setMessages] = useState([])
  const [products, setProducts] = useState([])
  const [status, setStatus] = useState('disconnected')
  const [agentStatus, setAgentStatus] = useState('')
  const [purchaseFlow, setPurchaseFlow] = useState(null)
  const [platforms, setPlatforms] = useState({ flipkart: 'idle', amazon: 'idle' })
  const [selectedPlatforms, setSelectedPlatforms] = useState(['flipkart', 'amazon'])
  // New: browser live view
  const [browserSteps, setBrowserSteps] = useState([])
  const [liveScreenshot, setLiveScreenshot] = useState(null)
  const [browserOpen, setBrowserOpen] = useState(false)
  const [loginRequired, setLoginRequired] = useState(null)

  const wsRef = useRef(null)
  const sessionId = useRef(uuidv4())

  const addMessage = useCallback((msg) => {
    setMessages(prev => [...prev, { id: uuidv4(), timestamp: Date.now(), ...msg }])
  }, [])

  const addBrowserStep = useCallback((step) => {
    setBrowserSteps(prev => [...prev.slice(-19), { id: uuidv4(), ...step }])
    if (step.screenshot) setLiveScreenshot(step.screenshot)
  }, [])

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return
    const ws = new WebSocket(`${WS_URL}/ws/${sessionId.current}`)
    wsRef.current = ws

    ws.onopen = () => setStatus('connected')
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data)
      handleServerMessage(data)
    }
    ws.onclose = () => {
      setStatus('disconnected')
      setTimeout(connect, 3000)
    }
    ws.onerror = () => setStatus('error')
  }, [])

  const handleServerMessage = useCallback((data) => {
    switch (data.type) {
      case 'connected':
        setStatus('connected')
        break

      case 'thinking':
        setAgentStatus(data.message)
        setStatus('searching')
        break

      case 'status':
        setAgentStatus(data.message)
        if (data.platform) setPlatforms(prev => ({ ...prev, [data.platform]: 'loading' }))
        break

      case 'browser_open':
        setBrowserOpen(true)
        setBrowserSteps([])
        setLiveScreenshot(null)
        addBrowserStep({ event: 'open', message: data.message, icon: '🌐' })
        break

      case 'browser_step':
        addBrowserStep({ ...data, icon: getStepIcon(data.event) })
        if (data.event === 'loaded' || data.event === 'search_page') {
          setAgentStatus(data.message)
        }
        break

      case 'browser_automation_start':
        setBrowserOpen(true)
        setBrowserSteps([])
        setLiveScreenshot(null)
        addBrowserStep({ event: 'start', message: data.message, icon: '🤖' })
        setStatus('searching')
        break

      case 'login_required':
        setLoginRequired({ platform: data.platform, message: data.message, screenshot: data.screenshot })
        addBrowserStep({ event: 'login', message: data.message, screenshot: data.screenshot, icon: '🔐' })
        break

      case 'search_started':
        setStatus('searching')
        setProducts([])
        addMessage({ role: 'agent', type: 'search_start', text: data.message, intent: data.intent })
        break

      case 'platform_done':
        setPlatforms(prev => ({ ...prev, [data.platform]: 'done' }))
        addMessage({ role: 'agent', type: 'platform_update', text: data.message, platform: data.platform, count: data.count })
        if (data.screenshots?.length) setLiveScreenshot(data.screenshots[data.screenshots.length - 1])
        break

      case 'results':
        setStatus('done')
        setAgentStatus('')
        setProducts(data.products)
        setBrowserOpen(false)
        addMessage({ role: 'agent', type: 'results', text: data.message, count: data.total })
        setPlatforms({ flipkart: 'idle', amazon: 'idle' })
        break

      case 'no_results':
        setStatus('done')
        setAgentStatus('')
        setBrowserOpen(false)
        addMessage({ role: 'agent', type: 'text', text: data.message })
        break

      case 'message':
        addMessage({ role: 'agent', type: 'text', text: data.text })
        break

      case 'purchase_confirm':
        setPurchaseFlow({ stage: 'confirm', product: data.product, message: data.message })
        addMessage({ role: 'agent', type: 'purchase_confirm', text: data.message, product: data.product })
        break

      case 'purchase_ready':
        setStatus('done')
        setPurchaseFlow({
          stage: 'ready',
          product: data.product,
          screenshot: data.screenshot,
          actionUrl: data.action_url,
          checkoutUrl: data.checkout_url,
          step: data.step,
          platform: data.platform,
          message: data.message,
        })
        addMessage({ role: 'agent', type: 'purchase_ready', text: data.message, product: data.product, actionUrl: data.action_url })
        setBrowserOpen(false)
        break

      case 'error':
        setStatus('done')
        addMessage({ role: 'agent', type: 'error', text: `Error: ${data.message}` })
        break
    }
  }, [addMessage, addBrowserStep])

  const sendMessage = useCallback((text) => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) return
    addMessage({ role: 'user', type: 'text', text })
    wsRef.current.send(JSON.stringify({ type: 'chat', text }))
  }, [addMessage])

  const sendSearch = useCallback((prompt) => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) return
    setPlatforms({ flipkart: 'idle', amazon: 'idle' })
    setBrowserSteps([])
    setLiveScreenshot(null)
    wsRef.current.send(JSON.stringify({ type: 'search', prompt, platforms: selectedPlatforms }))
  }, [selectedPlatforms])

  const selectProduct = useCallback((product) => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) return
    wsRef.current.send(JSON.stringify({ type: 'purchase', product }))
  }, [])

  const confirmPurchase = useCallback((confirmed) => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) return
    wsRef.current.send(JSON.stringify({ type: 'confirm_purchase', confirmed }))
    if (!confirmed) setPurchaseFlow(null)
  }, [])

  const submitCredentials = useCallback((email, password) => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) return
    setLoginRequired(null)
    wsRef.current.send(JSON.stringify({ type: 'credentials', email, password }))
  }, [])

  useEffect(() => {
    connect()
    return () => wsRef.current?.close()
  }, [])

  return {
    messages, products, status, agentStatus,
    purchaseFlow, platforms, selectedPlatforms, setSelectedPlatforms,
    browserSteps, liveScreenshot, browserOpen, loginRequired,
    sendMessage, sendSearch, selectProduct, confirmPurchase, submitCredentials,
    setPurchaseFlow, setLoginRequired, API_URL,
  }
}

function getStepIcon(event) {
  const icons = {
    navigate: '🧭', loaded: '✅', search_page: '🔍', login_required: '🔐',
    login_page: '📋', credentials_entered: '⌨️', login_done: '🔓',
    logging_in: '🔐', finding_button: '🖱️', cart_added: '🛒',
    buy_now_clicked: '⚡', checkout_start: '💳', cart_page: '🛒',
    checkout_page: '🎉', address_required: '📍', checkout_error: '❌',
    manual_required: '👆', open: '🌐', start: '🤖', login: '🔐',
  }
  return icons[event] || '●'
}
