# AyraSoft website

A responsive, buildless company website. Open index.html directly, or preview locally:

```sh
npm run dev
```

Visit http://127.0.0.1:4175. Requires Node.js 20.11 or newer; no dependencies need to be installed. The preview server supports byte ranges for video seeking.

## Structure

- index.html: services, client logos, DentOS, company vision and mission, process, FAQ, inquiry.
- dentos.html: complete product page and the existing local demonstration video.
- privacy.html: notice describing this site's actual data handling.
- styles.css: shared responsive design, animation, and reduced-motion styles.
- services.css: the dedicated services layout, graphics, and responsive behavior.
- assets/services/: original SVG illustrations for web, mobile, and custom software.
- script.js: accessible navigation, service dialogs, reveals, inquiry preparation.
- hero-motion.js and hero-motion.css: animated network sphere with orbiting lights, pointer response, reduced-motion support, and offscreen pausing. Uses Canvas 2D with a static SVG fallback.
- refinements.css: client marquee, company presentation, and illustrated delivery process.
- assets/illustrations/: original vector artwork for the hero, company, vision, mission, and process.
- assets/clients/: existing client logos.
- assets/videos/: original videos retained; the DentOS demo is available on its product page.
- assets/posters/: lightweight video cover images.

No framework, build step, external font request, CDN dependency, or analytics.

## Verification

Run npm run check for syntax checks. With the preview running, npm run test:browser uses the installed Microsoft Edge on Windows to check desktop, tablet, and phone layouts, inquiry validation, service dialogs, client logos, navigation, and motion preferences. Screenshots and results are saved in the ignored .preview-check folder. Add --media to the underlying node scripts/verify-site.mjs command to verify all four video files and regenerate sample frames.

Browser checks cover responsive layouts, service selection, inquiries, and motion preferences. All four supplied video files were also decoded during the original rebuild.

Run node scripts/verify-site.mjs --hero-only for focused checks of hero sizing, automatic animation, offscreen pausing, reduced motion, and the static fallback.

## Content audit

Reviewed both original HTML pages and their scripts, the client assets, the four videos, and Git ignore rules. The primary services are Web Development, Mobile App Development, and Custom Software Development, including embedded systems. E-commerce, portfolio websites, and technical SEO are included within Web Development. Preserved eight client logos and destination links, both phone numbers, email, Instagram, WhatsApp, DentOS features, and trial inquiry flow.

Fixed logo paths that pointed to the old assets/images directory and the incorrect second telephone link. The supplied vision and mission are included verbatim. Client1 is an identical duplicate of the Madukkakuzhy logo and remains available.

Added company background, illustrated delivery process, FAQs, service detail dialogs, and a project inquiry. The detailed portfolio, announcement bar, technology row, and manual motion control have been removed. Client logos scroll continuously, pause on hover or keyboard focus, and become a static grid with reduced motion. All three service cards share one color palette. The DentOS dashboard artwork is illustrative and labeled accordingly. No customer testimonials or performance statistics were invented; unverified numeric outcome claims from the original DentOS page were removed.

## Contact form

The form validates entries and prepares an email in the visitor's own email app. It does not claim to submit to a server. Visitors can also copy their inquiry or continue in WhatsApp. Sending remains under their control. The site stores no personal information. Direct phone and email links remain available without JavaScript.

## Deployment

Serve this folder on any static host. Include assets/videos: the existing MP4 files total approximately 65 MB and are not preloaded. No hosting registration or publication is included in this local update.

Company review before launch: current trial availability, support and pricing arrangements, contact information, and privacy requirements. No legal entity suffix, unverified street address, fixed prices, certifications, or testimonials are asserted.

