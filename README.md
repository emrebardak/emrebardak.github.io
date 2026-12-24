# emrebardak.github.io

A playable portfolio. Plain HTML, CSS and JavaScript modules with Three.js. There is no build step for the site itself. It runs in Safari 15.4 and newer, so keep it free of import maps and `static {}` blocks.

- Run it: `npm start`, then open http://localhost:4173
- Check the game logic: `npm test`
- Put it online: upload this folder to GitHub Pages, Netlify, Vercel or any static host

| File | What it holds |
|---|---|
| `index.html` | All the text. Edit your copy here. |
| `style.css` | Colours at the top, then layout |
| `js/main.js` | Scroll, camera, input, controls. `VIEWS` sets each camera angle. |
| `js/film.js`, `js/wafer.js` | The iridescent shader and the wafer |
| `js/chips.js`, `js/games.js`, `js/desk.js` | One class per project block |
| `js/photos.js`, `photos/` | Your photos. Add a file, then list it in `js/photos.js`. About 2000 px wide is plenty. |
| `js/vscpu.js`, `js/chess.js`, `js/defense.js`, `js/charge.js`, `js/snow.js`, `js/path.js` | Rules only, no graphics, covered by `test.mjs` |

`vendor/three.js` is Three.js 0.188, trimmed to the classes used here. If you use a new `T.Something`, rebuild it in Git Bash:

```bash
npm install --no-save three@0.188.0 rolldown
names=$(cat js/*.js | grep -oE '\bT\.[A-Z][A-Za-z0-9]+' | sort -u | sed 's/T\.//' | paste -sd, -)
echo "export { $names } from 'three'" > vendor-entry.js
npx rolldown vendor-entry.js --format esm --minify --transform.target safari15 --file vendor/three.js && rm vendor-entry.js
```

 Fonts: Anybody, Familjen Grotesk and Martian Mono, all under the SIL Open Font License.
