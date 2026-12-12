// Tiny original 3x5 pixel font for in-world text (numbers, CRITICAL, etc.).
import { FrameBuffer } from './fb';

const G: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
  Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111',
  '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110',
  '4': '101101111001001', '5': '111100110001110', '6': '011100111101111', '7': '111001010010010',
  '8': '111101111101111', '9': '111101111001110',
  '+': '000010111010000', '-': '000000111000000', ',': '000000000010100', '.': '000000000000010',
  '!': '010010010000010', ':': '000010000010000', '%': '101001010100101', ' ': '000000000000000',
  'x': '000101010101000', '?': '110001010000010',
};

export function textWidth(s: string, scale = 1) {
  return s.length * 4 * scale - scale;
}

export function drawText(fb: FrameBuffer, s: string, x: number, y: number, c: number, scale = 1, shadow = 0) {
  x = Math.round(x); y = Math.round(y);
  if (shadow) drawText(fb, s, x + scale, y + scale, shadow, scale, 0);
  for (let i = 0; i < s.length; i++) {
    const g = G[s[i]] ?? G[s[i].toUpperCase()] ?? G['?'];
    for (let k = 0; k < 15; k++) {
      if (g.charCodeAt(k) !== 49) continue;
      const gx = x + (k % 3) * scale, gy = y + ((k / 3) | 0) * scale;
      for (let sy = 0; sy < scale; sy++)
        for (let sx = 0; sx < scale; sx++) fb.pset(gx + sx, gy + sy, c);
    }
    x += 4 * scale;
  }
}

export function drawTextCentered(fb: FrameBuffer, s: string, cx: number, cy: number, c: number, scale = 1, shadow = 0) {
  drawText(fb, s, cx - textWidth(s, scale) / 2, cy - (5 * scale) / 2, c, scale, shadow);
}

export function fmtInt(n: number) {
  return Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function fmtShort(n: number) {
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'k';
  return Math.floor(n).toString();
}
