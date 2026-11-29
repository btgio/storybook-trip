// Design tokens. Milestone 0 stub: just enough for the title card.
// The DESIGN agent owns this file and will grow it into the full system
// (day, sunset and night ramps, shadow levels, radii, type scale, springs).
// Every color, shadow and font size in the game comes from here.

export const tokens = {
  color: {
    paper: '#f6ead3',
    paperDeep: '#ead7b4',
    page: '#fffaf0',
    ink: '#3b2f2a',
    inkSoft: '#7a675c',
    berry: '#c8553d',
    gold: '#e9b44c',
    sky: '#8fc1d4',
    leaf: '#7fa66a',
    shadow: 'rgba(59, 47, 42, 0.22)',
  },
  font: {
    display: "ui-rounded, 'SF Pro Rounded', system-ui, sans-serif",
  },
  type: { title: 64, subtitle: 26, small: 18 },
  radius: { card: 36, button: 28 },
  // The design frame every scene is drawn on. Wider iPads show more
  // background around the safe area, never less gameplay.
  frame: { width: 1200, height: 800, safeWidth: 1024, safeHeight: 768 },
};
