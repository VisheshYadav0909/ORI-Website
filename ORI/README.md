# ORI - the AI that pays attention

**Created by Vishesh Yadav.** Idea, design and build.

ORI is a 3D companion that notices you. Her head, neck, body and eyes follow your mouse; she blinks, breathes and nods, greets you by the time of day, gets sleepy when you are away and welcomes you back, and reminds you to take a break. She comes as two products: **ORI Website**, which runs in the browser, and **ORI Desktop**, a Windows app that turns your desktop into a live wallpaper.

## The idea

Most AI sits still until you type. ORI is built around the opposite: **an AI that pays attention first**. The whole design shows that one idea:

- **She watches.** Wherever your cursor goes, her gaze follows, with a live gaze line and coordinates on screen.
- **She notices.** Idle, back, working too long, clicking on her: each changes her mood and what she says.
- **She moves first.** She greets you, reminds you, and speaks before you ask.
- **She stays out of the way.** On the desktop she lives behind your apps and pauses when covered, so she costs almost nothing.
- **She is private.** Everything runs on your own computer, offline. No accounts, no cloud.

## What is in this project

| Folder | What it is |
|---|---|
| `site/` | **ORI Website**: `index.html`, `styles.css`, `main.js` (three.js), 3D models in `assets/` |
| `desktop/` | **ORI Desktop** (Electron app): live wallpaper, Settings window, tray, installer build. Its own guide: `desktop/README.md` |
| `Open ORI.cmd` + `serve.ps1` | Double-click to run ORI Website on Windows with nothing installed |
| `HOW TO RUN ORI.txt` | Plain steps for ORI Website |

## Run it

- **ORI Website:** double-click `Open ORI.cmd` (Windows, needs internet for the 3D engine), or open `site/` in VS Code with the Live Server extension.
- **ORI Desktop:** install `ORI Desktop Setup.exe` from the Releases page, or build it: see `desktop/README.md`.

## Built with

three.js (3D), Electron (ORI Desktop), koffi (Windows desktop layer), Blender (3D models), the browser's speech voices (offline).

## Credits

- **ORI:** created by Vishesh Yadav.
- **3D character:** based on ["Portrait From The Future"](https://sketchfab.com/3d-models/portrait-from-the-future-c6bfb46214b44ccb96b36da771caf515) by [Quickhatch_art](https://sketchfab.com/Quickhatch_art), licensed under [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/); rebuilt and re-rigged for ORI.
- **Fonts:** Inter, Fraunces and JetBrains Mono, all under the SIL Open Font Licence 1.1 (licence texts in `site/assets/fonts/`).
- **Libraries:** three.js and Electron, MIT licence.

If you use ORI or build on the idea, please keep the credit to Vishesh Yadav.
