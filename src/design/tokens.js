// Design tokens: the one place colors, type and sizes are named.
// Every scene, character and prop takes its colors from here, which is what
// keeps twelve authors drawing one world. The DESIGN agent owns this file.

export const tokens = {
  color: {
    // paper and ink
    paper: '#f6ead3',
    paperDeep: '#ead7b4',
    page: '#fffaf0',
    cream: '#fffaf0',
    ink: '#3b2f2a',
    inkSoft: '#7a675c',
    shadow: 'rgba(59, 47, 42, 0.22)',

    // warm accents
    berry: '#c8553d',
    coral: '#e86f5c',
    coralLight: '#f49c88',
    coralDeep: '#c9503f',
    gold: '#f2b84b',
    goldLight: '#ffd978',
    goldDeep: '#d99a2b',
    pink: '#f29ca6',
    pinkLight: '#f9c9cd',

    // cool accents
    teal: '#3f9aa0',
    tealLight: '#74c2c0',
    tealDeep: '#2f7b85',
    sky: '#8fc1d4',
    plum: '#5b4b6b',
    plumDeep: '#463a55',

    // buildings and wood
    wall: '#fbeedb',
    wallShade: '#ecd6b6',
    wood: '#9a6a43',
    woodDeep: '#7c5233',

    // land
    leaf: '#7fa66a',
    hillFar: '#bcdcae',
    hillMid: '#9bcb92',
    hillNear: '#80b981',
    grass: '#6dab70',
    grassLight: '#8cc285',
    grassDeep: '#57955f',
    canopy: '#5fa772',
    canopyLight: '#86c281',
    canopyDeep: '#488c62',
    path: '#f6e5c0',
    pathEdge: '#dcc08c',
  },

  // Lighting ramps. A scene blends between these; it never invents its own.
  sky: {
    day: { top: '#8ecbe4', bottom: '#fdf0d5' },
    sunset: { top: '#7377bd', bottom: '#ffc391' },
    night: { top: '#1b2050', bottom: '#4a4d92' },
  },
  tint: { day: '#ffffff', sunset: '#ffb891', night: '#6f72bd' },
  glow: { lamp: '255, 214, 120', window: '255, 224, 138' },

  font: {
    display: "ui-rounded, 'SF Pro Rounded', system-ui, sans-serif",
  },
  type: { title: 64, subtitle: 26, small: 18 },
  radius: { card: 36, button: 28 },

  // The design frame every scene is drawn on. Wider iPads show more
  // background around the safe area, never less gameplay.
  frame: { width: 1200, height: 800, safeWidth: 1024, safeHeight: 768 },
};
