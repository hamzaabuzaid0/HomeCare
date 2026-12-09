# Phase 0 — Your workshop: what we set up and why

## 1. How a website works (the big picture)

```
 Customer's browser  ──request──▶  Server (our Next.js app)  ──query──▶  Database
 (phone / laptop)    ◀──page────   runs our code             ◀──data───  (products, orders)
```

- **Frontend**: what the customer sees and clicks: pages, buttons, images. Runs in the browser.
- **Backend**: code that runs on the server: checks prices, saves orders, talks to Paymob. The customer can't see or change it. **That's why anything important (prices, payments, stock) is decided on the backend.**
- **Database**: where data lives permanently. We add it in Phase 3. For now our "database" is `products/catalog.json`.

**Next.js** lets one project hold both the frontend and the backend.

## 2. The tools on your computer

| Tool | What it is | Analogy |
|---|---|---|
| **Node.js** | Runs JavaScript outside the browser, so our server code can run | The engine |
| **npm** | Downloads code packages other people wrote (Next.js, React…) into `node_modules/` | An app store for code |
| **VS Code** | The editor where you read and write code | Microsoft Word, but for code |
| **Git** | Saves snapshots (**commits**) of the project, so you can see every change and go back in time | Unlimited undo + a diary |
| **GitHub** | A website that stores a copy of your Git project online | Google Drive for Git projects |

## 3. What's in the project folder

```
HomeCare/
├── src/app/            ← the website's pages
│   ├── page.tsx        ← the home page ("/")
│   ├── layout.tsx      ← the frame around every page (title, fonts)
│   └── globals.css     ← site-wide styles
├── public/             ← files served as-is (images, icons)
├── products/           ← your raw product data + catalog.json
├── docs/learning/      ← these notes
├── package.json        ← the project's ID card: name, scripts, which packages it needs
├── package-lock.json   ← the exact versions installed (so every computer gets the same)
├── node_modules/       ← the downloaded packages (huge, never committed to Git)
├── .gitignore          ← files Git must ignore (node_modules, secrets in .env)
├── tsconfig.json       ← TypeScript settings
└── ROADMAP.md          ← our plan
```

**Rule:** `src/app/something/page.tsx` automatically becomes the page `yoursite.com/something`. This is called **file-based routing**.

## 4. Commands you'll use

Run these in a terminal inside the project folder:

| Command | What it does |
|---|---|
| `npm run dev` | Starts the site on your computer at http://localhost:3000. It reloads automatically when you save a file |
| `npm run lint` | Checks the code for common mistakes |
| `npm run build` | Builds the optimised version that goes on the real server |
| `git status` | Shows which files changed since the last commit |
| `git add -A` then `git commit -m "message"` | Saves a snapshot with a description |
| `git log --oneline` | Lists past snapshots |
| `git push` | Sends your commits to GitHub |

**localhost** means "this computer". Nobody else can see http://localhost:3000. It's your private workshop.

## 5. TypeScript in one minute

TypeScript is JavaScript plus **types**: labels that say what kind of data something is.

```ts
const price: number = 995;   // OK
const price: number = "995"; // ❌ error before the code ever runs
```

On a store, that catches bugs like adding a price written as text to a number, before a customer ever sees them.

## 6. Secrets and `.env` files

API keys and passwords go in a file called `.env.local`. It's listed in `.gitignore`, so **it never reaches GitHub**. We commit a `.env.example` with the variable *names* but fake values, so we remember what's needed.

## ✅ What you learned in Phase 0
- Frontend vs. backend vs. database, and why important decisions happen on the backend
- What Node.js, npm, Git and GitHub each do
- How a Next.js project is organised and how pages map to addresses
- How to run the site locally and save snapshots with Git
- Why secrets never go into Git
