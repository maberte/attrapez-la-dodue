// The two football kits, and who wears which hair. Colours are [r, g, b].
const WHITE = [238, 238, 234], GOLD = [226, 172, 52], PINK = [240, 112, 164], DEEP = [168, 40, 100], BLACK = [30, 30, 36];
const BLUE = { shirt: [26, 62, 168], trim: GOLD, band: [222, 70, 36], stripe: true, shorts: WHITE, socks: [26, 62, 168], boots: [240, 210, 40] }, ROSE = { shirt: PINK, trim: WHITE, shorts: BLACK, socks: PINK, boots: [236, 236, 236] };
export const TEAM = {
  adrien: [{ ...BLUE, name: 'ADRIEN', number: 10 }, { hair: [22, 19, 18], stubble: 0.35, short: true }],
  jerome: [{ ...ROSE, name: 'JEROME', number: 4 }, { hair: [92, 62, 40], stubble: 0.6 }],
  lucas: [{ ...ROSE, name: 'LUCAS', number: 8, boots: [70, 190, 220] }, { hair: [196, 150, 84] }],
};
export const OUOU = { ...BLUE, name: 'OUOU', number: 9 }, OLIVIER = { shirt: PINK, dark: DEEP, trim: WHITE, shorts: BLACK, name: 'OLIVIER', number: 1 };
