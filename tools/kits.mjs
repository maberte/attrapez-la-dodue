// The two football kits, and who wears which hair. Colours are [r, g, b].
const WHITE = [238, 238, 234], GOLD = [226, 172, 52], PINK = [240, 112, 164], BLACK = [30, 30, 36];
const BLUE = { shirt: [26, 62, 168], trim: GOLD, band: [222, 70, 36], stripe: true, shorts: WHITE, socks: [26, 62, 168], boots: [240, 210, 40] }, ROSE = { shirt: PINK, trim: WHITE, shorts: BLACK, socks: PINK, boots: [236, 236, 236] };
export const TEAM = {
  adrien: [{ ...BLUE, name: 'ADRIEN', number: 10 }, { hair: [22, 19, 18], stubble: 0.35, short: true }],
  jerome: [{ ...ROSE, name: 'JEROME', number: 4 }, { hair: [92, 62, 40], stubble: 0.6 }],
  lucas: [{ ...ROSE, name: 'LUCAS', number: 8, boots: [70, 190, 220] }, { hair: [44, 33, 27] }], // in the game he wears Pat's head and cap (borrowHead in src/pitch.js)
  stephan: [{ ...BLUE, name: 'STEPHAN', number: 13 }, { hair: [52, 40, 32] }], // his rally helmet hides his head
  mathieu: [{ ...ROSE, shirt: [238, 122, 30], socks: [238, 122, 30], trim: BLACK, boots: [40, 40, 46], name: 'MATHIEU', number: 1 }, { hair: [40, 27, 19], stubble: 0.25, short: true }], // the goalkeeper of both teams, so in neither colour; no picture yet, so a neutral look
};
export const OUOU = { ...BLUE, name: 'OUOU', number: 9 }, OLIVIER = { ...ROSE, name: 'OLIVIER', number: 7 };
