import React from 'react'
import { X, ExternalLink, ShoppingBag, Star } from 'lucide-react'

export function PurchaseModal({ flow, onConfirm, onCancel, apiUrl }) {
  if (!flow) return null

  const { product, stage, screenshot, actionUrl, platform } = flow
  const platformColor = platform === 'flipkart' ? '#2874f0' : '#ff9900'

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: 'rgba(0,0,0,0.85)',
      backdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 20,
    }}>
      <div style={{
        background: '#0f0f1a',
        border: '1px solid #2a2a4a',
        borderRadius: 20,
        width: '100%',
        maxWidth: 480,
        overflow: 'hidden',
        boxShadow: '0 40px 80px rgba(0,0,0,0.6)',
      }}>
        {/* Header */}
        <div style={{
          padding: '16px 20px',
          borderBottom: '1px solid #1a1a2e',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShoppingBag size={18} color="#a78bfa" />
            <span style={{ fontFamily: 'Syne, sans-serif', fontWeight: 700, fontSize: 15, color: '#fff' }}>
              {stage === 'ready' ? 'Ready to Purchase!' : 'Confirm Purchase'}
            </span>
          </div>
          <button onClick={onCancel} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#555' }}>
            <X size={18} />
          </button>
        </div>

        {/* Product info */}
        <div style={{ padding: '20px', display: 'flex', gap: 14, alignItems: 'flex-start' }}>
          {product.image_url && (
            <img
              src={product.image_url}
              alt={product.title}
              style={{ width: 80, height: 80, objectFit: 'contain', borderRadius: 10, background: '#fff', padding: 4, flexShrink: 0 }}
              onError={e => e.target.style.display = 'none'}
            />
          )}
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: 13, color: '#c0c0d0', marginBottom: 8, lineHeight: 1.4 }}>
              {product.title}
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 22, fontWeight: 700, color: '#fff', fontFamily: 'Syne, sans-serif' }}>
                ₹{product.price?.toLocaleString('en-IN')}
              </span>
              {product.rating && (
                <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#ffd700' }}>
                  <Star size={11} fill="#ffd700" />
                  {product.rating}
                </span>
              )}
            </div>
            <span style={{
              display: 'inline-block', marginTop: 6,
              fontSize: 11, fontWeight: 700,
              padding: '2px 8px', borderRadius: 6,
              background: platformColor + '22',
              color: platformColor,
              textTransform: 'uppercase', letterSpacing: '0.5px',
            }}>
              {platform}
            </span>
          </div>
        </div>

        {/* Screenshot preview */}
        {screenshot && (
          <div style={{ padding: '0 20px 16px' }}>
            <img
              src={`${apiUrl}/screenshot/${screenshot}`}
              alt="Product page"
              style={{ width: '100%', borderRadius: 10, border: '1px solid #2a2a4a', maxHeight: 180, objectFit: 'cover' }}
            />
            <p style={{ fontSize: 11, color: '#555', marginTop: 6, textAlign: 'center' }}>Product page preview</p>
          </div>
        )}

        {/* Message */}
        <div style={{ padding: '0 20px 16px' }}>
          <p style={{ fontSize: 13, color: '#888', lineHeight: 1.5 }}>
            {flow.message}
          </p>
        </div>

        {/* Actions */}
        <div style={{ padding: '0 20px 20px', display: 'flex', gap: 10 }}>
          {stage === 'confirm' && (
            <>
              <button
                onClick={() => onConfirm(true)}
                style={{
                  flex: 1, padding: '12px',
                  background: 'linear-gradient(135deg, #a78bfa, #7c3aed)',
                  border: 'none', borderRadius: 12,
                  color: '#fff', fontSize: 14, fontWeight: 700,
                  cursor: 'pointer', fontFamily: 'Space Grotesk, sans-serif',
                }}
              >
                ✓ Yes, Proceed
              </button>
              <button
                onClick={onCancel}
                style={{
                  flex: 1, padding: '12px',
                  background: '#1a1a2e', border: '1px solid #2a2a4a',
                  borderRadius: 12, color: '#888', fontSize: 14, fontWeight: 600,
                  cursor: 'pointer', fontFamily: 'Space Grotesk, sans-serif',
                }}
              >
                Cancel
              </button>
            </>
          )}

          {stage === 'ready' && (
            <>
              <a
                href={actionUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  flex: 1, padding: '12px',
                  background: `linear-gradient(135deg, ${platformColor}, ${platformColor}cc)`,
                  border: 'none', borderRadius: 12,
                  color: '#fff', fontSize: 14, fontWeight: 700,
                  cursor: 'pointer', textDecoration: 'none',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                  fontFamily: 'Space Grotesk, sans-serif',
                }}
              >
                <ExternalLink size={14} />
                Complete on {platform?.charAt(0).toUpperCase() + platform?.slice(1)}
              </a>
              <button
                onClick={onCancel}
                style={{
                  padding: '12px 16px',
                  background: '#1a1a2e', border: '1px solid #2a2a4a',
                  borderRadius: 12, color: '#888', fontSize: 14,
                  cursor: 'pointer',
                }}
              >
                <X size={14} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
