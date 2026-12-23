# MNGM Studios website

One page drawn live in 3D with three.js and built with Vite, plus one serverless function (`api/contact.js`) that emails inquiries through Resend.

```
npm run dev      local development (the contact function only runs on Vercel)
npm run build
npm test
```

- **Words, prices and search data:** `index.html`
- **Camera path:** `src/path.js`
- **3D world:** `src/world.js`, all made in code, no models
- **Old page addresses:** redirects in `vercel.json`

Devices that can't draw the 3D get the same page without it; add `?plain` to the address to see that version. Pushing to `main` publishes to www.mngmstudios.com.

The previous site is on the `cinematic-evolution` branch.
