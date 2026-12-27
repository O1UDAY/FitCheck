import type { P, Points } from "./points";
/** The stance clothes are laid out in: someone standing straight, facing the camera. Set by hand, in pixels of a 1267 by 1900 picture that starts at TOP. */
export const MAN = { w: 1267, h: 1560 };
const TOP = 320;
export const MAN_POINTS: Points = Object.fromEntries(Object.entries({ crown: [655, 373], earL: [592, 500], earR: [718, 494], chin: [660, 560], neckL: [600, 588], neckR: [722, 585], shL: [492, 650], shR: [838, 650], elL: [507, 910], elR: [834, 910], wrL: [495, 1130], wrR: [851, 1105], waistL: [521, 1090], waistR: [806, 1090], crotch: [666, 1203], knL: [571, 1400], knR: [758, 1400], anL: [549, 1632], anR: [790, 1628], toeL: [450, 1806], toeR: [842, 1818] } as Points).map(([k, p]) => [k, [p[0], p[1] - TOP] as P]));
