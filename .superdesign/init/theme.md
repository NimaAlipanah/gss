# Theme — mf-lims (04-mf-lims)

## Compact token summary (redesign target)

**Brand B (locked):** primary `#1D4F91` · action `#2F6FED` · soft `#EAF1FB` · bg `#F3F6FB`+grain · surface `#FFF` · border `#E6ECF5` · fg `#17212F` · muted `#66758A`  
**Sidebar:** `#1E3A5F`→`#254A73` gradient · active `#2F6FED`  
**Semantic:** ok `#237A57` · warn `#A9650A` · danger `#B43A3A` · info `#2D6EAA`  
**Radius:** card 16 · control 10–12  
**Shadow:** `0 8px 30px rgba(29,79,145,0.06)`  
**Font:** Vazirmatn  
**Motion:** hover ~165ms · enter 220ms · modal 220ms  

## Current codebase tokens (as-shipped, being redesigned toward Brand B)

See `frontends/assessment/04-mf-lims/src/globals.css` and `tailwind.config.js`.

### Raw: tailwind.config.js
```js
colors: {
  background: '#f8fafc', surface: '#ffffff', border: '#e2e8f0',
  brand: { DEFAULT: '#1e40af', hover: '#1d4ed8', foreground: '#ffffff' },
  sidebar: { DEFAULT: '#0f172a', accent: '#1e3a8a' },
  muted: '#64748b', foreground: '#0f172a',
  status: { 'safe-bg': '#dcfce7', 'safe-fg': '#15803d', ... }
}
fontFamily.sans: ['Vazirmatn', 'Tahoma', 'Segoe UI', 'sans-serif']
```

### Raw: globals.css :root (abbrev)
`--color-background #f4f6f9` · `--color-brand #1e3a8a` · `--color-sidebar #0f172a` · `--radius-card 14px` · `--elevation-card-shadow 0 1px 2px …`
