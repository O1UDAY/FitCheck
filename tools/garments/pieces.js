import { Cloth, rng } from './engine.js';
const M = f => [1000 - f[0], f[1], 1000 - f[2], f[3], 1000 - f[4], f[5], f[6], f[7], -(f[8] ?? .5)];
const sleeveFolds = (s, a = 1) => { const r = rng(s), f = []; for (let i = 0; i < 6; i++) { const y = 505 + i * 30 + r() * 14; f.push([384 - (y - 380) * .28, y, 350 - (y - 420) * .1, y + 14 + r() * 26, 304 - (y - 560) * .1, y + (r() - .3) * 40, 8 + r() * 6, (3 + r() * 3.4) * a, .4]); } for (let i = 0; i < 4; i++) { const y = 706 + i * 21; f.push([350 - i * 4, y, 316, y + 14, 280 - i * 3, y + r() * 12, 7 + r() * 3, (2.2 + r() * 2.2) * a, .3]); } f.push([408, 440, 372, 490, 322, 560, 14, 5 * a], [400, 400, 345, 440, 318, 520, 11, 4 * a]); return f; };
const torsoFolds = (s, a = 1, y1 = 860) => { const r = rng(s), f = []; for (const m of [0, 1]) { const g = []; g.push([400, 470 + r() * 20, 430, 540, 478, 610 + r() * 40, 13, 5 * a], [396, 505, 415, 600 + r() * 30, 452, 720, 14, 5.6 * a], [398, 450, 440, 480 + r() * 16, 486, 505, 11, 3.4 * a]); for (let i = 0; i < 3; i++) { const x = 402 + i * 28 + r() * 10; g.push([x, 640 + r() * 60, x + 10 - r() * 22, 760, x + 4, y1 + 20, 10 + r() * 6, (3 + r() * 3.2) * a]); } f.push(...(m ? g.map(M) : g)); } return f; };
const legFolds = (s, a = 1, hem = 1690, out = 356) => { const r = rng(s), f = []; for (const m of [0, 1]) { const g = [[494, 915, 445, 940, 384, 922, 12, 4.6 * a], [494, 938, 440, 990, 378, 1000, 13, 5.2 * a], [490, 972, 452, 1050, 398, 1100, 12, 4 * a]]; for (let i = 0; i < 5; i++) { const y = 1190 + i * 32 + r() * 10; g.push([i % 2 ? out + 8 : 488, y, 430, y + 18 + r() * 16, i % 2 ? 472 : out + 34, y + 4 + r() * 28, 9 + r() * 6, (2.8 + r() * 3.2) * a]); } for (let i = 0; i < 5; i++) { const y = hem - 124 + i * 25 + r() * 6; g.push([i % 2 ? out + 4 : 490, y, 425, y + 22, i % 2 ? 484 : out + 8, y + 2 + r() * 14, 9 + r() * 4, (3.2 + r() * 3.6) * a]); } g.push([420 + r() * 10, 1010, 424, 1100, 416, 1200, 15, 3 * a, 0]); f.push(...(m ? g.map(M) : g)); } return f; };
const SLEEVE = 'M404 338 C362 346 340 380 332 440 C324 500 304 560 294 620 C286 690 274 740 266 790 C282 802 306 808 325 804 C340 750 364 690 374 630 L408 480Z';
const BODY = (hem, w = 0) => `M436 330 C444 366 556 366 564 330 C590 338 608 344 618 356 C606 420 606 480 ${612 + w} 560 L${614 + w} ${hem - 6} C560 ${hem + 8} 440 ${hem + 8} ${386 - w} ${hem - 6} L${388 - w} 560 C394 480 394 420 382 356 C392 344 410 338 436 330Z`;
const neckBack = (c, color, fabric = 'jersey') => c.part({ color, fabric, path: 'M436 326 C470 310 530 310 564 326 L556 372 L444 372Z', R: 18, wrinkle: 0, lift: 0 });
const btn = (c, x, y, r = 5, color = '#e9e4da', o = {}) => c.part({ color, fabric: 'smooth', path: `M${x - r} ${y} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0Z`, R: r, depth: .7, edge: 1.5, wrinkle: 0, lift: 2, spec: .3, gloss: 20, ...o });
const armholes = ['M394 350 C404 400 402 460 390 512', 'M606 350 C596 400 598 460 610 512'];

