# The lake through the day

Tonight opens on one valley under the real sun, from edge to edge behind the title. It scrolls with the page and its near shore fades into the background. `src/helpers/daylight.ts` computes the sun's height and direction where the phone is and blends six light layers: Night, Dawn, Sunrise, Day, Sunset and Dusk. `src/hooks/usePlace.ts` asks once for approximate location, refreshes it when the app opens and stores it on the device rounded to a tenth of a degree. Without permission, or after crossing into another time zone, the zone's representative city stands in.

Tap the landscape to watch the next 24 hours in nine seconds. Drag sideways to look at another time; release to return to now. With Reduce Motion on, a tap moves three hours ahead without animation. The schedule is never changed.

## Editing the valley

`art/sky/valley.py` builds the terrain, trees, house, traced reflections and all six light layers in Blender 5.3. It takes about 30 seconds. Keep hand edits in a separate file.

```sh
blender="/Applications/Blender.app/Contents/MacOS/Blender"
out="$(mktemp -d)"
"$blender" -b --factory-startup --python-exit-code 1 --python art/sky/valley.py -- "$out"
```

Look at the six PNGs in the output. Add `--ship` to also write `modules/nyxo-sky/ios/Valley.bin`, then rebuild the native app.

Valley.bin starts with NYX2, a little-endian uint32 vertex count and a uint32 index count. Each 32-byte vertex holds three float32 coordinates, six sRGB colours of three bytes in the layer order above, a layer byte and a pad byte. The remaining uint32 values index triangles.

The local Expo module in modules/nyxo-sky draws it with Metal, on demand. The shader is compiled at run time from a Swift string, so a shader error shows the flat SVG fallback instead of failing the build. Always look at the card after editing it.

## Launch artwork

Select **Portrait launch** in the Blender scene menu. The 1440 × 3120 composition has its own camera, shorelines and star placement. The wordmark uses the packed Montserrat SemiBold font. Render frame 1 as `assets/nyxo-portrait.png` after editing this scene. 

The Expo splash plugin uses a full-screen portrait on iOS. Keep the moon and wordmark inside the central area because the storyboard fills the screen and crops the edges. Android starts with `assets/nyxo-moon.png` on a dark background and shows the portrait as the app opens. Both paths wait for fonts and saved settings. The transition adds no loading timer.

Regenerate the native projects with Expo prebuild and make a release build after changing launch assets or the plugin configuration. Check a cold start with the app fully closed, then check the first screen for a flash or a shift in the artwork.

### Earlier card scene

Open Nyxo Sky.blend in Blender 5.3. Select **Evening card** and use Camera View with Material Preview or Rendered shading. Play frames 1–160 to see the moon rise as the camera moves across the landscape. The Twilight material mixes the Dusk and Starlight vertex palettes. The meshes are grouped by distance and subject.

Run these commands from the app root to reproduce both scenes in a fresh directory. The authoring script also overwrites `art/sky/Horizon.bin` and both launch PNGs. Keep hand edits in a separate Blender file.

```sh
blender="/Applications/Blender.app/Contents/MacOS/Blender"
out="$(mktemp -d)"
"$blender" --factory-startup -b --python-exit-code 1 --python art/sky/build.py -- "$out"
python3 art/sky/preview.py "$out/Nyxo Sky.html"
```

The app no longer uses this mesh; the browser preview does. To export edits, keep both point color layers and the sky_layer property on renderable objects. Apply geometry modifiers first. Export reads the frame 1 mesh, object transforms and palettes. Runtime shaders handle motion independently of Blender keyframes. Moon centre, rise and layer numbers are shared conventions in the Metal and WebGL shaders.

```sh
"$blender" -b "$out/Nyxo Sky.blend" --python-exit-code 1 --python art/sky/export.py
python3 art/sky/preview.py "$out/Nyxo Sky.html"
```

Open the HTML directly in a WebGL 2 browser. It embeds all scene data and works offline. The slider holds a chosen angle. Check both lighting states, horizontal drag and keyboard activation.
