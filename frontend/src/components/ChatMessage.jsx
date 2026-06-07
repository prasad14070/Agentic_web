import React from 'react'
import { Bot, User, AlertCircle, CheckCircle, Search, Package } from 'lucide-react'

export function ChatMessage({ message }) {
  const isAgent = message.role === 'agent'

  const renderContent = () => {
    switch (message.type) {
      case 'search_start':
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Search size={14} color="#a78bfa" />
            <span dangerouslySetInnerHTML={{ __html: message.text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') }} />
          </div>
        )
      case 'platform_update':
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{
              width: 8, height: 8, borderRadius: '50%',
              background: message.platform === 'flipkart' ? '#2874f0' : '#ff9900',
              display: 'inline-block', flexShrink: 0
            }} />
            {message.text}
          </div>
        )
      case 'results':
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle size={14} color="#00c853" />
            <span style={{ color: '#00c853' }}>{message.text}</span>
          </div>
        )
      case 'purchase_confirm':
      case 'purchase_ready':
        return (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <Package size={14} color="#a78bfa" />
              <span dangerouslySetInnerHTML={{ __html: message.text.replace(/\*\*(.*?)\*\*/g, '<strong style="color:#fff">$1</strong>') }} />
            </div>
            {message.actionUrl && (
              <a
                href={message.actionUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  padding: '8px 16px', background: '#a78bfa', borderRadius: 8,
                  color: '#fff', fontSize: 13, fontWeight: 600,
                  textDecoration: 'none', marginTop: 8
                }}
              >
                Complete Purchase →
              </a>
            )}
          </div>
        )
      case 'error':
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#ff4d4d' }}>
            <AlertCircle size={14} />
            {message.text}
          </div>
        )
      default:
        return <span dangerouslySetInnerHTML={{ __html: message.text.replace(/\*\*(.*?)\*\*/g, '<strong style="color:#fff">$1</strong>') }} />
    }
  }

  return (
    <div style={{
      display: 'flex',
      flexDirection: isAgent ? 'row' : 'row-reverse',
      gap: 10,
      alignItems: 'flex-start',
      marginBottom: 12,
    }}>
      {/* Avatar */}
      <div style={{
        width: 32, height: 32, borderRadius: '10px',
        background: isAgent ? 'linear-gradient(135deg, #a78bfa, #7c3aed)' : '#1e1e2e',
        border: isAgent ? 'none' : '1px solid #333',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
      }}>
        {isAgent ? <Bot size={16} color="#fff" /> : <User size={16} color="#888" />}
      </div>

      {/* Bubble */}
      <div style={{
        maxWidth: '85%',
        padding: '10px 14px',
        borderRadius: isAgent ? '4px 14px 14px 14px' : '14px 4px 14px 14px',
        background: isAgent ? '#1a1a2e' : '#1e1e2e',
        border: `1px solid ${isAgent ? '#2a2a4a' : '#333'}`,
        fontSize: 13,
        lineHeight: 1.5,
        color: '#c0c0d0',
      }}>
        {renderContent()}
      </div>
    </div>
  )
}
