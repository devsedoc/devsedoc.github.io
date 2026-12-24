# Devang Sharma: Portfolio

My personal portfolio site, with my projects, skills and contact links.

**Live site:** [https://devsedoc.github.io/](https://devsedoc.github.io/)

A 3D apartment building in Bengaluru where every room is a project, under the city's live sky (Open-Meteo API). Scrolling rides the lift down.

Built with plain HTML, CSS and JavaScript, and hosted on GitHub Pages. There is no build step: open `index.html` or serve the folder.
Fonts are in `fonts/` and are open source (SIL Open Font License).

The text appears first and the 3D scene is built afterwards in short steps. **Scene** in the header sets the time of day, the rain, and pauses all movement. Without WebGL 2 or JavaScript the page shows a still picture, and it prints as a plain document.

## How it works

| File | What it does |
| --- | --- |
| `index.html`, `style.css` | All the words and the layout |
| `kit.js` | Small shapes the building is made from |
| `building.js` | The building, the rooms and the furniture |
| `light.js` | Time and weather in, colours out |
| `engine.js` | Draws it with WebGL2, no library |
| `rooms.js` | The demonstration in each room, and the weather |
| `tour.js` | Header menus, scene settings, and the camera that follows the scroll |
| `chat.js` | The chat window. Hidden until `ENDPOINT` is set |
| `tools/bake.js` | Works out the light in the rooms and saves `img/light.webp` |

If you move furniture in `building.js`, bake the light again (needs Node and `npm install sharp`):

    node tools/bake.js 25
