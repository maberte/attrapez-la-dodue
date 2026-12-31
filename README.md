# Attrapez la dodue

A 3D game for the browser. Olivier follows a trail of croissants to find his friend OuOu, then has to catch him three times.

Suzie, a black Labrador, follows Olivier, sits when he stops, and barks when someone is spotted. Press R (🐕 on a phone) to have her search: she leads the way to OuOu, never more than 5 m from Olivier. Press again to call her back. When chased, OuOu throws his stinky clothes at Olivier (boxing gloves, robe, boxing boots, shorts). A hit slows Olivier for a few seconds, a swerve dodges it, and OuOu ends up in his T-shirt and boxer shorts. The menu offers two missions, in any order. The first is the park. In the second, OuOu runs to a car driven by Stephane. Olivier follows in his own, with Suzie beside him, and has to push them onto the verge four times; then OuOu gets out for a last catch on foot. Pat hides in the park too: catch him for 10 extra seconds, and he says he is injured, has to stop playing, and limps off for the rest of the game.

In the race, five ramps make the cars fly: press Space (Turbo on a phone) in the air for a barrel roll, which refills the turbo. Grab croissants and throw them at Stephane’s window with F (🥐) so he cannot see, honk with E (📣), and smash the pyramids of bakery boxes. Stephane shouts each time he is pushed onto the side of the road.

Mission 3 is a football match on a ground modelled after a real one (`src/stadium.js`, with its trees, cars, fences and ground surfaces in `src/ground.js`, and the fields, houses and hills past the second pitch in `src/beyond.js`). Three play against three with one goal, kept by Mathieu for both teams. You are Olivier, with Jerome and Pat, against Adrien, OuOu and Stephane. A team that wins the ball must take it out of the penalty area before it may shoot; first to five goals wins. Space (Tackle / Shoot on a phone) tackles without the ball and shoots with it, aimed with left or right; F (Pass) passes or asks for the ball. Adrien never passes or shoots: he dribbles round the penalty area until OuOu takes the ball, yells “J’ai !” and shoots. A tackle fails during Adrien’s tricks, when the ring round the ball is red. Pat injures himself whenever he gets the ball. Rules: `src/match.js`; drawing: `src/pitch.js`; kits: `tools/kits.mjs`, then `ONLY=player node tools/build-people.mjs` (again with `LITE=1`) and `node tools/build-kits.mjs`. Check with `node test/match.mjs 1 60 [slow|still]`.

Mission 4 is a walk around the same ground with everybody except Jerome (`src/walk.js` has the rules, `src/stroll.js` draws it). Choose who you are at the start, or change from the pause menu. There is no clock and nothing to lose: golden lights mark ten places where a friend has something to say. Space (Kick / Talk on a phone) kicks the ball or talks to a friend, F (⚽) brings the ball back, E (📣) uses your voice and R (📷) takes a group picture. The words are in `src/text.js`, under `spotLines` and `chat`.

## Play or change it on this computer

    npm install
    npm run dev

Then open http://localhost:5180. Add `?touch` to the address to see the phone controls on a computer.

To try it on a phone on the same Wi-Fi, run `npm run dev:phone` instead and open the "Network" address it prints.

## Test the rules

    node test/bot.mjs 1 10

A bot plays games 1 to 10 and reports how many it wins. Add `pat` at the end to make it catch Pat first.

    node test/walk.mjs

Checks that all ten places of mission 4 can be reached on foot, as each character.

    node test/voice.mjs sound-samples

Measures Olivier's voice and saves it as a WAV file to listen to. Olivier shouts when the player presses E, or 📣 on a phone.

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
    node tools/build-car.mjs
    node tools/build-dog.mjs

Run the two build scripts again with the environment variable `LITE=1` for the phone version. Sources and licences are in `ASSETS.md` and `public/credits.txt`.
