# Attrapez la dodue

A 3D game for the browser. Olivier follows a trail of croissants to find his friend OuOu, then has to catch him three times.

Suzie, a black Labrador, follows Olivier, sits when he stops, and barks when someone is spotted. Pat hides in the park too: catch him for 10 extra seconds, and he says he is injured, has to stop playing, and limps off for the rest of the game.

## Play or change it on this computer

    npm install
    npm run dev

Then open http://localhost:5180. Add `?touch` to the address to see the phone controls on a computer.

To try it on a phone on the same Wi-Fi, run `npm run dev:phone` instead and open the "Network" address it prints.

## Test the rules

    node test/bot.mjs 1 10

A bot plays games 1 to 10 and reports how many it wins. Add `pat` at the end to make it catch Pat first.

    node test/voice.mjs sound-samples

Measures the voices of Olivier and OuOu and saves them as WAV files to listen to. Olivier shouts about every 4 seconds next to OuOu and every 14 seconds from far away (`yellGap` in `src/main.js`).

## Publish on Azure Static Web Apps

`npm run build` writes the finished site to `dist` (static files only, no server). Settings for Azure are in `public/staticwebapp.config.json`.

From this folder, with the Azure CLI signed in (`az login`):

    az staticwebapp create --name attrapez-la-dodue --resource-group <group> --location westeurope --sku Free
    npm run build
    npx @azure/static-web-apps-cli deploy ./dist --env production --app-name attrapez-la-dodue --resource-group <group>

Or, from a GitHub repository, choose these build settings in the Azure portal: app location `/`, output location `dist`, no API. `public/assets` and `public/assets-lite` must be in the repository; `raw-assets` must not.

## 3D files

`public/assets` is the full version and `public/assets-lite` is the one phones load. To rebuild them from the originals:

    node tools/fetch-assets.mjs
    node tools/build-props.mjs
    node tools/build-people.mjs
    node tools/build-dog.mjs

Run the two build scripts again with the environment variable `LITE=1` for the phone version. Sources and licences are in `ASSETS.md` and `public/credits.txt`.
