// Builds a CSS gradient with hard stops that shows a list of yarn ids as a row of colors.
export function stripGradient(threads, colorOf) {
  if (!threads.length) return "none";
  const runs = [];
  for (const id of threads) {
    const last = runs[runs.length - 1];
    if (last && last[0] === id) last[1]++;
    else runs.push([id, 1]);
  }
  let position = 0;
  const stops = runs.map(([id, length]) => {
    const from = ((position / threads.length) * 100).toFixed(3);
    position += length;
    const to = ((position / threads.length) * 100).toFixed(3);
    return `${colorOf(id)} ${from}% ${to}%`;
  });
  return `linear-gradient(to right,${stops.join(",")})`;
}
