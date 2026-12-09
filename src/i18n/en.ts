// English text for the whole store. Arabic (ar.ts) must have exactly the same keys:
// TypeScript checks that, so a missing translation is a build error, not a surprise in production.
// {name} placeholders are filled in with fill() from src/i18n/index.ts.

export const en = {
  meta: {
    siteName: "HomeCare",
    tagline: "Home care devices you can trust",
    description: "Carefully chosen home-care and baby-care devices, with cash on delivery to every governorate in Egypt.",
  },
  banner: "Demo store: built as a learning project, no real orders are accepted.",
  nav: {
    home: "Home",
    search: "Search products…",
    searchButton: "Search",
    cart: "Cart",
    otherLanguage: "العربية",
    otherLanguageLabel: "Switch to Arabic",
    categories: "Categories",
  },
  home: {
    heroTitle: "Home care devices you can trust",
    heroText: "Carefully chosen products for mother, baby and everyday care. Pay cash on delivery, anywhere in Egypt.",
    heroCta: "Shop all products",
    categoriesTitle: "Shop by category",
    productsTitle: "All products",
  },
  trust: [
    { icon: "💵", title: "Cash on delivery", text: "Pay when your order arrives" },
    { icon: "🚚", title: "Delivery across Egypt", text: "In 2–6 working days" },
    { icon: "↩️", title: "14-day returns", text: "On unopened products" },
    { icon: "💬", title: "Ask us on WhatsApp", text: "We reply quickly" },
  ],
  product: {
    addToCart: "Add to cart",
    outOfStock: "Out of stock",
    inStock: "In stock",
    lowStock: "Only {count} left",
    vatIncluded: "Price includes VAT",
    codAvailable: "Cash on delivery available",
    features: "Features",
    specs: "Specifications",
    askWhatsApp: "Ask about this product on WhatsApp",
    related: "You may also like",
    cartSoon: "The cart is being built in the next phase. Thanks for your patience!",
    quantity: "Quantity",
  },
  specs: {
    yes: "Yes",
    no: "No",
    labels: {
      model: "Model",
      weight_g: "Weight",
      charging: "Charging",
      heat: "Heat function",
      suction_levels: "Suction levels",
      capacity_ml: "Capacity",
      color: "Colour",
      display: "Display",
      heat_levels_c: "Heat levels",
      massage_modes: "Massage modes",
      modes: "Modes",
      tips: "Nozzles included",
      tank_ml: "Water tank",
      waterproof: "Waterproof rating",
      led_light: "LED light",
      compartments: "Compartments",
      dimensions_cm: "Size",
    },
    units: { g: "g", ml: "ml", c: "°C", cm: "cm" },
  },
  category: {
    count: "{count} products",
    sortLabel: "Sort by",
    sortFeatured: "Featured",
    sortPriceAsc: "Price: low to high",
    sortPriceDesc: "Price: high to low",
  },
  search: {
    title: "Search",
    resultsFor: "{count} results for “{query}”",
    noResults: "No products match “{query}”.",
    hint: "Try a shorter word, or browse the categories below.",
    empty: "Type what you're looking for, e.g. “massager” or “baby”.",
  },
  delivery: {
    title: "Delivery areas & fees",
    intro: "We deliver to all 27 governorates in Egypt. The fee depends on your governorate and is added at checkout.",
    governorate: "Governorate",
    fee: "Delivery fee",
    time: "Delivery time",
    days: "{min}–{max} working days",
    codNote: "Cash on delivery is available everywhere: pay the courier when your order arrives.",
  },
  cart: {
    title: "Your cart",
    soon: "The cart and checkout are built in the next phase of the project.",
    continue: "Continue shopping",
  },
  footer: {
    shop: "Shop",
    help: "Help",
    delivery: "Delivery areas & fees",
    whatsapp: "Chat on WhatsApp",
    payments: "We accept",
    paymentMethods: "Cash on delivery · Visa · Mastercard · Meeza · Mobile wallets",
    rights: "© {year} HomeCare. Demo store built as a learning project.",
  },
  notFound: {
    title: "Page not found",
    text: "The page you're looking for doesn't exist or was moved.",
    back: "Back to home",
  },
  whatsapp: {
    button: "WhatsApp",
    general: "Hi HomeCare, I have a question.",
    product: "Hi HomeCare, I'd like to ask about: {name}\n{url}",
  },
};

// The "shape" of a dictionary: same keys, any string values.
type Widen<T> = T extends string ? string : T extends readonly (infer U)[] ? Widen<U>[] : { [K in keyof T]: Widen<T[K]> };
export type Dictionary = Widen<typeof en>;
