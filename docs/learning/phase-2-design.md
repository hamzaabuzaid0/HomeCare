# Phase 2 — Design: from sketches to a design system

## 1. The design process we followed

```
Site map → Customer journeys → Wireframes → Design tokens → Components → Style guide
 (what pages)  (how people move)   (layout)     (colours, font)  (building blocks)  (check it all)
```

Each step answers one question, and we don't jump ahead: no colours until the layout is agreed, no pages until the components exist.

| Step | File | Question it answers |
|---|---|---|
| Site map | `docs/design/sitemap-and-journeys.md` | Which pages exist and what are their addresses? |
| Journeys | same file | What does Mariam do, step by step, from Instagram ad to order? |
| Wireframes | `docs/design/wireframes.html` | Where does each thing go on a phone screen? |
| Design tokens | `src/app/globals.css` | Which colours, font, corners and shadows does the brand use? |
| Components | `src/components/` | What are the reusable building blocks? |
| Style guide | http://localhost:3000/styleguide | Does it all look right together, in both languages? |

## 2. Wireframes: why grey boxes?

A **wireframe** is a rough layout sketch with no colours, photos or fonts. Because it looks unfinished, people comment on what matters (*"the Add to cart button should always be visible"*) instead of *"I don't like that green"*. Changing a grey box takes seconds; changing a finished design takes hours.

## 3. Design tokens: decide once, use everywhere

A **token** is a named design decision, like `primary-700 = #0f6b63`. We write it once in `globals.css`; Tailwind turns it into classes:

```html
<button class="bg-primary-700 text-white rounded-control">Shop now</button>
```

Want a different green? Change **one line**, and every button, link and badge on the site updates. Without tokens you'd hunt through hundreds of files.

## 4. Components: build once, reuse everywhere

A **component** is a reusable piece of interface written in React:

```tsx
<Button variant="secondary">Learn more</Button>
<ProductCard product={...} locale="ar" />
```

| Component | Where it will be used |
|---|---|
| `Button` | Everywhere: add to cart, checkout, confirm order |
| `Badge` | "In stock", "New", "Only 3 left", "COD" |
| `ProductCard` | Home, category pages, search results |
| `TrustStrip` | Home page, footer |
| `Field` / `TextInput` / `Select` / `RadioCard` | Checkout, admin forms |
| `Logo` | Header, emails |

`locale` is a **prop**: an input to a component. The same `ProductCard` shows Arabic or English depending on it.

## 5. Right-to-left (RTL) done properly

Arabic reads right to left, so the whole layout must **mirror**, not just the text.
- `dir="rtl"` on the page flips the direction of everything inside it.
- We use **logical** spacing: `start`/`end` instead of `left`/`right`. `start-2` means "2 units from the start edge", which is the right edge in Arabic and the left edge in English. One class works in both languages.
- Phone numbers, order numbers and prices stay left-to-right (`dir="ltr"` on the phone input).
- **Western digits (0–9) everywhere**, even in Arabic: most Egyptian stores do this, and it keeps prices, phone numbers and order numbers consistent.

## 6. Accessibility (a11y) checks we did

| Rule | Why | How we meet it |
|---|---|---|
| Text contrast ≥ 4.5 : 1 (WCAG AA) | Readable for older eyes and in sunlight | Calculated every colour pair; darkened the coral text that failed (4.38 → 5.08) |
| Base font 16 px | Readability; stops iPhones zooming into fields | `html { font-size: 16px }` |
| Buttons ≥ 44–48 px tall | Easy to tap with a thumb | `min-h-12` (48 px) on buttons and inputs |
| Every field has a label | Screen readers announce what to type | `Field` connects label ↔ input automatically |
| Errors are linked to their field | Screen reader says the error too | `aria-invalid` + `aria-describedby` |
| Visible keyboard focus | People who can't use a mouse | `:focus-visible` outline in `globals.css` |
| Images have descriptions | Blind users, and Google | Product name used as `alt` text |

## 7. One lesson from the style guide

Seeing the product cards together made one thing obvious: **photos with advert text printed on them look messy side by side.** Clean product photos on a plain background are the single biggest visual upgrade the store could get. That's a content problem, not a code problem.

## ✅ What you learned in Phase 2
- The design process: site map → journeys → wireframes → tokens → components
- Why wireframes come before colours
- Design tokens and why they save hours
- React components and props
- How to build RTL layouts properly with logical properties
- Real accessibility rules and how to check them
