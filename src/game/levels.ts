import type { BubbleColorId, LevelDef } from './types';
import { getColsForRow } from './types';

export const CHAR_TO_COLOR: Record<string, BubbleColorId> = {
  R: 'red',
  B: 'blue',
  G: 'green',
  Y: 'yellow',
  P: 'purple',
  O: 'orange',
};

export function parseGridRows(rows: string[]): Array<{ row: number; col: number; color: BubbleColorId }> {
  const result: Array<{ row: number; col: number; color: BubbleColorId }> = [];
  for (let r = 0; r < rows.length; r++) {
    const maxC = getColsForRow(r);
    const line = rows[r];
    for (let c = 0; c < Math.min(maxC, line.length); c++) {
      const ch = line[c].toUpperCase();
      const color = CHAR_TO_COLOR[ch];
      if (color) {
        result.push({ row: r, col: c, color });
      }
    }
  }
  return result;
}

/**
 * 18 handcrafted geometric bubble formations inspired by classic Play Store bubble shooters:
 * V-Chevron, Classic Mosaic, Emerald Diamond, Prism Triangle, Golden Star, Ruby Heart,
 * Concentric Rings, Castle, Crown, Hourglass, Butterfly, Target, Waves, Fortress, etc.
 */
export const LEVELS: LevelDef[] = [
  {
    id: 1,
    name: 'Classic Cascade',
    shots: 28,
    colors: ['red', 'blue', 'green', 'yellow'],
    starScores: [2800, 5200, 7600],
    rows: [
      'RRRBBGGGYYY',
      'RRBBGGYYRR',
      'GGYYRRBBGGY',
      'GYYRRBBGGY',
      '..BBBYYYRR.',
      '..GGGRRR..',
    ],
  },
  {
    id: 2,
    name: 'Rainbow V-Chevron',
    shots: 30,
    colors: ['red', 'blue', 'green', 'yellow', 'purple'],
    starScores: [3400, 6200, 9200],
    rows: [
      'OOYYGGYYBBO'.replace(/O/g, 'P'),
      'PPYYGGYYBB',
      'RPPYYGGYBBP',
      '.RPPYYGBBP',
      '.RRPPYBBPP.',
      '..RRPYBP..',
      '..RRRPP...',
      '....RR....',
    ],
  },
  {
    id: 3,
    name: 'Prism Triangle',
    shots: 30,
    colors: ['red', 'green', 'orange', 'yellow'],
    starScores: [3200, 6000, 8800],
    rows: [
      'OOOOOOOOOOO',
      'GGGGGGGGGG',
      'GGGOOROGGG.',
      '.GOORRROG.',
      '..GRRRRGG..',
      '..GRYYRG..',
      '...GYYGG...',
      '....GG....',
    ].map((s, i) => s.slice(0, getColsForRow(i))),
  },
  {
    id: 4,
    name: 'Emerald Diamond',
    shots: 32,
    colors: ['red', 'blue', 'green', 'yellow'],
    starScores: [3600, 6500, 9600],
    rows: [
      '.....G.....',
      '....GGG...',
      '...GBYBG...',
      '..GBYYYBG.',
      '.GBYRRRYBG.',
      '..GBYYYBG.',
      '...GBYBG...',
      '....GGG...',
      '.....G.....',
    ],
  },
  {
    id: 5,
    name: 'Ruby Heart',
    shots: 30,
    colors: ['red', 'purple', 'yellow', 'blue'],
    starScores: [3400, 6100, 9000],
    rows: [
      '..RR...RR..',
      '.RRRR.RRRR',
      'RRRPPPRRRRR',
      'RRPPYYPPPR',
      '.RRPPPPPRR.',
      '..RRRRRRR.',
      '...RRRRR...',
      '....RRR...',
      '.....R.....',
    ],
  },
  {
    id: 6,
    name: 'Golden Star',
    shots: 32,
    colors: ['yellow', 'orange', 'red', 'purple', 'blue'],
    starScores: [4000, 7200, 10800],
    rows: [
      'PPBBYYBBPPP',
      'PPBYYYYBPP',
      '.BBYYYYYBB.',
      'YYYYOOYYYY',
      '.YYORROYY..',
      '.YYOOROOY.',
      '..YYOOYY...',
      '.PY....YP.',
    ],
  },
  {
    id: 7,
    name: 'Twin Towers',
    shots: 32,
    colors: ['red', 'blue', 'green', 'yellow', 'orange'],
    starScores: [3800, 6800, 10200],
    rows: [
      'BBB.....BBB',
      'BGB.....BGB',
      'BGB..Y..BGB',
      'BRB.YYY.BRB',
      'BRB.YOY.BRB',
      'BGB.YYY.BGB',
      'BGB..Y..BGB',
      'BBB.....BBB',
    ],
  },
  {
    id: 8,
    name: 'Checker Mosaic',
    shots: 34,
    colors: ['red', 'blue', 'green', 'yellow'],
    starScores: [4200, 7600, 11400],
    rows: [
      'RBRBRBRBRBR',
      'GYGYGYGYGY',
      'RBRBRBRBRBR',
      'GYGYGYGYGY',
      'BRBRBRBRBRB',
      'YGYGYGYGYG',
      'RBRBRBRBRBR',
    ],
  },
  {
    id: 9,
    name: 'Concentric Rings',
    shots: 34,
    colors: ['purple', 'blue', 'green', 'yellow', 'red'],
    starScores: [4400, 7800, 11600],
    rows: [
      'PPBBBBBBBPP',
      'PGGGGGGGGP',
      'PGYYYYYYYGP',
      'PGYRRRRRYG',
      'PGYRPPPRYGP',
      'PGYRRRRRYG',
      'PGYYYYYYYGP',
      '.GGGGGGGG.',
    ],
  },
  {
    id: 10,
    name: 'Royal Crown',
    shots: 32,
    colors: ['yellow', 'red', 'purple', 'blue', 'orange'],
    starScores: [4000, 7400, 10800],
    rows: [
      'Y...Y.Y...Y',
      'YY.YY.YY.Y',
      'YYOYYRYYOYY',
      'YYYOOROOYY',
      'YYYYYYYYYYY',
      'PBPBPBPBPB',
      'PPPPPPPPPPP',
      '.BBBBBBBB.',
    ],
  },
  {
    id: 11,
    name: 'Butterfly Wings',
    shots: 34,
    colors: ['orange', 'purple', 'blue', 'yellow', 'green'],
    starScores: [4200, 7600, 11200],
    rows: [
      'OO..YYY..OO',
      'OOB.YGY.BO',
      'OOBB.G.BBOO',
      '.PPB.G.BPP',
      '..PPGGGPP..',
      '.PPB.G.BPP',
      'OOBB.G.BBOO',
      'OO...Y...O',
    ],
  },
  {
    id: 12,
    name: 'Castle Gate',
    shots: 34,
    colors: ['red', 'blue', 'green', 'yellow', 'orange'],
    starScores: [4400, 8000, 11800],
    rows: [
      'R.R.R.R.R.R',
      'RRRRRRRRRR',
      'BBGGYYYGGGB',
      'BG..YYY..G',
      'BG..OOO..GB',
      'BGB.RRR.BG',
      'BBGG...GGGB',
      '.BB.....BB',
    ],
  },
  {
    id: 13,
    name: 'Hourglass',
    shots: 34,
    colors: ['red', 'blue', 'yellow', 'purple', 'green'],
    starScores: [4600, 8200, 12200],
    rows: [
      'BBBBBBBBBBB',
      'GGGGGGGGGG',
      '.YYYYYYYYY.',
      '..RRPPPRR.',
      '...RPPPR...',
      '....RRR...',
      '...RPPPR...',
      '..RRPPPRR.',
      '.YYYYYYYYY.',
    ],
  },
  {
    id: 14,
    name: 'Sunlit Waves',
    shots: 34,
    colors: ['blue', 'green', 'yellow', 'orange', 'red'],
    starScores: [4800, 8400, 12600],
    rows: [
      'RR..OOO..RR',
      'RRO.YYY.OR',
      'OOYYGGYYOOR',
      'YYGGBBGGYY',
      'GGBBBBBBGGR',
      'BBBBBBBBBB',
      '.GGYYYYGG..',
      '..OOOOOO..',
    ],
  },
  {
    id: 15,
    name: 'Target Bullseye',
    shots: 35,
    colors: ['red', 'blue', 'yellow', 'green', 'purple'],
    starScores: [4600, 8400, 12400],
    rows: [
      '..BBBBBBB..',
      '.BGGGGGGGB',
      'BGYYYYYYYGB',
      'BGYRRRRRYG',
      'BGYRPPRRYGB',
      'BGYRRRRRYG',
      'BGYYYYYYYGB',
      '.BGGGGGGGB',
      '..BBBBBBB..',
    ],
  },
  {
    id: 16,
    name: 'Spiral Shield',
    shots: 36,
    colors: ['red', 'blue', 'green', 'yellow', 'purple', 'orange'],
    starScores: [5200, 9200, 13800],
    rows: [
      'PPPBBBBBPPP',
      'PGGGGGGGGP',
      'POYYYYYYYOP',
      'PORRRRRRRO',
      'PORBBBBBROP',
      'PORBYYBROP',
      '.PORBBROP..',
      '..POOOOP..',
      '...PPPP....',
    ],
  },
  {
    id: 17,
    name: 'Sky Fortress',
    shots: 36,
    colors: ['red', 'blue', 'green', 'yellow', 'purple', 'orange'],
    starScores: [5400, 9600, 14400],
    rows: [
      'RROOYYGGGBB',
      'PPRROOYYGG',
      'BBPPRROOYYG',
      '.BBPPRROOY',
      '..GBBPPRR..',
      '..GGYYBBR.',
      '.OOYYGGBBP.',
      'RR.OOYY.PP',
      'RR..GG..PP.',
    ],
  },
  {
    id: 18,
    name: 'Grand Finale',
    shots: 40,
    colors: ['red', 'blue', 'green', 'yellow', 'purple', 'orange'],
    starScores: [6200, 11000, 16500],
    rows: [
      'RRRRRRRBBBB',
      'YYGGPPPOOR',
      'OOYYYGGGPPP',
      'BBROOYYYGG',
      'PPBBROOYYYG',
      'GGPPBBROOY',
      '.YGGPPBBRO.',
      '..YGGPPBB.',
      '...YYGGP...',
      '....RRR...',
    ],
  },
];

export function generateEndlessRow(rowIndex: number, wave: number): BubbleColorId[] {
  const poolSize = wave < 2 ? 4 : wave < 5 ? 5 : 6;
  const pool: BubbleColorId[] = ['red', 'blue', 'green', 'yellow', 'purple', 'orange'].slice(0, poolSize) as BubbleColorId[];
  const cols = getColsForRow(rowIndex);
  const result: BubbleColorId[] = [];
  let prev = pool[Math.floor(Math.random() * pool.length)];

  for (let c = 0; c < cols; c++) {
    // Cluster slightly so classic shots feel rewarding instead of noisy static
    if (c > 0 && Math.random() < 0.42) {
      result.push(prev);
    } else {
      const next = pool[Math.floor(Math.random() * pool.length)];
      result.push(next);
      prev = next;
    }
  }
  return result;
}
