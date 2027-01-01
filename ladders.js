'use strict';
// Band sizes, from large to small. bright: bands the maker loads more of or gives a colour; they help to recognise the pattern.
// Sources: product pages and manuals of the makers, see README.md.
globalThis.Ladders = {
  gr1k: { kind: 'dna', name: 'GeneRuler 1 kb', sizes: [10000, 8000, 6000, 5000, 4000, 3500, 3000, 2500, 2000, 1500, 1000, 750, 500, 250], bright: [6000, 3000, 1000] },
  gr1kp: { kind: 'dna', name: 'GeneRuler 1 kb Plus', sizes: [20000, 10000, 7000, 5000, 4000, 3000, 2000, 1500, 1000, 700, 500, 400, 300, 200, 75], bright: [5000, 1500, 500] },
  gr100: { kind: 'dna', name: 'GeneRuler 100 bp', sizes: [1000, 900, 800, 700, 600, 500, 400, 300, 200, 100], bright: [500] },
  gr100p: { kind: 'dna', name: 'GeneRuler 100 bp Plus', sizes: [3000, 2000, 1500, 1200, 1000, 900, 800, 700, 600, 500, 400, 300, 200, 100], bright: [1000, 500] },
  gr50: { kind: 'dna', name: 'GeneRuler 50 bp', sizes: [1000, 900, 800, 700, 600, 500, 400, 300, 250, 200, 150, 100, 50], bright: [500, 250] },
  neb1k: { kind: 'dna', name: 'NEB 1 kb', sizes: [10000, 8000, 6000, 5000, 4000, 3000, 2000, 1500, 1000, 500], bright: [3000] },
  neb1kp: { kind: 'dna', name: 'NEB 1 kb Plus', sizes: [10000, 8000, 6000, 5000, 4000, 3000, 2000, 1500, 1200, 1000, 900, 800, 700, 600, 500, 400, 300, 200, 100], bright: [3000, 1000, 500] },
  neb100: { kind: 'dna', name: 'NEB 100 bp', sizes: [1517, 1200, 1000, 900, 800, 700, 600, 500, 400, 300, 200, 100], bright: [1000, 500] },
  prplus: { kind: 'protein', name: 'PageRuler Plus Prestained', sizes: [250, 130, 100, 70, 55, 35, 25, 15, 10], bright: [70, 25] },
  pr: { kind: 'protein', name: 'PageRuler Prestained', sizes: [180, 130, 100, 70, 55, 40, 35, 25, 15, 10], bright: [70] },
  pp: { kind: 'protein', name: 'Precision Plus Protein', sizes: [250, 150, 100, 75, 50, 37, 25, 20, 15, 10], bright: [] },
  nebc: { kind: 'protein', name: 'NEB Color Prestained (P7719)', sizes: [250, 180, 130, 95, 72, 55, 43, 34, 26, 17, 10], bright: [72, 26] },
  nebu: { kind: 'protein', name: 'NEB Unstained (P7717)', sizes: [200, 150, 100, 85, 70, 60, 50, 40, 30, 25, 20, 15, 10], bright: [] },
};
// This band is clearly stronger than the next larger one. A reading in which it is not lies one band off.
for (const k of ['neb100', 'gr100', 'gr100p']) Ladders[k].bright.over = 500;
Ladders.neb1k.bright.main = Ladders.neb1k.bright.foot = 3000;
Ladders.neb100.bright.foot = 500;
