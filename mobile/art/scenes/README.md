# Nyxo scenes

## Where to see them

- **Sleep → Night replay.** Open a recorded night, tap the chart and open the replay. A boat carries the sleeper down a river from a village at dusk to a lake at sunrise. Drag the river or timeline and tap a recorded awakening. Northern lights mark REM, mist marks deep sleep and the lantern brightens when awake. Done takes the selection back to the chart. The nearest pulse within five minutes includes its actual time. Missing intervals stay empty. The sky illustrates elapsed time, not the clock.
- **Coaching → Your week on the river.** The seven dates follow the same local evening boundary and routine log as Tonight. Each check-in lights a lantern along the bank. Choose the most recent date to check or undo the habit. Older dates are read-only. Lesson progress is independent.
- **Tonight → Jet lag.** The introduction plays an example flight from the phone's time zone. A Pro trip adds the user's own take-off and landing. Drag the globe or the timeline, press play, or tap a cue to move through a day. The plane flies between the two pins. The route, the timeline and the list share one color per cue: sleep, meals, bright light, avoiding light and caffeine. The symbol above the plane is what to do at that moment, and the cabin windows go dark for sleep. Exploration leaves the plan unchanged.

## Implementation

[React Native WebGPU and Three.js](https://wcandillon.github.io/react-native-webgpu/docs/integrations/three-js) render bundled GLB models. The splash and [Tonight card](../sky/README.md) keep their existing renderers. Rebuild the native app after adding this package. The Expo plugin sets the Android minimum to API 26 when necessary, as described in the [installation guide](https://wcandillon.github.io/react-native-webgpu/docs/getting-started/installation).

The shared viewer in src/components/scenes opens on demand. It draws on layout or input, disposes on blur or background and puts a still render behind loading and unavailable graphics. The numeric controls work independently. Reduce Motion fixes the camera while selections and completion states remain available. No HealthKit values, schedules or trip details leave the device through these features.

A new trip stores the home time-zone ID at creation. Its pin represents that zone, so a user in a different city in the same zone may see a nearby representative city. The globe does not use the phone's location. Old trips without a home ID keep their recorded offset and omit the origin pin. Each day runs from waking up to the end of the night that follows. The travel day runs from the last morning at home to the first morning at the destination, so it can be longer or shorter than 24 hours. Where the wall clock repeats, the initial bedtime uses the earlier occurrence. Where a local time is skipped, it advances by the gap. The route is a great circle flown at a constant rate. Day and night come from the sun's position.

## How cues are placed

src/helpers/trip-agenda.ts hangs every cue off the planned sleep. Sleep is cut around airports, from 2.5 hours before take-off to 40 minutes after, and from 40 minutes before landing to 90 minutes after. Pieces under 45 minutes are dropped. Breakfast is 45 minutes after waking and dinner ends three hours before bed, with other meals about five hours apart. Caffeine stops eight hours before bed. Going east, light is due after waking and avoided before bed. Going west it is the reverse. When light is due after dark the cue asks for lamps. Without ticket times the flight is estimated from distance, landing at 14:00. These are general rules, not medical advice.

## Recreate the artwork

From the app root, point the Blender command at a 5.3 installation. These scripts generate a fresh copy. Keep hand edits elsewhere. Geography regeneration also writes src/data/globe-cities.json and src/data/globe-zones.json.

```sh
blender="/Applications/Blender.app/Contents/MacOS/Blender"
out="$(mktemp -d)"
base=https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson
for name in 110m_land 50m_populated_places_simple
do
  curl -fsSL "$base/ne_$name.geojson" -o "$out/$name.geojson"
done
cp /usr/share/zoneinfo/zone.tab "$out/"
uv run --with 'shapely>=2.1' python art/scenes/geography.py "$out"
"$blender" -b --factory-startup --python-exit-code 1 --python art/scenes/plane.py -- "$out"
"$blender" -b --factory-startup --python-exit-code 1 --python art/scenes/globe.py -- "$out" "$out"
"$blender" -b --factory-startup --python-exit-code 1 --python art/scenes/river.py -- "$out"
```

Check the output before copying. River.glb goes into assets/scenes, Dusk.png becomes River.jpg there, and River.json becomes src/data/night-river.json. Globe.glb, Globe.png and Plane.glb keep their names. Keep the Boat, Flame, Towns, Plane, Windows, Sleep, Meal, Light, Dim and Caffeine object names and the globe’s Y-up coordinates when editing. The earlier cabin.py and its Cabin files are no longer used by the app. The models are texture-free. The checked-in files validate with zero errors and zero warnings.

The offline geographic data comes from [Natural Earth land](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/) and [populated places](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_populated_places_simple.geojson), published in the [public domain](https://www.naturalearthdata.com/about/terms-of-use/). The home coordinates come from [IANA zone.tab](https://data.iana.org/time-zones/tzdb/zone.tab). The checked-in coordinates are sufficient to build and use the app offline.
