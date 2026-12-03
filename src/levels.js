import * as THREE from 'three';

// Routes are traced from the reference mockups. Points are image pixels and
// are mapped to the ground plane with px(): +x right, +z down the screen.
// Z is stretched so that, seen through the tilted camera, each route keeps
// its on-screen proportions.
export function makePx(level) {
  const [ox, oy] = level.origin;
  return (x, y) => new THREE.Vector3((x - ox) / level.scale, 0, ((y - oy) / level.scale) * level.zStretch);
}

export const LEVELS = [
  {
    name: 'ROUTE 1',
    theme: 'park',
    origin: [490, 790],
    scale: 40,
    zStretch: 1.3,
    // Clockwise on screen: up the left side, right along the top.
    centerline: [
      [172, 980], [172, 760], [172, 610], [183, 538], [222, 498], [290, 487], [380, 487],
      [440, 492], [482, 515], [510, 555], [540, 593], [590, 610], [680, 612], [745, 625],
      [790, 665], [808, 730], [808, 850], [808, 990], [795, 1060], [750, 1100], [660, 1106],
      [520, 1106], [360, 1106], [250, 1100], [196, 1076], [175, 1035],
    ],
    arrows: [[320, 487], [610, 611], [808, 960], [172, 840], [250, 1100]],
    // Road points beside each stop, in unlock order.
    stopSlots: [[172, 720], [808, 760], [440, 1106], [330, 487], [640, 611]],
    startStops: 2,
    stopPrice: { base: 60, growth: 3.4 },
    bridge: null,
  },
  {
    name: 'ROUTE 2',
    theme: 'town',
    origin: [470, 610],
    scale: 40,
    zStretch: 1.3,
    // A figure-eight: up the left side, across the middle over the bridge,
    // round the top loop, down under the bridge, then the S-bend and home.
    centerline: [
      [118, 870], [115, 760], [118, 640], [140, 548], [190, 494], [260, 476], [330, 471],
      [400, 470], [470, 470], [550, 468], [640, 455], [712, 410], [742, 340], [718, 280],
      [650, 248], [560, 240], [460, 245], [392, 280], [362, 340], [370, 405], [390, 470],
      [394, 545], [420, 625], [490, 680], [590, 695], [680, 690], [752, 702], [806, 752],
      [820, 830], [802, 908], [742, 955], [620, 968], [450, 970], [300, 966], [195, 945],
      [135, 912],
    ],
    arrows: [[118, 700], [560, 240], [394, 560], [810, 800], [520, 970], [640, 690]],
    stopSlots: [
      [116, 640], [812, 800], [450, 970], [540, 242], [590, 695],
      [116, 840], [742, 330], [300, 966], [396, 590], [640, 968],
    ],
    startStops: 3,
    // Seven more stops to buy; income here is far higher (buses carry over).
    stopPrice: { base: 400, growth: 2 },
    // The middle road (heading right) passes over the left side of the top loop.
    bridge: { at: [390, 470], overDir: [1, 0], height: 1.35, flat: 1.6, ramp: 4.5 },
  },
];
