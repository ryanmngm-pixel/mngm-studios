# MNGM Studios website

One page drawn live in 3D with three.js and built with Vite, plus one serverless function (`api/contact.js`) that emails inquiries through Resend.

```
npm run dev      local development (the contact function only runs on Vercel)
npm run build
npm test
```

- **Words, prices and search data:** `index.html`
- **Terms and the monthly plan:** `terms.html` and `monthly.html`. The pay page (mngm-pay) shows the same terms, so change both
- **3D, the ball and the scroll:** `src/main.js`
- **Cactus picture:** `src/cactus.webp`, drawn by `src/cactus-picture.js` (not part of the site)
- **Old page addresses:** redirects in `vercel.json`

Devices that can't draw the 3D get the same page without it. Pushing to `main` publishes to www.mngmstudios.com.

The previous site is on the `ice-site` branch.