export const form = () => {
  const c = new Cloth([215, 50, 570, 1720], 1), o = { color: '#cdc6bb', fabric: 'form', spec: .10, gloss: 20, wrinkle: 0, edge: 1, sheen: .05, lift: 10, shade: .55 };
  const half = m => { const X = x => m ? 1000 - x : x; return X; };
  const L = 'C440 346 372 346 350 384 C334 420 334 480 326 540 C318 600 300 660 292 730 C286 790 270 830 268 872 C268 902 276 926 288 926 C300 926 302 904 306 886 L318 858 C324 838 316 822 316 806 C330 750 354 690 364 630 C370 580 382 530 392 492 C400 560 404 610 398 664 C390 720 380 770 379 830 C376 940 390 1070 402 1180 C406 1240 398 1310 400 1380 C404 1480 424 1570 430 1650 C428 1690 404 1700 402 1732 C402 1752 424 1756 444 1756 C464 1756 474 1744 472 1716 C470 1690 470 1670 472 1650 C478 1560 490 1440 484 1360 C480 1290 486 1240 490 1180 C496 1080 498 990 498 922';
  const flip = L.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${1000 - x} ${y}`);
  // right half is drawn by reversing direction through a second subpath sharing the centre line
  c.part({ ...o, path: [`M500 236 L460 236 C464 280 462 318 458 336 440 342 ${L} L500 922Z`, `M500 236 L540 236 C536 280 538 318 542 336 560 342 ${flip} L500 922Z`, 'M494 236 L506 236 L506 916 L494 916Z'], R: 74, depth: .62, folds: [[404, 486, 446, 520, 494, 486, 24, 3.4, 0], M([404, 486, 446, 520, 494, 486, 24, 3.4, 0]), [500, 540, 500, 650, 500, 760, 12, -3, 0], [430, 362, 462, 372, 492, 384, 9, 3, 0], M([430, 362, 462, 372, 492, 384, 9, 3, 0]), [418, 1200, 440, 1226, 466, 1202, 14, 3, 0], M([418, 1200, 440, 1226, 466, 1202, 14, 3, 0])] });
  c.part({ ...o, path: 'M500 74 C454 74 432 110 433 158 C434 212 464 266 500 266 C536 266 566 212 567 158 C568 110 546 74 500 74Z', R: 76, depth: .85, lift: 14 });
  return c;
};
const teeOf = (color, dark) => () => { const c = new Cloth([275, 300, 450, 590]), o = { color, fabric: 'jersey', sheen: .12, spec: .012, wrinkle: .5 };
  neckBack(c, dark);
  c.both({ ...o, path: 'M412 338 C372 348 344 372 330 420 L294 560 C318 580 352 588 380 586 L404 480Z', R: 52, depth: .7, folds: [[398, 440, 362, 470, 326, 540, 14, 6], [404, 480, 372, 520, 350, 590, 12, 5], [372, 372, 345, 420, 318, 500, 13, 4]], stitch: ['M299 548 C322 566 354 575 382 573'], stitchColor: color, seed: 5 });
  c.part({ ...o, path: BODY(866), R: 90, depth: .42, folds: torsoFolds(3, .9), stitch: ['M386 846 C440 860 560 860 614 846'], stitchColor: color, seams: armholes, pucker: .5 });
  c.part({ ...o, path: 'M436 330 C444 386 556 386 564 330 L551 325 C540 368 460 368 449 325Z', R: 9, wrinkle: 0, fabric: 'rib', grain: .25, lift: 3 }); return c; };
export const tee = teeOf('#ece9e2', '#a9a59c');
export const teeblack = teeOf('#26262a', '#141416');

export const shirt = () => { const c = new Cloth([245, 285, 510, 640]), o = { color: '#a9c0dc', fabric: 'oxford', sheen: .06, spec: .02, wrinkle: .62, crumple: .22 };
  neckBack(c, '#7f97b5', 'oxford');
  c.both({ ...o, path: SLEEVE, R: 42, depth: .85, folds: sleeveFolds(31, 1.05), seed: 8 });
  c.both({ ...o, path: 'M268 776 C286 790 310 796 330 791 L322 836 C302 842 278 836 262 826Z', R: 12, depth: .5, wrinkle: .1, crumple: 0, stitch: ['M269 783 C286 796 309 802 328 798', 'M264 819 C280 828 302 834 321 829'], lift: 4 });
  c.part({ ...o, path: 'M436 330 C444 366 556 366 564 330 C590 338 608 344 618 356 C606 420 606 480 612 560 L616 850 C606 884 570 902 500 902 C430 902 394 884 384 850 L388 560 C394 480 394 420 382 356 C392 344 410 338 436 330Z', R: 90, depth: .40, folds: torsoFolds(33, .95, 870), seams: armholes, stitch: ['M390 850 C402 878 434 893 500 893 C566 893 598 878 610 850'], pucker: .5 });
  c.part({ ...o, path: 'M487 372 L513 372 L514 899 L486 899Z', R: 6, depth: .35, wrinkle: .12, crumple: 0, stitch: ['M491 376 L490 896', 'M509 376 L510 896'], lift: 3 });
  c.part({ ...o, path: 'M532 494 L590 490 L592 556 L563 572 L534 560Z', R: 6, depth: .3, wrinkle: .15, crumple: 0, stitch: ['M536 505 L588 501', 'M537 512 L538 557 L563 567 L588 553 L586 508'], lift: 3 });
  for (const y of [420, 496, 572, 648, 724, 800]) btn(c, 500, y, 4.6);
  c.both({ ...o, path: 'M438 306 C430 318 426 330 428 342 L456 408 L500 366 C480 356 458 336 446 304Z', R: 10, depth: .6, wrinkle: .1, crumple: 0, stitch: ['M433 340 L458 400 L492 367'], lift: 6 });
  c.part({ ...o, path: 'M442 304 C476 292 524 292 558 304 L548 322 C524 312 476 312 452 322Z', R: 9, depth: .6, wrinkle: 0, crumple: 0, lift: 3 });
  btn(c, 500, 372, 4.4); return c; };

export const knit = () => { const c = new Cloth([240, 290, 520, 600]), o = { color: '#ddd2bd', fabric: 'knit', sheen: .22, spec: .008, wrinkle: .5 };
  neckBack(c, '#a89c86', 'rib');
  c.both({ ...o, path: 'M404 338 C358 346 334 382 326 440 C318 500 296 560 286 620 C276 690 266 730 262 772 C282 784 308 790 330 786 C346 740 370 690 380 630 L410 480Z', R: 46, depth: .85, folds: sleeveFolds(41, 1.1), seed: 12 });
  c.both({ ...o, fabric: 'rib', grain: .6, path: 'M264 766 C284 780 308 786 330 782 L322 836 C304 842 282 838 266 828Z', R: 18, depth: .7, wrinkle: .1, lift: 4 });
  c.part({ ...o, path: BODY(836, 8), R: 95, depth: .44, folds: torsoFolds(43, 1.05, 820), seams: armholes, pucker: 1.4 });
  c.part({ ...o, fabric: 'rib', grain: .6, path: 'M378 822 C440 840 560 840 622 822 L614 872 C560 884 440 884 386 872Z', R: 22, depth: .55, wrinkle: .15, lift: 4 });
  c.part({ ...o, fabric: 'rib', grain: .45, path: 'M432 328 C442 392 558 392 568 328 L550 320 C540 364 460 364 450 320Z', R: 14, depth: .8, wrinkle: 0, lift: 4 }); return c; };

export const hoodie = () => { const c = new Cloth([235, 215, 530, 675]), o = { color: '#8f9093', fabric: 'fleece', sheen: .16, spec: .008, wrinkle: .62 };
  c.part({ ...o, path: 'M428 372 C404 330 410 262 446 236 C478 218 522 218 554 236 C590 262 596 330 572 372 L540 400 L460 400Z', R: 46, depth: .8, folds: [[430, 340, 420, 290, 452, 250, 11, 5], M([430, 340, 420, 290, 452, 250, 11, 5])] });
  c.part({ ...o, color: '#6a6b6e', path: 'M456 392 C436 340 444 280 468 264 C486 254 514 254 532 264 C556 280 564 340 544 392Z', R: 26, depth: -.35, wrinkle: .3, lift: 0 });
  c.both({ ...o, path: 'M404 338 C356 346 330 384 322 440 C312 500 290 560 280 620 C270 690 260 730 256 772 C278 786 308 792 332 787 C348 740 374 690 384 630 L412 480Z', R: 50, depth: .85, folds: sleeveFolds(51, 1.3), seed: 6 });
  c.both({ ...o, fabric: 'rib', grain: .45, path: 'M260 768 C282 782 308 788 330 784 L322 834 C304 840 282 836 266 826Z', R: 18, depth: .7, wrinkle: .1, lift: 4 });
  c.part({ ...o, path: BODY(832, 10), R: 96, depth: .46, folds: torsoFolds(53, 1.25, 700), seams: armholes, stitch: ['M400 352 C410 400 408 460 396 512', 'M600 352 C590 400 592 460 604 512'], pucker: .8 });
  c.part({ ...o, path: 'M436 664 C480 658 520 658 564 664 C572 700 588 730 602 742 L600 818 C540 826 460 826 400 818 L398 742 C412 730 428 700 436 664Z', R: 34, depth: .32, wrinkle: .5, folds: [[430, 800, 470, 770, 490, 700, 13, 4], M([440, 806, 480, 760, 486, 690, 13, 4])], stitch: ['M440 671 C480 665 520 665 560 671', 'M430 678 C424 708 414 734 405 745', 'M570 678 C576 708 586 734 595 745'], lift: 5 });
  c.part({ ...o, fabric: 'rib', grain: .45, path: 'M376 818 C440 834 560 834 624 818 L614 868 C560 880 440 880 386 868Z', R: 22, depth: .55, wrinkle: .15, lift: 4 });
  c.both({ ...o, path: 'M500 416 C470 408 436 376 428 340 C424 318 430 300 440 290 C446 330 464 366 500 384Z', R: 17, depth: .8, wrinkle: .25, stitch: ['M446 326 C456 354 476 374 498 384'], lift: 7 });
  for (const m of [0, 1]) c.part({ color: '#e6e3dc', fabric: 'canvas', stroke: 5.4, path: m ? 'M528 398 C532 440 522 480 528 540' : 'M472 398 C466 440 476 490 470 556', R: 3, depth: 1, wrinkle: 0, edge: 1, lift: 3 }); return c; };

const leatherOf = lining => () => { const c = new Cloth([245, 280, 510, 590]), o = { color: '#1a191c', fabric: 'leather', spec: .24, gloss: 13, wrinkle: .55, crumple: .34, sheen: .05 };
  if (lining) c.part({ color: '#2b2424', fabric: 'suiting', path: 'M430 318 C470 306 530 306 570 318 L600 420 L604 806 L396 806 L400 420Z', R: 30, depth: .2, spec: .08, wrinkle: .8 });
  c.both({ ...o, path: SLEEVE, R: 44, depth: .9, folds: sleeveFolds(7, 1.25), seams: ['M349 372 C336 470 326 560 306 640 C298 700 292 750 286 800'], stitch: ['M270 768 C286 780 312 786 331 782'], stitchColor: '#3a383c', seed: 9 });
  c.both({ ...o, path: 'M432 322 C408 330 392 336 376 352 C392 420 392 480 386 560 L380 800 C410 812 440 814 462 812 L470 560 C468 470 456 390 432 322Z', R: 56, depth: .55, folds: [[392, 470, 415, 540, 452, 600, 12, 5], [388, 560, 410, 640, 440, 730, 13, 6], [396, 440, 425, 460, 455, 470, 10, 4], [400, 690, 430, 720, 460, 712, 10, 4]], seams: ['M388 410 C410 424 440 428 460 424', 'M416 428 C412 560 410 680 406 806'], zip: ['M462 430 C470 560 466 700 462 806'], seed: 4 });
  c.both({ ...o, path: 'M400 640 L446 612 L450 622 L404 652Z', R: 6, depth: .5, wrinkle: 0, crumple: 0, zip: ['M405 645 L446 619'], lift: 3 });
  c.both({ ...o, path: 'M380 784 C408 796 440 798 463 796 L462 824 C438 828 408 826 379 814Z', R: 13, depth: .6, crumple: .2, stitch: ['M380 790 C408 802 440 804 463 802'], stitchColor: '#3a383c', lift: 4 });
  c.both({ ...o, path: 'M434 318 C426 350 424 380 432 404 L404 420 L440 470 C448 500 456 530 466 556 C474 500 470 420 452 366 C446 346 444 330 446 316Z', R: 20, depth: .7, crumple: .2, stitch: ['M438 326 C431 352 430 378 438 407 L413 422 L446 466 C453 494 459 516 465 536'], stitchColor: '#444247', lift: 8, seed: 21 });
  c.both({ ...o, path: 'M446 300 C424 308 412 326 410 352 C420 366 434 372 446 370 C446 350 454 330 470 316Z', R: 14, depth: .8, crumple: .15, lift: 6 });
  c.part({ ...o, path: 'M446 300 C480 288 520 288 554 300 L532 318 C512 311 488 311 468 318Z', R: 12, depth: .7, crumple: .1, lift: 4 });
  for (const m of [0, 1]) { btn(c, m ? 580 : 420, 414, 4.4, '#c9c9cc', { spec: .8 }); btn(c, m ? 572 : 428, 350, 3.8, '#c9c9cc', { spec: .8 }); } return c; };
export const leather = leatherOf(true), leather_front = leatherOf(false);

const coatOf = lining => () => { const c = new Cloth([240, 280, 520, 980], 1.25), o = { color: '#b0885a', fabric: 'wool', spec: .01, sheen: .28, wrinkle: .5 };
  if (lining) c.part({ color: '#6d4a35', fabric: 'suiting', path: 'M430 318 C470 306 530 306 570 318 L606 420 L618 1216 L382 1216 L394 420Z', R: 40, depth: .2, spec: .10, gloss: 9, wrinkle: 1, folds: [[470, 700, 460, 950, 472, 1210, 14, 5], [530, 760, 540, 950, 524, 1210, 14, 5]] });
  c.both({ ...o, path: 'M402 336 C352 346 330 384 322 440 C312 500 292 560 282 620 C272 700 262 760 256 826 C276 842 308 848 332 842 C346 780 372 700 384 630 L412 480Z', R: 50, depth: .85, folds: sleeveFolds(71, .9), seams: ['M340 372 C326 470 318 560 298 640 C288 710 282 780 278 838'], seed: 19 });
  c.both({ ...o, path: 'M432 322 C404 330 388 338 372 354 C388 420 390 480 384 560 C378 720 366 960 360 1226 C396 1238 440 1240 474 1238 L484 640 C482 520 466 400 432 322Z', R: 80, depth: .45, folds: [[392, 470, 415, 550, 455, 640, 14, 4.5], [386, 600, 392, 800, 380, 1200, 17, 6], [420, 760, 428, 960, 414, 1240, 18, 6], [452, 820, 462, 1000, 448, 1240, 16, 4.5]], seams: ['M414 520 C408 640 410 760 404 1000'], seed: 14 });
  c.both({ ...o, path: 'M394 776 L450 766 L452 794 L396 806Z', R: 7, depth: .5, wrinkle: .1, lift: 5 });
  c.both({ ...o, path: 'M432 318 C420 360 414 400 420 432 L392 446 L436 520 C450 560 464 600 482 640 C488 540 478 440 454 370 C446 346 444 330 446 316Z', R: 20, depth: .6, wrinkle: .25, lift: 8, seed: 23 });
  c.both({ ...o, path: 'M446 298 C418 308 404 332 402 372 L424 420 C430 396 444 360 470 318Z', R: 15, depth: .75, wrinkle: .15, lift: 7 });
  c.part({ ...o, path: 'M446 298 C480 286 520 286 554 298 L532 320 C512 312 488 312 468 320Z', R: 12, depth: .7, wrinkle: 0, lift: 4 });
  for (const y of [660, 760, 860]) btn(c, 530, y, 8, '#4a3423'); for (const y of [672, 772, 872]) c.part({ color: '#7c5b38', fabric: 'smooth', stroke: 2.2, path: `M462 ${y} L476 ${y - 1}`, R: 1, wrinkle: 0, lift: 0 }); return c; };
export const coat = coatOf(true), coat_front = coatOf(false);

const blazerOf = lining => () => { const c = new Cloth([245, 280, 510, 640]), o = { color: '#2a3043', fabric: 'suiting', spec: .02, sheen: .16, wrinkle: .36 };
  if (lining) c.part({ color: '#4b4f63', fabric: 'suiting', path: 'M430 318 C470 306 530 306 570 318 L600 420 L604 850 L396 850 L400 420Z', R: 30, depth: .2, spec: .12, gloss: 9, wrinkle: .8 });
  c.both({ ...o, path: SLEEVE, R: 44, depth: .85, folds: sleeveFolds(81, .75), seed: 29 });
  c.both({ ...o, path: 'M432 322 C404 330 390 338 376 354 C392 420 394 500 390 560 C390 640 378 760 374 868 C400 886 440 890 470 872 C484 850 488 800 490 640 C484 520 466 400 432 322Z', R: 66, depth: .48, folds: [[394, 480, 416, 550, 460, 620, 13, 4.4], [388, 660, 396, 760, 384, 880, 15, 4], [440, 660, 446, 760, 440, 880, 14, 3.4]], seams: ['M420 540 C416 620 418 690 414 740'], seed: 24 });
  c.both({ ...o, path: 'M392 742 L452 734 L454 760 L394 770Z', R: 6, depth: .5, wrinkle: .1, lift: 5 });
  c.part({ ...o, path: 'M534 506 L588 496 L590 510 L536 521Z', R: 4, depth: .5, wrinkle: 0, lift: 3 });
  c.both({ ...o, path: 'M432 318 C422 352 418 384 424 412 L400 426 L440 494 C454 540 470 590 488 636 C492 540 480 440 454 370 C446 346 444 330 446 316Z', R: 17, depth: .6, wrinkle: .15, lift: 8, seed: 33 });
  c.both({ ...o, path: 'M446 300 C422 308 410 330 408 362 L426 402 C432 384 446 352 470 318Z', R: 13, depth: .75, wrinkle: .1, lift: 6 });
  c.part({ ...o, path: 'M446 300 C480 288 520 288 554 300 L532 320 C512 312 488 312 468 320Z', R: 11, depth: .7, wrinkle: 0, lift: 4 });
  btn(c, 522, 656, 6.5, '#171a26'); btn(c, 524, 742, 6.5, '#171a26'); return c; };
export const blazer = blazerOf(true), blazer_front = blazerOf(false);

const legs = (out, hem, inn = 10) => { const l = `M388 806 C378 900 ${out + 8} 1010 ${out + 4} 1150 L${out} ${hem - 6} C${out + 40} ${hem + 8} ${470 - inn} ${hem + 8} ${496 - inn} ${hem - 6} L492 1000 L500 934`; return `${l} L508 1000 L${504 + inn} ${hem - 6} C${530 + inn} ${hem + 8} ${960 - out} ${hem + 8} ${1000 - out} ${hem - 6} L${996 - out} 1150 C${992 - out} 1010 622 900 612 806 C560 818 440 818 388 806Z`; };
const waist = (c, o, extra = {}) => c.part({ ...o, path: 'M386 782 C440 796 560 796 614 782 L616 816 C560 830 440 830 384 816Z', R: 10, depth: .5, wrinkle: .1, folds: [], crumple: 0, lift: 4, ...extra });
export const jeans = () => { const c = new Cloth([325, 770, 350, 940], 1.35), fade = (x, y) => { const g = (cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2); return .42 * (g(425, 1050, 34, 190) + g(575, 1050, 34, 190)) + .34 * (g(425, 1270, 40, 90) + g(575, 1270, 40, 90)); }, o = { color: '#33486b', fabric: 'denim', fade, fadeColor: '#a9bbcf', wrinkle: .75, crumple: .3, spec: .012 };
  c.part({ color: '#1c2638', fabric: 'denim', path: 'M388 784 C440 770 560 770 612 784 L606 806 L394 806Z', R: 8, wrinkle: 0 });
  c.part({ ...o, path: legs(344, 1692, 4), R: 72, depth: .55, folds: legFolds(91, 1.25, 1692, 344), seams: ['M500 800 L500 936', 'M388 830 C374 960 362 1200 354 1684', 'M612 830 C626 960 638 1200 646 1684'], stitch: ['M396 822 C402 862 430 880 456 822', 'M604 822 C598 862 570 880 544 822', 'M506 822 L508 900 C508 920 502 930 498 934', 'M348 1670 C390 1682 460 1682 492 1670', 'M508 1670 C540 1682 610 1682 652 1670'], stitchColor: '#c08a4a', seed: 41 });
  waist(c, o, { stitch: ['M387 788 C440 802 560 802 613 788', 'M386 811 C440 825 560 825 614 811'], stitchColor: '#c08a4a' });
  for (const x of [420, 580]) c.part({ ...o, path: `M${x - 6} 780 L${x + 6} 780 L${x + 6} 826 L${x - 6} 826Z`, R: 4, wrinkle: 0, crumple: 0, lift: 3 }); btn(c, 500, 808, 7, '#b98b55', { spec: .6 }); return c; };
export const trousers = () => { const c = new Cloth([330, 770, 340, 940], 1.35), o = { color: '#4a4a4e', fabric: 'suiting', wrinkle: .3, spec: .015, sheen: .12 }, crease = [[426, 830, 424, 1200, 420, 1700, 9, 7, .9], M([426, 830, 424, 1200, 420, 1700, 9, 7, .9]), [446, 816, 446, 880, 440, 990, 8, 5], M([446, 816, 446, 880, 440, 990, 8, 5])];
  c.part({ color: '#232326', fabric: 'suiting', path: 'M388 784 C440 770 560 770 612 784 L606 806 L394 806Z', R: 8, wrinkle: 0 });
  c.part({ ...o, path: legs(356, 1688, 8), R: 72, depth: .5, folds: [...legFolds(101, .55, 1688, 356), ...crease], seams: ['M500 812 L500 936', 'M396 822 C392 860 388 890 380 920', 'M604 822 C608 860 612 890 620 920'], pucker: .3, seed: 47 });
  waist(c, o); btn(c, 506, 803, 5, '#2a2a2c'); return c; };
export const cargo = () => { const c = new Cloth([310, 770, 380, 940], 1.35), o = { color: '#6b6a4c', fabric: 'twill', wrinkle: .85, crumple: .45, spec: .01, sheen: .08 };
  c.part({ color: '#33331f', fabric: 'twill', path: 'M388 784 C440 770 560 770 612 784 L606 806 L394 806Z', R: 8, wrinkle: 0 });
  c.part({ ...o, path: legs(344, 1690, 6), R: 74, depth: .55, folds: legFolds(111, 1.4, 1690, 344), seams: ['M500 812 L500 936', 'M388 830 C374 960 362 1200 354 1684', 'M612 830 C626 960 638 1200 646 1684', 'M352 1300 C400 1312 450 1312 488 1300', 'M648 1300 C600 1312 550 1312 512 1300'], stitch: ['M396 822 C392 870 384 900 376 916', 'M604 822 C608 870 616 900 624 916'], stitchColor: '#8b8a68', seed: 53 });
  c.both({ ...o, path: 'M348 1080 L424 1088 L420 1226 L340 1216Z', R: 15, depth: .6, wrinkle: .6, crumple: .5, folds: [[352, 1200, 380, 1160, 416, 1150, 10, 4]], stitch: ['M352 1112 L346 1211 L415 1220 L419 1114'], stitchColor: '#8b8a68', lift: 7 });
  c.both({ ...o, path: 'M345 1062 L427 1070 L425 1116 L343 1108Z', R: 8, depth: .6, wrinkle: .3, crumple: .2, stitch: ['M349 1068 L423 1075', 'M348 1102 L420 1110'], stitchColor: '#8b8a68', lift: 6 });
  waist(c, o, { stitch: ['M387 788 C440 802 560 802 613 788'], stitchColor: '#8b8a68' }); btn(c, 500, 806, 6, '#3a3a2a'); return c; };

// Worn (front) footwear
const frontShoe = (up, sole, o2 = {}) => { const c = new Cloth([385, 1600, 230, 175], 2);
  c.both({ color: sole, fabric: 'rubber', path: 'M398 1722 C396 1762 412 1768 440 1768 C468 1768 482 1760 480 1722Z', R: 12, depth: .5, wrinkle: 0, spec: .1 });
  if (o2.boot) c.both({ ...up, path: 'M424 1610 L478 1610 C480 1650 478 1680 480 1700 L418 1700 C420 1670 424 1640 424 1610Z', R: 24, depth: .8, folds: [[424, 1660, 450, 1672, 478, 1658, 7, 4], [420, 1682, 450, 1694, 480, 1680, 7, 4]] });
  c.both({ ...up, path: 'M424 1650 C436 1640 466 1640 474 1650 C482 1680 484 1704 482 1730 C482 1752 464 1758 440 1758 C414 1758 396 1750 398 1730 C400 1704 414 1680 424 1650Z', R: 34, depth: .8 });
  if (o2.lace) { c.both({ ...up, color: o2.tongue, path: 'M434 1636 C444 1630 460 1630 468 1636 L470 1700 C460 1706 440 1706 430 1700Z', R: 10, depth: .5, lift: 3 }); for (const y of [1656, 1670, 1684, 1698]) c.both({ color: o2.lace, fabric: 'canvas', stroke: 5, path: `M428 ${y + 4} L472 ${y}`, R: 2.6, depth: 1, wrinkle: 0, edge: 1, lift: 2 }); }
  if (o2.strap) c.both({ ...up, path: 'M414 1692 C434 1682 464 1682 484 1692 L484 1710 C464 1700 434 1700 408 1712Z', R: 7, depth: .6, lift: 4 }); return c; };
const wl = { color: '#e8e6e1', fabric: 'rubber', spec: .07, gloss: 18, wrinkle: .15 }, bl = { color: '#1d1a19', fabric: 'smooth', spec: .5, gloss: 26, wrinkle: .1 }, br = { color: '#5a3a26', fabric: 'leather', spec: .16, gloss: 16, wrinkle: .2 };
export const sneakers_front = () => frontShoe(wl, '#f1efea', { lace: '#f7f6f2', tongue: '#dcd9d2' });
export const loafers_front = () => frontShoe(bl, '#14110f', { strap: 1 });
export const boots_front = () => frontShoe(br, '#1f1814', { boot: 1, lace: '#2d1f17', tongue: '#4a2f1f' });

// Catalogue footwear, side profile in its own frame
export const sneakers = () => { const c = new Cloth([0, 0, 520, 290], 1.7), o = { ...wl, wrinkle: .25 };
  c.part({ ...o, color: '#c9c5bd', path: 'M56 66 C90 50 150 52 176 74 L186 110 L70 120Z', R: 14, depth: -.3 });
  c.part({ ...o, path: 'M46 84 C44 58 60 50 76 62 C104 82 136 84 160 66 C172 52 190 54 200 70 C240 118 300 148 372 158 C430 166 468 184 474 220 L472 236 L40 236 C32 190 40 130 46 84Z', R: 62, depth: .6, folds: [[330, 156, 336, 180, 326, 206, 8, 3], [306, 146, 312, 176, 304, 204, 8, 3]] });
  c.part({ ...o, path: 'M42 128 C80 120 116 128 132 152 C146 182 140 212 134 236 L38 236 C32 196 38 156 42 128Z', R: 20, depth: .35, stitch: ['M46 135 C80 128 110 134 126 156 C138 182 133 210 128 232'], stitchColor: '#ffffff', lift: 4 });
  c.part({ ...o, path: 'M176 78 C200 60 206 72 214 84 C246 122 292 146 338 154 C324 176 296 186 262 184 C224 180 192 146 176 78Z', R: 18, depth: .35, stitch: ['M184 86 C198 144 226 174 262 177 C290 179 314 172 328 158'], stitchColor: '#ffffff', lift: 4 });
  c.part({ ...o, path: 'M372 158 C430 166 468 184 474 220 L472 236 L352 236 C346 208 352 180 372 158Z', R: 24, depth: .4, stitch: ['M376 165 C360 184 354 208 359 232'], stitchColor: '#ffffff', lift: 3 });
  for (let i = 0; i < 6; i++) { const x = 204 + i * 22, y = 82 + i * 13.5 - i * i * .7; c.part({ color: '#f6f5f1', fabric: 'canvas', stroke: 8, path: `M${x} ${y} C${x + 2} ${y + 20} ${x - 6} ${y + 34} ${x - 14} ${y + 44 - i * 3}`, R: 4, depth: 1, edge: 1, wrinkle: 0, lift: 3 }); }
  c.part({ color: '#efede7', fabric: 'rubber', path: 'M34 224 C120 232 380 234 480 220 C490 232 490 254 476 262 C380 272 130 272 44 264 C30 258 30 238 34 224Z', R: 16, depth: .7, wrinkle: 0, spec: .05, seams: ['M38 252 C140 262 380 262 482 248'], pucker: 0, lift: 4 }); return c; };
export const loafers = () => { const c = new Cloth([0, 0, 520, 270], 1.7), o = { ...bl };
  c.part({ color: '#6b4a35', fabric: 'smooth', path: 'M64 92 C110 100 170 110 214 96 L240 130 L80 140Z', R: 12, depth: -.3, wrinkle: 0 });
  c.part({ ...o, path: 'M52 104 C54 84 66 80 78 90 C110 118 160 126 210 98 C226 86 244 92 256 104 C300 136 360 142 410 158 C452 172 474 190 474 216 L470 226 L44 226 C40 180 46 140 52 104Z', R: 60, depth: .62, folds: [[318, 134, 330, 160, 322, 196, 8, 3], [296, 124, 308, 156, 298, 196, 8, 2.4]] });
  c.part({ ...o, path: 'M256 100 C310 134 370 142 420 162 C404 178 360 178 320 170 C280 160 254 136 244 106Z', R: 20, depth: .5, seams: ['M250 112 C264 138 288 156 322 164 C360 172 396 172 414 164'], pucker: 2.4, lift: 4 });
  c.part({ ...o, path: 'M216 92 C236 80 262 88 276 104 L262 206 L198 214 C204 170 208 130 216 92Z', R: 14, depth: .4, stitch: ['M223 97 L206 207', 'M268 108 L255 201'], stitchColor: '#4a4442', cut: 'M226 132 L256 134 L250 148 L224 146Z', lift: 6 });
  c.part({ color: '#120f0e', fabric: 'rubber', path: 'M42 218 L472 218 C484 226 480 240 468 242 L160 242 L150 256 L48 256 C38 246 38 230 42 218Z', R: 9, depth: .5, wrinkle: 0, spec: .14, lift: 3 }); return c; };
export const boots = () => { const c = new Cloth([0, 0, 520, 440], 1.5), o = { ...br, wrinkle: .4, crumple: .16 };
  c.part({ ...o, color: '#3a2519', path: 'M70 36 C110 24 180 24 214 36 L210 60 L76 60Z', R: 10, depth: -.3 });
  c.part({ ...o, path: 'M66 40 C110 54 176 54 216 40 C220 100 224 160 246 206 C290 262 380 270 440 300 C474 318 486 340 484 378 L44 378 C40 300 74 230 70 160Z', R: 78, depth: .55, folds: [[84, 220, 140, 240, 220, 214, 13, 5], [78, 250, 150, 276, 246, 238, 13, 5], [86, 190, 150, 206, 222, 180, 11, 4], [320, 262, 330, 300, 318, 340, 11, 4]], stitch: ['M190 60 C196 140 200 200 224 240 C240 270 252 320 246 370'], stitchColor: '#a8794f', seed: 61 });
  c.part({ ...o, path: 'M352 268 C420 284 476 312 484 352 L484 378 L330 378 C324 336 330 296 352 268Z', R: 30, depth: .45, stitch: ['M356 277 C340 304 334 340 339 372'], stitchColor: '#a8794f', lift: 4, seed: 63 });
  c.part({ ...o, path: 'M46 290 C90 280 130 290 142 320 L144 378 L44 378 C42 340 44 312 46 290Z', R: 22, depth: .4, stitch: ['M50 298 C90 289 124 298 134 322 L136 372'], stitchColor: '#a8794f', lift: 4, seed: 66 });
  for (let i = 0; i < 7; i++) { const y = 74 + i * 26, x = 206 + (i > 3 ? (i - 3) * 13 : i); btn(c, x - 14, y + 5, 4.4, '#b08a55', { spec: .7 }); c.part({ color: '#2a1c14', fabric: 'canvas', stroke: 6, path: `M${x - 14} ${y + 4} L${x + 14} ${y - 3}`, R: 3, depth: 1, edge: 1, wrinkle: 0, lift: 3 }); }
  c.part({ color: '#1e1713', fabric: 'rubber', path: 'M38 368 L486 368 C498 378 496 396 484 400 L190 400 L178 420 L46 420 C34 408 34 384 38 368Z', R: 10, depth: .5, wrinkle: 0, spec: .1, seams: ['M40 384 L492 384'], pucker: 0, lift: 3 }); return c; };

export const beanie = () => { const c = new Cloth([410, 40, 180, 130], 3), o = { color: '#7c2f2c', fabric: 'rib', grain: .35, sheen: .2, spec: .005, wrinkle: .35 };
  c.part({ ...o, path: 'M424 118 C420 60 458 48 500 48 C542 48 580 60 576 118Z', R: 46, depth: .6, folds: [[470, 60, 460, 80, 452, 112, 8, 2], [520, 56, 530, 80, 540, 112, 8, 2]] });
  c.part({ ...o, path: 'M420 108 C460 120 540 120 580 108 L578 148 C540 160 460 160 422 148Z', R: 14, depth: .6, wrinkle: .15, lift: 4 }); return c; };
export const scarf = () => { const c = new Cloth([395, 270, 210, 560], 1.8), o = { color: '#8b8f86', fabric: 'wool', sheen: .3, spec: .004, wrinkle: .6 };
  c.part({ ...o, path: 'M516 350 C540 350 562 360 566 380 C574 500 570 620 576 760 L512 768 C510 620 512 480 508 380Z', R: 26, depth: .5, folds: [[530, 380, 536, 560, 532, 768, 10, 5], [554, 390, 556, 560, 560, 768, 9, 4]], seed: 71 });
  for (let i = 0; i < 11; i++) c.part({ ...o, stroke: 3.4, path: `M${515 + i * 5.8} 762 q${i % 3 - 1} 18 ${i % 2 ? 2 : -2} 34`, R: 2, depth: 1, edge: 1, wrinkle: 0, lift: 0 });
  c.part({ ...o, path: 'M434 300 C426 330 428 362 446 384 C476 408 528 408 556 384 C574 360 574 328 566 300 C560 330 530 346 500 346 C470 346 440 330 434 300Z', R: 26, depth: .9, folds: [[434, 326, 470, 376, 560, 350, 8, 6], [440, 356, 490, 398, 562, 366, 8, 5]], lift: 9, seed: 74 }); return c; };
export const sunglasses = () => { const c = new Cloth([425, 125, 150, 60], 7), o = { color: '#1b1513', fabric: 'smooth', spec: .5, gloss: 24, wrinkle: 0, edge: 1 }, L = 'M440 142 C452 138 474 138 488 144 C490 156 486 174 466 175 C446 176 438 160 440 142Z';
  c.both({ color: '#2c2a22', fabric: 'smooth', path: L, R: 10, depth: .22, spec: .35, gloss: 8, wrinkle: 0, edge: .5, lift: 1, fade: (x, y) => Math.max(0, Math.min(.35, (y - 145) / 80)), fadeColor: '#8d8464' });
  c.both({ ...o, stroke: 5, path: L, R: 2.5, depth: 1, lift: 1.4 }); c.part({ ...o, stroke: 5, path: 'M487 148 C494 144 506 144 513 148', R: 2.5, depth: 1, lift: 1.4 });
  c.both({ ...o, path: 'M442 139 L432 138 L431 147 L441 152Z', R: 3, depth: .8, lift: 1 }); return c; };
export const bag = () => { const c = new Cloth([0, 0, 460, 500], 1.6), o = { color: '#8a5a37', fabric: 'leather', spec: .13, gloss: 14, wrinkle: .45, crumple: .1 };
  c.part({ ...o, color: '#6d4529', stroke: 13, path: 'M150 190 C150 20 310 20 310 190', R: 7, depth: .9, wrinkle: 0, lift: 0 });
  c.part({ ...o, path: 'M70 172 C160 160 300 160 390 172 C404 270 416 370 420 456 C300 474 160 474 40 456 C44 370 56 270 70 172Z', R: 60, depth: .4, folds: [[80, 240, 100, 340, 80, 440, 18, 5], [380, 240, 356, 340, 384, 440, 18, 5], [160, 420, 230, 400, 310, 424, 16, 3]], stitch: ['M80 182 C160 171 300 171 380 182', 'M50 446 C160 463 300 463 410 446'], stitchColor: '#d3a77b', seed: 81 });
  c.part({ ...o, stroke: 14, path: 'M138 214 C132 20 328 20 322 214', R: 7, depth: .9, wrinkle: 0, lift: 6 });
  c.part({ ...o, path: 'M124 200 L156 200 L154 262 L140 272 L126 262Z', R: 6, depth: .5, wrinkle: 0, lift: 5 }); c.part({ ...o, path: 'M304 200 L336 200 L334 262 L320 272 L306 262Z', R: 6, depth: .5, wrinkle: 0, lift: 5 });
  for (const x of [140, 320]) { btn(c, x, 214, 5, '#c9a45f', { spec: .7 }); btn(c, x, 252, 5, '#c9a45f', { spec: .7 }); }
  c.part({ ...o, path: 'M206 164 L254 164 L250 258 C240 268 220 268 210 258Z', R: 8, depth: .5, wrinkle: .1, stitch: ['M212 170 L216 254 C224 260 236 260 244 254 L248 170'], stitchColor: '#d3a77b', lift: 6 }); btn(c, 230, 236, 8, '#c9a45f', { spec: .8 }); return c; };
export const watch = () => { const c = new Cloth([0, 0, 220, 440], 1.9), o = { color: '#2d211b', fabric: 'leather', spec: .12, gloss: 14, wrinkle: .15 }, circ = r => `M${110 - r} 220 a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0Z`, st = { color: '#c3c4c7', fabric: 'smooth', spec: .8, gloss: 26, wrinkle: 0 };
  c.part({ ...o, path: 'M78 150 L84 20 C100 12 120 12 136 20 L142 150Z', R: 14, depth: .6, stitch: ['M85 146 L91 26', 'M135 146 L129 26'], stitchColor: '#a98c6d' }); c.part({ ...o, path: 'M78 290 L86 412 C96 432 124 432 134 412 L142 290Z', R: 14, depth: .6, stitch: ['M85 294 L93 408', 'M135 294 L127 408'], stitchColor: '#a98c6d' });
  c.part({ ...st, path: 'M70 146 L88 142 L90 170 L74 172Z M132 142 L150 146 L146 172 L130 170Z M70 294 L88 298 L90 270 L74 268Z M132 298 L150 294 L146 268 L130 270Z M184 212 L196 212 L196 228 L184 228Z', R: 6, depth: .8 });
  c.part({ ...st, path: circ(78), R: 13, depth: .9, lift: 5 }); c.part({ color: '#eeeae0', fabric: 'smooth', path: circ(64), R: 3, depth: .2, spec: .05, wrinkle: 0, lift: 0 });
  let t = ''; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, s = Math.sin(a), k = Math.cos(a); t += `M${110 + s * 57} ${220 - k * 57} L${110 + s * (i % 3 ? 50 : 45)} ${220 - k * (i % 3 ? 50 : 45)} `; } c.part({ color: '#2a2826', fabric: 'smooth', stroke: 2.6, path: t, R: 1.4, wrinkle: 0, edge: 1, lift: 0 }); c.part({ color: '#2a2826', fabric: 'smooth', stroke: 3.6, path: 'M110 220 L84 194 M110 220 L142 184', R: 2, depth: 1, wrinkle: 0, edge: 1, lift: 2 }); btn(c, 110, 220, 4, '#2a2826'); return c; };
export const names = ['form', 'coat', 'coat_front', 'hoodie', 'cargo', 'jeans', 'leather', 'leather_front', 'blazer', 'blazer_front', 'shirt', 'knit', 'trousers', 'tee', 'teeblack', 'boots', 'bag', 'sneakers', 'loafers', 'scarf', 'watch', 'beanie', 'sunglasses', 'sneakers_front', 'loafers_front', 'boots_front'];
