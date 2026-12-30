# HARKS — Creative Marketing & Production Studio

Official static website for **HARKS** (`@harks.agency`) — Chennai, Tamil Nadu, India.

**Live URL:** https://jubinvfx-lang.github.io/Harks/  
**Instagram:** https://www.instagram.com/harks.agency/  
**WhatsApp:** https://wa.me/916374915615 (`+91 63749 15615`)  
**Email:** `jubinvfx@gmail.com`

## Design & Architecture
- **Monochrome Editorial System (`style.css`)** — Pure `#000000` sticky header, footer, and subpage title banners; crisp `#FFFFFF` subpage canvas with `#414141` body copy; condensed uppercase **Anton** display typography paired with **Montserrat** light geometric sublines; signature rounded white outline buttons (`20px` radius)
- **Full-Bleed Homepage (`index.html`)** — 5 stacked surrealist editorial strips with scroll-linked parallax (`assets/strip-*.jpg`), followed by the crisp white **₹99 Editing Course** UPI scanner band and a 5-column black footer
- **Dedicated Subpages** — `about.html`, `services.html` (thin-stroke monochrome SVG line-icon grid + process), `work.html` (live `@harks.agency` Reels & client spotlight), `pricing.html` (unified 2027 rate card with interactive tabs), `course.html` (UPI QR scanner + seat confirmation), and `contact.html` (WhatsApp + email enquiry flow)
- **Interactions (`script.js`)** — Mobile drawer navigation, scroll progress indicator, smooth parallax motion (with `prefers-reduced-motion` support), progressive scroll reveals, pricing tabs, UPI ID copy, WhatsApp/email prefill, GTM/GA4 events, and dismissible `₹99` course notice modal

## Publish with GitHub Pages
Push to `main` and ensure **Settings → Pages** deploys from `main` / `/ (root)`.
