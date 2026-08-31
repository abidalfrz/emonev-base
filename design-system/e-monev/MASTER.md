# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/e-monev/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** E-Monev
**Generated:** 2026-08-29 19:40:03
**Category:** Government/Public Service
**Design Dials:** Variance 2/10 (Centered / Minimal) | Motion 2/10 (Subtle) | Density 7/10 (Standard)

---

## Global Rules

### Color Palette

| Role | Hex | CSS Variable |
|------|-----|--------------|
| Primary | `#1D4ED8` | `--color-primary` |
| On Primary | `#FFFFFF` | `--color-on-primary` |
| Primary Hover | `#1E40AF` | `--color-primary-hover` |
| Primary Soft | `#EFF6FF` | `--color-primary-soft` |
| Secondary | `#475569` | `--color-secondary` |
| On Secondary | `#FFFFFF` | `--color-on-secondary` |
| Accent/CTA | `#0F766E` | `--color-accent` |
| On Accent/CTA | `#FFFFFF` | `--color-on-accent` |
| Background | `#F8FAFC` | `--color-background` |
| Foreground | `#0F172A` | `--color-foreground` |
| Card | `#FFFFFF` | `--color-card` |
| Card Foreground | `#0F172A` | `--color-card-foreground` |
| Muted | `#F1F5F9` | `--color-muted` |
| Muted Foreground | `#475569` | `--color-muted-foreground` |
| Border | `#E2E8F0` | `--color-border` |
| Destructive | `#B91C1C` | `--color-destructive` |
| On Destructive | `#FFFFFF` | `--color-on-destructive` |
| Success | `#15803D` | `--color-success` |
| Warning | `#B45309` | `--color-warning` |
| Info | `#1D4ED8` | `--color-info` |
| Ring | `#2563EB` | `--color-ring` |

**Color Notes:** Light government dashboard with neutral slate surfaces, restrained
blue primary actions, limited teal accent, and semantic status colors. The default
product theme is light. Do not introduce gradients.

#### Workflow Status Colors

| Status | Text | Background | Border |
|--------|------|------------|--------|
| Draft | `#475569` | `#F1F5F9` | `#CBD5E1` |
| Submitted | `#1D4ED8` | `#EFF6FF` | `#BFDBFE` |
| In Review | `#B45309` | `#FFFBEB` | `#FDE68A` |
| Revision Requested | `#B91C1C` | `#FEF2F2` | `#FECACA` |
| Resubmitted | `#4338CA` | `#EEF2FF` | `#C7D2FE` |
| Verified | `#15803D` | `#F0FDF4` | `#BBF7D0` |

Always pair status color with a visible text label.

### Typography

- **Heading Font:** Inter
- **Body Font:** Inter
- **Weights:** 400 regular, 500 medium, 600 semibold, 700 bold
- **Mood:** neutral, efficient, readable, professional, data-oriented
- **Fallback:** `Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`

**Next.js setup:**
```tsx
import { Inter } from "next/font/google";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});
```

Apply this variable once in the root layout. Do not import fonts per page or through
an external stylesheet.

### Spacing Variables

*Density: 7/10 — Standard*

| Token | Value | Usage |
|-------|-------|-------|
| `--space-xs` | `4px` / `0.25rem` | Tight gaps |
| `--space-sm` | `8px` / `0.5rem` | Icon gaps, inline spacing |
| `--space-md` | `16px` / `1rem` | Standard padding |
| `--space-lg` | `24px` / `1.5rem` | Section padding |
| `--space-xl` | `32px` / `2rem` | Large gaps |
| `--space-2xl` | `48px` / `3rem` | Section margins |
| `--space-3xl` | `64px` / `4rem` | Hero padding |

### Shadow Depths

| Level | Value | Usage |
|-------|-------|-------|
| `--shadow-sm` | `0 1px 2px rgba(0,0,0,0.05)` | Subtle lift |
| `--shadow-md` | `0 4px 6px rgba(0,0,0,0.1)` | Cards, buttons |
| `--shadow-lg` | `0 10px 15px rgba(0,0,0,0.1)` | Modals, dropdowns |
| `--shadow-xl` | `0 20px 25px rgba(0,0,0,0.15)` | Hero images, featured cards |

