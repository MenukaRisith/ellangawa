# Ellangawa

An interactive website about the *ellangawa*, the chain of village tanks at Palugaswewa, near Kekirawa in Sri Lanka's dry zone. It covers one tradition in one place: how eleven small reservoirs share the same rain.

Live site: <https://menukarisith.github.io/ellangawa/>

## Run it

The page uses JavaScript modules, so open it through a small web server, not by double-clicking the file. There is nothing to install or build.

```
python -m http.server 8080
```

Then open http://localhost:8080. Any static host can serve the folder as it is.

Run the tests (Node 20 or newer):

```
node --test
```

## What it does

- **Rain**: the camera follows one rain from the forest tanks down to Horiwila as you scroll.
- **Tanks**: choose any of the eleven tanks, see its figures and trace where its water goes.
- **Guards**: switch off the tree belt, meadow, ridge or wet strip and see what happens to the tank.
- **Year**: move the village through five parts of its farming year.
- **Drought**: compare a dry field farmed as usual with the same field shared under *bethma*.
- **Today**: what the chain is losing, and what can be repaired.

## Files

| File | Job |
|---|---|
| `index.html`, `sources.html` | The two pages |
| `css/style.css` | All styles |
| `js/data.js` | Tank figures and texts |
| `js/logic.js` | Water routes, filling order and field sharing, with no page code |
| `js/materials.js` | Ground, water, stream and tree building blocks |
| `js/valley.js`, `js/tank.js` | The two 3D models |
| `js/stage.js` | Camera, light and drawing |
| `js/scroll.js` | Smooth wheel scrolling and calm jumps between chapters |
| `js/main.js` | Links the page to the model |
| `test/logic.test.js` | Tests for `logic.js` |

## Access

Everything works by keyboard. With reduced motion turned on, the model changes state without animation. Without WebGL, the text and controls still work.

## Sources and credits

Facts and their sources are listed in `sources.html`, with a note on what the 3D model simplifies.

- [three.js](https://threejs.org) 0.188, MIT licence (`vendor/three.LICENSE.txt`)
- [Yaldevi](https://fonts.google.com/specimen/Yaldevi), SIL Open Font License
