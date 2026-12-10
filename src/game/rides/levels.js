// Levels and medals for a ride. Every ride with levels works the same way:
// three levels, each a little harder; every go earns a medal (bronze at the
// very least, so a ride can never be failed); any medal opens the next level;
// gold on all three pays a bonus once. Progress is saved under `key`.

const MEDALS = ['', 'Bronze', 'Silver', 'Gold'];
const MEDAL_COINS = [0, 5, 10, 20];

// `levels` is a list of { name, icon, ...whatever the ride needs }.
export function levelKeeper(key, levels, { goldAt = 0.7, silverAt = 0.35, goldenNote = 'Gold on every level!', unit = 'stars' } = {}) {
  const saved = (() => {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (data && Array.isArray(data.best)) return { open: Math.min(levels.length, Math.max(1, data.open || 1)), best: levels.map((_, i) => data.best[i] || 0), bonus: Boolean(data.bonus) };
    } catch {
      // start fresh
    }
    return { open: 1, best: levels.map(() => 0), bonus: false };
  })();
  let index = 0;
  return {
    level: () => levels[index],
    // For the level picker.
    levels: () => levels.map((level, i) => ({ name: level.name, icon: level.icon, medal: saved.best[i], locked: i >= saved.open })),
    pick(i) {
      index = Math.max(0, Math.min(saved.open - 1, i));
    },
    // Called once as the ride ends, with what she scored and what was there to score.
    reward(points, possible) {
      const share = possible > 0 ? points / possible : 0;
      const medal = share >= goldAt ? 3 : share >= silverAt ? 2 : 1;
      const better = medal > saved.best[index];
      if (better) saved.best[index] = medal;
      let opened = null;
      if (index + 1 >= saved.open && saved.open < levels.length) {
        saved.open += 1;
        opened = levels[saved.open - 1].name;
      }
      const golden = !saved.bonus && saved.best.every((m) => m === 3);
      if (golden) saved.bonus = true;
      localStorage.setItem(key, JSON.stringify(saved));
      return { medal, medalName: MEDALS[medal], coins: MEDAL_COINS[medal] + (golden ? 50 : 0), better, opened, golden, goldenNote, level: levels[index].name, points, possible: Math.max(points, Math.round(possible)), canGoHigher: medal < 3, higherNote: medal === 1 ? `More ${unit} wins silver.` : `Nearly all the ${unit} wins gold.` };
    },
  };
}
