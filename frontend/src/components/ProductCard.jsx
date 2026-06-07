import React from 'react'
import { Star, ShoppingCart, Zap, Tag } from 'lucide-react'

const PLATFORM_COLORS = {
  flipkart: { bg: '#0f1729', accent: '#2874f0', label: 'FK' },
  amazon:   { bg: '#1a120a', accent: '#ff9900', label: 'AMZ' },
}

export function ProductCard({ product, onSelect, index, compact = false }) {
  const platform = PLATFORM_COLORS[product.platform] || PLATFORM_COLORS.amazon
  const hasDiscount = product.discount_percent > 0

  if (compact) {
    return (
      <div onClick={() => onSelect(product)} style={{
        display: 'flex', gap: 10, padding: '10px 10px',
        background: '#0c0c1e', border: '1px solid #181830',
        borderRadius: 12, cursor: 'pointer', marginBottom: 8,
        transition: 'all 0.2s', animation: `fadeSlideUp 0.3s ${index * 50}ms ease forwards`,
        opacity: 0,
      }}
        onMouseEnter={e => { e.currentTarget.style.borderColor = platform.accent + '44'; e.currentTarget.style.background = '#0f0f22' }}
        onMouseLeave={e => { e.currentTarget.style.borderColor = '#181830'; e.currentTarget.style.background = '#0c0c1e' }}>
        {/* Thumbnail */}
        <div style={{
          width: 52, height: 52, flexShrink: 0, borderRadius: 8,
          background: '#fff', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {product.image_url
            ? <img src={product.image_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', padding: 4 }} onError={e => e.target.style.display = 'none'} />
            : <ShoppingCart size={22} color="#ccc" />}
        </div>
        {/* Info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{
            fontSize: 11, color: '#c0c0d0', lineHeight: 1.35, marginBottom: 5,
            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
          }}>{product.title}</p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>
              ₹{product.price.toLocaleString('en-IN')}
            </span>
            {hasDiscount && <span style={{ fontSize: 9, fontWeight: 700, color: '#00c853' }}>-{product.discount_percent}%</span>}
            {product.rating && (
              <span style={{ display: 'flex', alignItems: 'center', gap: 2, fontSize: 10, color: '#ffd700', marginLeft: 'auto' }}>
                <Star size={9} fill="#ffd700" />{product.rating}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 4 }}>
            <span style={{
              fontSize: 9, fontWeight: 700, padding: '1px 5px', borderRadius: 4,
              background: platform.accent + '22', color: platform.accent,
              textTransform: 'uppercase', letterSpacing: '0.3px',
            }}>{platform.label}</span>
          </div>
        </div>
        <button onClick={e => { e.stopPropagation(); onSelect(product) }} style={{
          padding: '0 8px', background: platform.accent + '22',
          border: `1px solid ${platform.accent}33`, borderRadius: 8,
          color: platform.accent, cursor: 'pointer', flexShrink: 0,
          display: 'flex', alignItems: 'center',
        }}>
          <Zap size={11} />
        </button>
        <style>{`@keyframes fadeSlideUp{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}`}</style>
      </div>
    )
  }

  return (
    <div onClick={() => onSelect(product)} className="product-card" style={{
      background: `linear-gradient(135deg, ${platform.bg} 0%, #111118 100%)`,
      border: `1px solid ${platform.accent}22`, borderRadius: 16,
      overflow: 'hidden', cursor: 'pointer', transition: 'all 0.25s cubic-bezier(0.34,1.56,0.64,1)',
      animationDelay: `${index * 60}ms`,
    }}>
      <div style={{ position: 'relative', background: '#fff', aspectRatio: '1', overflow: 'hidden' }}>
        {product.image_url
          ? <img src={product.image_url} alt={product.title} style={{ width: '100%', height: '100%', objectFit: 'contain', padding: 12 }} onError={e => e.target.style.display = 'none'} />
          : <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f5f5f5' }}><ShoppingCart size={40} color="#ccc" /></div>}
        <div style={{ position: 'absolute', top: 8, left: 8, background: platform.accent, color: '#fff', fontSize: 10, fontWeight: 700, padding: '3px 7px', borderRadius: 5, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          {platform.label}
        </div>
        {hasDiscount && <div style={{ position: 'absolute', top: 8, right: 8, background: '#00c853', color: '#fff', fontSize: 11, fontWeight: 700, padding: '2px 7px', borderRadius: 5 }}>-{product.discount_percent}%</div>}
      </div>
      <div style={{ padding: 14 }}>
        <p style={{ fontSize: 13, fontWeight: 500, lineHeight: 1.4, color: '#e8e8f0', marginBottom: 10, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', minHeight: 36 }}>
          {product.title}
        </p>
        {product.rating && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 8 }}>
            <Star size={12} fill="#ffd700" color="#ffd700" />
            <span style={{ fontSize: 12, fontWeight: 600, color: '#ffd700' }}>{product.rating}</span>
            {product.reviews_count && <span style={{ fontSize: 11, color: '#666' }}>({product.reviews_count.toLocaleString()})</span>}
          </div>
        )}
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 10 }}>
          <span style={{ fontSize: 20, fontWeight: 700, color: '#fff' }}>₹{product.price.toLocaleString('en-IN')}</span>
          {product.original_price > product.price && <span style={{ fontSize: 12, color: '#555', textDecoration: 'line-through' }}>₹{product.original_price.toLocaleString('en-IN')}</span>}
        </div>
        {product.delivery_info && <p style={{ fontSize: 11, color: '#00c853', marginBottom: 12 }}>{product.delivery_info.slice(0, 40)}</p>}
        <button style={{ width: '100%', padding: 9, background: `linear-gradient(135deg, ${platform.accent}, ${platform.accent}cc)`, border: 'none', borderRadius: 10, color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontFamily: 'inherit' }}
          onClick={e => { e.stopPropagation(); onSelect(product) }}>
          <Zap size={13} />Buy Now
        </button>
      </div>
      <style>{`
        .product-card:hover{transform:translateY(-4px) scale(1.01);border-color:${platform.accent}55 !important;box-shadow:0 20px 40px rgba(0,0,0,0.4)}
        @keyframes fadeSlideUp{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
        .product-card{animation:fadeSlideUp 0.4s ease forwards;opacity:0}
      `}</style>
    </div>
  )
}
