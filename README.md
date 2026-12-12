# Warpmap

A map and GPS app for video game fans, by Main Quest Labs. Your city becomes a game map: a 3D world with tall buildings, missions instead of to-dos, blips for every store, turn-by-turn guidance, a demo drive, and a CarPlay-style screen. It looks like Apple Maps on iOS 26: light glass by day, dark glass at night.

Everything it uses is free and needs no API keys:
- **Map:** OpenStreetMap data via OpenFreeMap tiles, drawn with MapLibre. Shops, food, gas and so on come straight from the map tiles.
- **Routes and turn-by-turn:** the public OSRM server.
- **Place search:** Photon.
- **Weather:** Open-Meteo.

## Run it on your iPhone (from a Windows PC)

1. On your iPhone, install **Expo Go** and sign in with your Expo account.
2. On the PC, in this folder:
   ```
   npm install
   npx expo login
   npm start
   ```
3. Scan the QR code with the iPhone **Camera** app. Phone and PC need the same Wi-Fi; if that fails, use `npx expo start --tunnel`.
4. Allow location when it asks.

## Using it

- **Opening:** the Main Quest Labs studio intro plays (tap to skip), then the map swoops down from above the city and tilts into 3D. The intro lives in `src/components/StudioIntro.js` and is made to be copied into every Main Quest Labs app.
- **Tabs at the top:** Map · Missions · Places · Pins · Settings (gear). The search bar shows the time and the weather. Every sheet is frosted so text stays easy to read over the map.
- **Map:** 3D by default. Pinch to zoom, use two fingers to rotate and tilt, and the compass button snaps back to north. The side buttons switch 2D/3D and day/night, recenter on you, and start a demo drive.
- **Places:** round icons for supermarkets, groceries, food, cafés, gas, pharmacy, bars, clothes, barbers, banks, gyms and hospitals. The Places tab shows counts near you; tap a category for a list sorted by distance.
- **Tap any icon** to open its card, with the drive time, **Demo**, **Mission** and **Save**. **Press and hold** the map to drop a pin.
- **Missions:**
  - **New mission:** pick a name and a type (Shopping, Errand, Work, Fun or Other). For where, choose nearest store, pick on map, right here, or anywhere.
  - Each mission shows on the map as a letter blip in its type's color.
  - **Sync** brings in Reminders (see below). Missions you made yourself are never touched by Sync.
- **Driving:** a guidance banner with the next turn and street, a "Then" hint, the street you're on, your speed, and an arrival · min · mi bar with End. At the end, a summary with distance, time, top speed and average speed.
- **Demo drive:** the ▶ button, or Demo on any place or mission. It fakes the drive with realistic braking. With location off, demos run around Miami Beach.
- **CarPlay preview** (Settings): turns the phone sideways and shows Warpmap on a car-display screen: a sidebar with the time, signal and apps, a destinations card with category chips (For you, Missions, Gas, Food, Coffee, Groceries), and glass zoom controls. Tap a destination for a demo drive. Real CarPlay needs Apple's CarPlay entitlement and a paid developer build; this preview shows the look.

## Reminders as missions

Expo Go can't read Reminders directly, so a free iOS Shortcut copies them:

1. In **Shortcuts** tap **+** and name it `Warpmap Missions`.
2. Add **Find Reminders**, filter *Is Not Completed*.
3. Add **Repeat with Each**. Inside it add **Text**: `Repeat Item › Title | Repeat Item › Notes`
4. After *End Repeat* add **Combine Text** (New Lines).
5. Add **Copy to Clipboard**.
6. Add **Open App** and choose Expo Go.

Run it, then in Warpmap tap **Missions → Sync**. `Buy milk @ Lidl` aims at a Lidl, and `@ 12 Main St` in the notes aims at that address.

## Developing

- **Design kit:** `src/ui.js` holds the colors (light and dark), the glass panels, buttons and animation helpers (`Appear`, `Presence`, `SwapIcon`, `Roll`).
- **Map:** the map is `web/map.html`. `npm start` packs it into `src/mapHtml.js`, or run `npm run map` to do that by hand.
- **Icons:** the place icons are drawn in code in `web/map.html` (`GLYPHS` and `badge()`), at 4× resolution so they stay sharp.
- **Map preview:** open `web/map.html` in a browser to preview just the map. Adding `?raf=timer` keeps it animating in a background tab.
- **Web version:** `npm run web` runs the whole app in a browser. Vercel builds and hosts the same web version from this repo using `vercel.json` (`npx expo export --platform web` → `dist`); every push to `main` redeploys it. Real use is on the phone.
- **Lint:** `npm run lint` checks the code.

## Secrets

There are none. Any future API key goes in `.env`, which is git-ignored, and never gets committed.

## Credits

Map data © OpenStreetMap contributors. Tiles by OpenFreeMap, routing by OSRM, search by Photon (Komoot), weather by Open-Meteo.
