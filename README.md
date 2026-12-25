# FitCheck

A digital wardrobe with a fitting room, a 3D studio, an outfit builder and a trip planner that packs for you. Inside the app it is called Toile.

![Home](qa/screenshots/home-1440.png)

- **Wardrobe:** only your own clothes, laid out like a shop. The background of each photo is removed in the browser, and the clothing type is suggested.
- **Do I have it?** Check a photo from a shop against what you own, note what you have lent out, and see what is missing or never worn.
- **Backup and sharing:** download everything as one ZIP file, or share one outfit by private link.
- **Fitting room and outfit builder:** press or drag clothes onto a 3D man or woman. Tops and bottoms show your own photo of the garment. The fitting room also takes your own photo.
- **3D studio:** a realistic man, woman or your own photo, with all your clothes in a side panel. Layers sit over each other.
- **Trends:** what fashion magazines write about this season, matched with your clothes.
- **Trips:** an outfit for every activity from real weather and the clothes you own, and the smallest bag that covers them. Upload an itinerary and it fills in dates, towns, activities and season. Fixed rules and a solver, no AI.

## Run it

```
cd web
npm ci
node scripts/setup-assets.mjs
npm run dev
```

Setup, tests, hosting, licences and limits are in [web/README.md](web/README.md). Test evidence is in [QA_REPORT.md](QA_REPORT.md).
