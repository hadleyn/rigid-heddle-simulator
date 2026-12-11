// Example designs. Yarns are listed by color; stripes refer to them by position.
// A section is [repeat, [[yarnIndex, threads], ...]].

export const PRESETS = [
  {
    name: "Gingham",
    yarns: ["#efe9dc", "#2c5b8f"],
    warp: { times: 5, sections: [[1, [[0, 8], [1, 8]]]] },
    weft: { sections: [[1, [[0, 8], [1, 8]]]] },
    epi: 10, ppi: 10, length: 8,
  },
  {
    name: "Log cabin",
    yarns: ["#ece6d6", "#1f2f55"],
    warp: { times: 5, sections: [[4, [[0, 1], [1, 1]]], [4, [[1, 1], [0, 1]]]] },
    weft: { sections: [[4, [[0, 1], [1, 1]]], [4, [[1, 1], [0, 1]]]] },
    epi: 10, ppi: 10, length: 8,
  },
  {
    name: "Two-by-two check",
    yarns: ["#e9e4d6", "#2e3033"],
    warp: { times: 20, sections: [[1, [[0, 2], [1, 2]]]] },
    weft: { sections: [[1, [[0, 2], [1, 2]]]] },
    epi: 10, ppi: 10, length: 6,
  },
  {
    name: "Rainbow, warp-faced",
    yarns: ["#c8372d", "#e2822b", "#e8c13a", "#4f8f4e", "#2f6fa8", "#7a4a9a", "#efe6d3"],
    warp: { times: 2, sections: [[1, [[0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6]]]] },
    weft: { sections: [[1, [[6, 1]]]] },
    epi: 10, ppi: 7, length: 6,
  },
  {
    name: "Autumn plaid",
    yarns: ["#2f4a35", "#7a2a35", "#d3a53a", "#e6dcc4"],
    warp: { times: 3, sections: [[1, [[0, 12], [1, 6], [0, 2], [2, 2], [0, 2], [1, 6], [3, 2]]]] },
    weft: { sections: [[1, [[0, 12], [1, 6], [0, 2], [2, 2], [0, 2], [1, 6], [3, 2]]]] },
    epi: 10, ppi: 10, length: 9.6,
  },
  {
    name: "Blue ombre",
    yarns: ["#14305a", "#2a5a8f", "#4d84b5", "#7fadd0", "#b3d2e6", "#e2eef5"],
    warp: { times: 1, mirror: true, sections: [[1, [[0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8]]]] },
    weft: { sections: [[1, [[2, 1]]]] },
    epi: 10, ppi: 10, length: 8,
  },
];
