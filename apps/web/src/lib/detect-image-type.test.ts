import { describe, expect, it } from 'vitest';
import { detectImageType } from './detect-image-type';

const ascii = (text: string) => new TextEncoder().encode(text);
const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(
    parts.flatMap((part) =>
      typeof part === 'string' ? [...ascii(part)] : part
    )
  );

describe('detectImageType', () => {
  it.each([
    ['image/jpeg', bytes([0xff, 0xd8, 0xff, 0xe0])],
    ['image/png', bytes([0x89], 'PNG', [0x0d, 0x0a, 0x1a, 0x0a])],
    ['image/gif', bytes('GIF89a')],
    ['image/gif', bytes('GIF87a')],
    ['image/webp', bytes('RIFF', [1, 2, 3, 4], 'WEBPVP8 ')],
    ['image/avif', bytes([0, 0, 0, 0x1c], 'ftypavif', [0, 0, 0, 0])],
    ['image/avif', bytes([0, 0, 0, 0x1c], 'ftypavis', [0, 0, 0, 0])],
  ])('%s', (expected, input) => {
    expect(detectImageType(input)).toBe(expected);
  });

  it.each([
    ['SVG', ascii('<svg xmlns="http://www.w3.org/2000/svg"></svg>')],
    ['HTML', ascii('<!doctype html><script>alert(1)</script>')],
    ['HEIC', bytes([0, 0, 0, 0x18], 'ftypheic', [0, 0, 0, 0])],
    ['WAV', bytes('RIFF', [1, 2, 3, 4], 'WAVEfmt ')],
    ['빈 파일', new Uint8Array()],
  ])('%s는 받지 않는다', (_name, input) => {
    expect(detectImageType(input)).toBeNull();
  });
});
