# MNGM Studios website

React and Vite, prerendered to static HTML, with one serverless function (`api/contact.js`) that emails inquiries through Resend.

```
npm run dev      local development
npm run build    client build, server build, then every page written as finished HTML
npm test         contact API tests
npm run lint
```

## Where things live

- **Prices, plan terms, what's included:** `src/plans.js`
- **Portfolio:** `src/projects.js`, captures in `public/work-media`
- **Page titles, descriptions, structured data, sitemap:** `src/seo.js`
- **The 3D model:** `src/BuildStage.jsx`, `src/buildScene.js`, files in `public/build/v2`
- **Blender source:** `blender/`

## Changing the 3D model

The model is built entirely by script in Blender, with no downloaded models or textures, and drawn live on the site with three.js. It needs Blender 4.5's Python module (`pip install bpy==4.5.17 pillow`, Python 3.11) and a TTF of Bricolage Grotesque in `MNGM_FONT`.

```
MNGM_OUT=/tmp/out python blender/scene.py export public/build/v2
```

That writes `build.mesh` and six `ao-*.png` files in `MNGM_OUT`; tile those 3 by 2 at 512x320 into `ao.webp`. `wide.webp` and `tall.webp` are captures of the live hero, shown until the model is ready. The camera path (`KEYS`) lives in both `scene.py` and `buildScene.js`.

Files under `/build/v2` are cached for a year. After changing them, rename the folder to `v3` and update `BASE` in `src/BuildStage.jsx`, the preloads in `src/seo.js`, and `vercel.json`.

Fonts (Bricolage Grotesque, Geist) are self-hosted under the SIL Open Font License.
