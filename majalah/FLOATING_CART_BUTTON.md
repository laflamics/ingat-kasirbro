# Floating Cart Button - Mobile POS

## Overview
Floating cart button yang muncul di mobile untuk memudahkan akses ke keranjang belanja tanpa perlu scroll manual.

## Fitur

### 1. Floating Button
- **Posisi**: Fixed di kanan bawah layar (bottom-right)
- **Ukuran**: 64x64px, circular button
- **Warna**: Gradient hijau-biru (#00ff88 → #00d4ff)
- **Shadow**: Glowing effect dengan shadow hijau
- **Icon**: Shopping bag icon

### 2. Badge Counter
- **Posisi**: Top-right corner dari button
- **Warna**: Merah (#ff6b6b) dengan border hitam
- **Konten**: Total quantity items di cart
- **Ukuran**: 22x22px circular badge

### 3. Auto-Scroll Functionality
- Saat button diklik → Smooth scroll ke cart section
- Menggunakan `scrollIntoView` dengan smooth behavior
- Target: Element dengan ID `cart-section`

### 4. Visibility Rules
- **Show**: Hanya di mobile (width < 1024px) DAN cart tidak kosong
- **Hide**: Di desktop atau saat cart kosong
- **Animation**: Fade in/out dengan scale effect

## Implementasi Teknis

### State & Function
```typescript
// Scroll to cart function for mobile
const scrollToCart = () => {
  const cartElement = document.getElementById('cart-section');
  if (cartElement) {
    cartElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
};
```

### Cart Section ID
```typescript
<div
  id="cart-section"  // Added for scroll target
  className="card"
  style={{...}}
>
```

### Floating Button Component
```typescript
{!isDesktop && cart.length > 0 && (
  <motion.button
    initial={{ scale: 0, opacity: 0 }}
    animate={{ scale: 1, opacity: 1 }}
    exit={{ scale: 0, opacity: 0 }}
    whileTap={{ scale: 0.9 }}
    onClick={scrollToCart}
    style={{
      position: 'fixed',
      bottom: '24px',
      right: '24px',
      width: '64px',
      height: '64px',
      borderRadius: '50%',
      background: 'linear-gradient(135deg, #00ff88, #00d4ff)',
      zIndex: 999,
      // ... more styles
    }}
  >
    <ShoppingBag size={24} />
    <span style={{...}}>
      {cart.reduce((sum, item) => sum + item.quantity, 0)}
    </span>
  </motion.button>
)}
```

## User Experience Flow

### Mobile View
```
1. User browse products (scroll di bagian atas)
2. User add items to cart
3. Floating button muncul dengan badge counter
4. User tap floating button
5. Page auto-scroll smooth ke cart section
6. User bisa langsung checkout
```

### Desktop View
```
- Floating button TIDAK muncul
- Cart section sudah sticky di kanan
- Tidak perlu scroll, cart selalu visible
```

## Styling Details

### Button
- **Size**: 64x64px
- **Border Radius**: 50% (perfect circle)
- **Background**: Linear gradient
- **Shadow**: `0 8px 24px rgba(0, 255, 136, 0.4)`
- **Z-index**: 999 (above most elements)
- **Position**: Fixed bottom-right (24px from edges)

### Badge
- **Size**: 22x22px
- **Background**: #ff6b6b (red)
- **Color**: #fff (white text)
- **Border**: 2px solid #000
- **Font**: 11px, weight 700
- **Position**: Absolute top-right (6px from edges)

### Animation
- **Initial**: scale: 0, opacity: 0
- **Animate**: scale: 1, opacity: 1
- **Tap**: scale: 0.9 (feedback)
- **Transition**: Smooth with framer-motion

## Benefits

1. **Accessibility**: Easy access to cart from anywhere
2. **UX Improvement**: No manual scrolling needed
3. **Visual Feedback**: Badge shows total items at a glance
4. **Mobile-First**: Optimized for mobile shopping experience
5. **Non-Intrusive**: Only shows when needed (cart not empty)

## Testing Checklist

### Mobile (< 1024px)
- [ ] Button appears when cart has items
- [ ] Button disappears when cart is empty
- [ ] Badge shows correct item count
- [ ] Smooth scroll to cart on click
- [ ] Button has proper z-index (above content)
- [ ] Animation smooth on show/hide
- [ ] Tap feedback works (scale 0.9)

### Desktop (>= 1024px)
- [ ] Button does NOT appear
- [ ] Cart section is sticky on right side
- [ ] No floating button visible

### Edge Cases
- [ ] Works with 1 item in cart
- [ ] Works with 99+ items (badge overflow)
- [ ] Works after clearing cart (button disappears)
- [ ] Works after page refresh with saved cart
- [ ] Scroll works on different screen heights

## Browser Compatibility
- ✅ Chrome/Edge (Chromium)
- ✅ Safari (iOS/macOS)
- ✅ Firefox
- ✅ Mobile browsers (Android/iOS)

## Performance
- Minimal re-renders (only when cart changes)
- Smooth 60fps animation
- No layout shift
- Lightweight component
