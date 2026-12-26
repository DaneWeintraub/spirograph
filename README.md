# Orbit & Ink

## [Try the Live Demo](https://daneweintraub.github.io/spirograph/)

Open the studio on your phone or computer. No download or sign-in required.

Draw layered geometric patterns with eight rolling gears, then save the finished artwork as a PNG. Everything runs in your browser, even offline.

**[Download Orbit & Ink 1.0.1 (ZIP)](https://github.com/DaneWeintraub/spirograph/releases/download/v1.0.1/Orbit-and-Ink-1.0.1.zip)** · [SHA-256 checksum](https://github.com/DaneWeintraub/spirograph/releases/download/v1.0.1/Orbit-and-Ink-1.0.1.zip.sha256)

Extract the entire ZIP to a folder and open **index.html** in a modern desktop browser. No installer or account is needed.

## Try a two-color drawing

1. Pick **Petal**, leave **Stop when complete** on and press **Continue**. Increase the drawing speed if you like.
2. When it stops, choose a different ink color and select **Star**. Leave **Keep center fixed** on and press **Continue** again. Both patterns share the same center.
3. Choose **Save PNG**. The image includes all the ink, even strokes outside the visible canvas. The gear guides stay out of the picture.

Turn off **Keep center fixed** to keep the pen connected when changing the gear, pen hole or ring radius. While paused, drag inside the ring to move it, drag outside it to pan, or use the wheel or a pinch gesture to zoom.

**Save before restarting, closing or reloading.** Drawing history and settings live in the current tab. Exported PNGs go to your browser's download location and cannot be reopened as editable drawings.

## Optional Windows shortcut

Right-click **Create Desktop Shortcut.ps1** in the extracted folder and choose **Run with PowerShell** if your system allows scripts. It creates a new desktop shortcut for your default browser and stores a copy of the 256 px icon under `%LOCALAPPDATA%\OrbitAndInkPortable`. Opening **index.html** directly works without running a script.

For updates, extract the new ZIP to a fresh folder and open the new copy. Recreate the shortcut if you moved the app. To remove it, delete the extracted folder, any shortcuts you created and the optional icon folder. Keep your exported images.

## Source and hosting

GitHub Pages serves the root of the `main` branch. A push to that branch automatically updates the demo. The app uses relative paths, local fonts and browser canvas APIs. Drawing and PNG export happen in your browser. The app never uploads your artwork.

The source runs directly without a build step. Open `index.html` or serve the static files over HTTPS for mobile browsers. Home Screen installation depends on browser support and hosting. The included `web.config` is optional for IIS.

Deploy `index.html`, `styles.css`, `app.js`, `manifest.webmanifest` and the icons together. These include `favicon.ico` (16, 32, 48 and 256 px), `shortcut-icon.ico` (256 px), `favicon.svg`, `apple-touch-icon.png` (180 px), `icon-192.png` and `icon-512.png`. Keep the shortcut icon separate so desktop shortcuts can use the full-size image.

To run the alignment tests with Node.js 22 or later, run `node centering.test.mjs` from the project folder. No packages are required.

## License

[MIT License](LICENSE)
