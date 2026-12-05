# ORI: the AI that pays attention

**Created by Vishesh Yadav.** Idea, design and build.

ORI is a one-page website built around a 3D companion who notices you. Her head, neck, body and eyes follow your cursor. She blinks, breathes and nods, and she greets you when the page opens.

## Features

- **A living 3D character** rendered in the browser with three.js
- **Cursor follow:** head, neck, body and eyes track the pointer, with natural lag
- **Idle life:** blinking, breathing and small nods
- **Greeting** when the page opens
- **Cinematic look:** black canvas, red accent, a huge outlined "ATTENTION" behind the character, glass information cards
- **No build step:** plain HTML, CSS and JavaScript

## Run it

### Windows (nothing to install)

1. Download the repo: green **Code** button, then **Download ZIP**, then extract it.
2. Open the `ORI` folder and double-click `Open ORI.cmd`.
3. The site opens in your browser. Keep the black window open while you use it; close it to stop.

`Open ORI.cmd` starts a small web server with PowerShell, which is built into Windows.

### Any computer (VS Code)

1. Open the `ORI/site` folder in VS Code.
2. Install the **Live Server** extension.
3. Right-click `index.html` and choose **Open with Live Server**.

### Good to know

- Opening `index.html` by double-click does not work: browsers block the 3D model on `file://` pages. Always use one of the two ways above.
- Stay online: three.js loads from the jsDelivr CDN.

## Folder layout

```
ORI/
├── Open ORI.cmd          starts the site on Windows
├── serve.ps1             the small web server Open ORI.cmd uses
├── HOW TO RUN ORI.txt    plain-text run guide
├── LICENSE               MIT licence
└── site/
    ├── index.html        text and sections
    ├── styles.css        look, colours, layout
    ├── main.js           the 3D ORI, motion, cursor follow
    └── assets/
        ├── ori-rebuilt.glb   ORI character
        ├── radar.glb         radar object
        ├── lock.glb          lock object
        ├── ori-model-licence.txt
        └── fonts/            Inter, Fraunces, JetBrains Mono (with licences)
```

## Change it

| To change | Edit |
|---|---|
| Text and sections | `ORI/site/index.html` |
| Look, colours, layout | `ORI/site/styles.css` |
| The 3D ORI, motion, cursor follow | `ORI/site/main.js` |

## Built with

- [three.js](https://threejs.org/) for the 3D scene
- Blender for preparing the models
- Plain HTML, CSS and JavaScript

## Credits

- **ORI:** created by Vishesh Yadav. MIT licence, see `ORI/LICENSE`. Please keep the credit.
- **3D character:** based on ["Portrait From The Future"](https://sketchfab.com/3d-models/portrait-from-the-future-c6bfb46214b44ccb96b36da771caf515) by [Quickhatch_art](https://sketchfab.com/Quickhatch_art), licensed under [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/).
- **Fonts:** Inter, Fraunces and JetBrains Mono, SIL Open Font Licence 1.1 (licence texts in `ORI/site/assets/fonts/`).