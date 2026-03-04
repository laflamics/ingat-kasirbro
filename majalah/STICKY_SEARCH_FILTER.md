# Sticky Search & Category Filter - POS

## Overview
Search bar dan category filter yang tetap terlihat (sticky) saat user scroll di halaman POS, memudahkan pencarian dan filtering produk tanpa perlu scroll ke atas.

## Fitur

### 1. Sticky Position
- **Position**: Sticky di bagian atas products section
- **Top**: 0px dari viewport
- **Z-index**: 10 (di atas products grid)
- **Background**: var(--bg-primary) untuk menutupi content di bawahnya

### 2. Layout Structure
```
┌─────────────────────────────────────┐
│  Search Bar (Full Width)            │
├─────────────────────────────────────┤
│  [Semua] [Makanan] [Minuman] [+]    │ ← Horizontal scroll
└─────────────────────────────────────┘
        ↓ Sticky Border
┌─────────────────────────────────────┐
│  Product Grid (Scrollable)          │
│  [Product 1] [Product 2] [Product 3]│
│  [Product 4] [Product 5] [Product 6]│
│  ...                                 │
└─────────────────────────────────────┘
```

### 3. Components

#### Search Input
- **Flex**: 1 (takes available width)
- **Min Width**: 200px
- **Placeholder**: "Cari produk..."
- **Margin Bottom**: 12px (spacing from categories)

#### Category Buttons
- **Display**: Flex with horizontal scroll
- **Gap**: 8px between buttons
- **Overflow-X**: Auto (horizontal scroll on mobile)
- **White Space**: nowrap (prevent text wrap)
- **Padding Bottom**: 4px (space for scrollbar)

### 4. Visual Design
- **Padding Top**: 8px
- **Padding Bottom**: 16px
- **Border Bottom**: 1px solid var(--border-color)
- **Background**: Solid color to cover scrolling content
- **Margin Bottom**: 16px (spacing from products)

## Implementasi Teknis

### Sticky Container
```typescript
<div 
  style={{ 
    position: 'sticky',
    top: '0',
    zIndex: 10,
    background: 'var(--bg-primary)',
    paddingTop: '8px',
    paddingBottom: '16px',
    marginBottom: '16px',
    borderBottom: '1px solid var(--border-color)',
  }}
>
```

### Search Bar
```typescript
<div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '12px' }}>
  <input
    type="text"
    className="input"
    placeholder="Cari produk..."
    value={searchQuery}
    onChange={(e) => setSearchQuery(e.target.value)}
    style={{ flex: 1, minWidth: '200px' }}
  />
</div>
```

### Category Filter
```typescript
<div style={{ 
  display: 'flex', 
  gap: '8px', 
  flexWrap: 'wrap', 
  overflowX: 'auto', 
  paddingBottom: '4px' 
}}>
  <button
    className={`btn ${selectedCategory === 'all' ? 'btn-primary' : 'btn-secondary'}`}
    onClick={() => setSelectedCategory('all')}
    style={{ fontSize: '13px', padding: '8px 16px', whiteSpace: 'nowrap' }}
  >
    Semua
  </button>
  {/* More category buttons */}
</div>
```

## User Experience

### Desktop View
```
1. User scroll down products list
2. Search & filter tetap visible di atas
3. User bisa langsung search/filter tanpa scroll up
4. Smooth experience, no interruption
```

### Mobile View
```
1. User scroll down products list
2. Search & filter tetap visible di atas
3. Category buttons horizontal scroll (swipe left/right)
4. User bisa langsung search/filter tanpa scroll up
5. Combined with floating cart button for optimal UX
```

## Benefits

1. **Always Accessible**: Search & filter selalu terlihat
2. **No Scroll Back**: Tidak perlu scroll ke atas untuk search
3. **Efficient**: Cepat switch category saat browse
4. **Mobile Optimized**: Horizontal scroll untuk categories
5. **Visual Clarity**: Border bottom sebagai separator

## Styling Details

### Container
- **Position**: sticky
- **Top**: 0px
- **Z-index**: 10
- **Background**: var(--bg-primary)
- **Padding**: 8px top, 16px bottom
- **Border**: 1px solid var(--border-color) (bottom)

### Search Input
- **Flex**: 1
- **Min Width**: 200px
- **Full width on mobile**

### Category Buttons
- **Font Size**: 13px
- **Padding**: 8px 16px
- **White Space**: nowrap
- **Gap**: 8px
- **Overflow**: auto (horizontal scroll)

## Responsive Behavior

### Desktop (>= 1024px)
- Search bar full width
- Categories wrap to multiple rows if needed
- Sticky at top of products section

### Mobile (< 1024px)
- Search bar full width
- Categories horizontal scroll (single row)
- Sticky at top of viewport
- Works with floating cart button

## Performance

- **No Re-renders**: Only updates on search/category change
- **Smooth Scroll**: Native browser sticky positioning
- **Lightweight**: No JavaScript scroll listeners
- **GPU Accelerated**: CSS sticky position

## Browser Compatibility
- ✅ Chrome/Edge (Chromium)
- ✅ Safari (iOS/macOS)
- ✅ Firefox
- ✅ Mobile browsers (Android/iOS)

## Testing Checklist

### Desktop
- [ ] Sticky works when scrolling products
- [ ] Search input always visible
- [ ] Category buttons visible
- [ ] Border separator visible
- [ ] Background covers scrolling content

### Mobile
- [ ] Sticky works when scrolling products
- [ ] Search input full width
- [ ] Categories horizontal scroll
- [ ] Touch scroll smooth
- [ ] Works with floating cart button
- [ ] No overlap with mobile header

### Functionality
- [ ] Search works while sticky
- [ ] Category filter works while sticky
- [ ] Add category button works
- [ ] Smooth scroll behavior
- [ ] No layout shift

## Integration with Other Features

### Works With:
- ✅ Floating Cart Button (mobile)
- ✅ Table Manager (desktop sidebar)
- ✅ Product Grid (scrollable content)
- ✅ Category Modal (add new category)
- ✅ Back Navigation System

### Z-index Hierarchy:
```
1000+ : Modals (payment, receipt, etc)
999   : Floating cart button
100   : Mobile menu
10    : Sticky search/filter ← This
1     : Regular content
```