---

## Component Specs

### Buttons

```css
/* Primary Button */
.btn-primary {
  background: #1D4ED8;
  color: white;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}

.btn-primary:hover {
  background: #1E40AF;
}

/* Secondary Button */
.btn-secondary {
  background: #FFFFFF;
  color: #334155;
  border: 1px solid #CBD5E1;
  padding: 12px 24px;
  border-radius: 8px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}
```

### Cards

```css
.card {
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 12px;
  padding: 24px;
  box-shadow: var(--shadow-sm);
}

.card[data-interactive="true"] {
  cursor: pointer;
  transition: border-color 150ms ease, box-shadow 150ms ease;
}

.card[data-interactive="true"]:hover {
  border-color: #BFDBFE;
  box-shadow: var(--shadow-md);
}
```

### Inputs

```css
.input {
  padding: 12px 16px;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
  font-size: 16px;
  transition: border-color 200ms ease;
}

.input:focus {
  border-color: #2563EB;
  outline: none;
  box-shadow: 0 0 0 3px #DBEAFE;
}
```

### Modals

```css
.modal-overlay {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
}

.modal {
  background: white;
  border-radius: 16px;
  padding: 32px;
  box-shadow: var(--shadow-xl);
  max-width: 500px;
  width: 90%;
}
```

---

## Style Guidelines

**Style:** Minimalism & Swiss Style

**Keywords:** Clean, simple, spacious, functional, white space, high contrast, geometric, sans-serif, grid-based, essential

**Best For:** Enterprise apps, dashboards, documentation sites, SaaS platforms, professional tools

**Key Effects:** Subtle hover (200-250ms), smooth transitions, sharp shadows if any, clear type hierarchy, fast loading

### Page Pattern

**Pattern Name:** Lightweight Government Application Shell

- **Desktop shell:** collapsible left sidebar, compact top bar, breadcrumb, and main content.
- **Dashboard order:** page title and filters > KPI summary > trends/deviations > status table > follow-up actions.
- **Data-entry order:** context summary > grouped form > evidence > sticky action bar.
- **Review order:** identity > completeness/deviation summary > realization detail > evidence > review actions.
- **Primary action:** at most one visually dominant action per region.
- **Responsive:** sidebar becomes a drawer; tables retain essential columns and progressively disclose remaining detail.
- **Density:** optimized for monitoring data without reducing controls below 40px desktop or 44px touch.

---

## Motion

Use motion only for direct interaction feedback, disclosure, dialogs, and state
transitions. Default duration is 150–200ms with no layout-changing transform. Do not
use scroll reveal in application pages. Respect `prefers-reduced-motion`.

---

## Anti-Patterns (Do NOT Use)

- ❌ Ornate design
- ❌ Low contrast
- ❌ Motion effects
- ❌ AI purple/pink gradients

### Additional Forbidden Patterns

- ❌ **Emojis as icons** — Use Phosphor SVG icons consistently
- ❌ **Missing cursor:pointer** — All clickable elements must have cursor:pointer
- ❌ **Layout-shifting hovers** — Avoid scale transforms that shift layout
- ❌ **Low contrast text** — Maintain 4.5:1 minimum contrast ratio
- ❌ **Instant state changes** — Always use transitions (150-300ms)
- ❌ **Invisible focus states** — Focus states must be visible for a11y

---

## Pre-Delivery Checklist

Before delivering any UI code, verify:

- [ ] No emojis used as icons (use SVG instead)
- [ ] All icons from the Phosphor icon set with a consistent weight
- [ ] `cursor-pointer` on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Light mode: text contrast 4.5:1 minimum
- [ ] Focus states visible for keyboard navigation
- [ ] `prefers-reduced-motion` respected
- [ ] Responsive: 375px, 768px, 1024px, 1440px
- [ ] No content hidden behind fixed navbars
- [ ] No horizontal scroll on mobile
