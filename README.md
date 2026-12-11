# Rigid heddle simulator

A single-page weaving simulator for a two-shaft rigid heddle loom. Build the warp from color blocks and repeating stripes, then throw weft picks by hand or run an animated weft sequence and watch plain-weave cloth form. Undo and redo picks, change ends and picks per inch, and export the cloth as a PNG.

Designs autosave in your browser's local storage.

## Running it

Open `index.html` in a browser. No server and no install are needed: the page loads one prebuilt script, `dist/app.js`.

If you change anything under `js/`, rebuild that script (needs Node 20+ and one `npm install`):

```
npm install
npm run build     # bundles js/app.js and Stimulus into dist/app.js
npm test          # unit tests for the model and weaving engine
```

`dist/app.js` is committed, so GitHub Pages and anyone who clones the repo can use the app without building. Browsers will not load ES modules from a `file://` address, which is why the source is bundled into a classic script.

## How it is organized

The page is one HTML document. Behavior is split into plain classes and thin [Stimulus](https://stimulus.hotwired.dev) controllers. Stimulus is vendored in `vendor/` and bundled in, so nothing loads from a CDN except the fonts.

```
index.html                 markup, with data-controller / data-action / data-*-target attributes
css/app.css
dist/app.js                 built bundle of everything under js/ (generated; do not edit)
js/app.js                  creates the Studio, registers the controllers, starts Stimulus
js/studio.js               application layer: owns the design and weaver, runs commands, announces changes
js/models/                 no DOM code, unit tested
  palette.js                 the yarns, referred to by id
  sequence.js                warp and weft: sections, repeats, mirror, expand to a thread list
  loom.js                    ends and picks per inch, yarn thickness, which ends are in holes or slots
  cloth.js                   the woven picks, plus undo and redo stacks
  weaver.js                  throws picks one at a time, paced by an injected scheduler
  design.js                  everything above in one object; JSON save and load, example designs
  design-store.js            localStorage wrapper
  view-settings.js           zoom, fit, yarn texture, speed
js/render/                 canvas drawing for the screen and for PNG export (cloth-renderer.js, sprite-cache.js, shapes.js)
js/controllers/            one Stimulus controller per part of the page
js/data/presets.js         the example designs
test/                      node:test unit tests
```

Controllers never reach into each other. They read the design through `this.studio`, change it by calling studio commands, and re-render when the studio announces a change in a scope they subscribed to.

## Weaving model

A rigid heddle has two sheds. Heddle up raises the ends in the holes, heddle down raises the ends in the slots, and picks alternate between them. Where a raised end crosses a pick, the warp shows on top; elsewhere the weft does. All patterning comes from the order of colors in the warp and weft.
