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
- **The scroll film:** `src/BuildStage.jsx`, `src/sequence.js`, files in `public/build/v1`
- **Blender source:** `blender/`

## Re-rendering the film

The scene is built entirely by script, with no downloaded models or textures. It needs Blender 4.5's Python module (`pip install bpy==4.5.17 pillow`, Python 3.11) and a TTF of Bricolage Grotesque in `MNGM_FONT`.

```
PY=python MNGM_OUT=/tmp/film ./blender/render.sh      # resumable, memory-guarded
python blender/pack.py /tmp/film public/build/v1
```

Files under `/build/v1` are cached for a year. After re-rendering, rename the folder to `v2` and update `BASE` in `src/BuildStage.jsx`, the preloads in `src/seo.js`, and `vercel.json`.

Fonts (Bricolage Grotesque, Geist) are self-hosted under the SIL Open Font License.
