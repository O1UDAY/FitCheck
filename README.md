# FitCheck

A digital wardrobe with a fitting room, a 3D closet, an outfit builder and a trip planner that packs for you. Inside the app it is called Toile.

![Home](qa/screenshots/home-1440.png)

- **Wardrobe:** upload photos of clothes. The background is removed in the browser.
- **Fitting room:** a quick preview that follows the pose in your photo.
- **3D closet and packing studio:** built with Three.js.
- **Trips:** an outfit for every activity from real weather and the clothes you own, and the smallest bag that covers them. Fixed rules and a solver, no AI.

## Run it

```
cd web
npm ci
node scripts/setup-assets.mjs
npm run dev
```

Setup, tests, hosting, licences and limits are in [web/README.md](web/README.md). Test evidence is in [QA_REPORT.md](QA_REPORT.md).
