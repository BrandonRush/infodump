import { describe, expect, it } from 'vitest';

import { parseRenderer } from './gpu';

const parts = renderer => {
  const { name, vendor, backend } = parseRenderer(renderer);
  return { name, vendor, backend };
};

describe('parseRenderer', () => {
  it('reads an Apple GPU through Metal', () => {
    expect(
      parts(
        'ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Max, Unspecified Version)'
      )
    ).toEqual({ name: 'Apple M4 Max', vendor: 'Apple', backend: 'Metal' });
  });

  it('reads a Windows GPU through Direct3D, without its device number', () => {
    expect(
      parts(
        'ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 (0x00002206) Direct3D11 vs_5_0 ps_5_0, D3D11)'
      )
    ).toEqual({
      name: 'NVIDIA GeForce RTX 3080',
      vendor: 'NVIDIA',
      backend: 'Direct3D 11',
    });
  });

  it('reads the older form that has no vendor', () => {
    expect(
      parts('ANGLE (NVIDIA GeForce GTX 1060 Direct3D11 vs_5_0 ps_5_0)')
    ).toEqual({
      name: 'NVIDIA GeForce GTX 1060',
      vendor: undefined,
      backend: 'Direct3D 11',
    });
  });

  it('reads a Linux GPU through Mesa and OpenGL, keeping its own brackets', () => {
    expect(
      parts(
        'ANGLE (Intel, Mesa Intel(R) UHD Graphics 620 (KBL GT2), OpenGL 4.6 (Core Profile) Mesa 23.0.4)'
      )
    ).toEqual({
      name: 'Intel(R) UHD Graphics 620 (KBL GT2)',
      vendor: 'Intel',
      backend: 'OpenGL',
    });
  });

  it('reads a software renderer on Vulkan', () => {
    expect(
      parts(
        'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)'
      )
    ).toEqual({
      name: 'SwiftShader Device (Subzero)',
      vendor: 'Google',
      backend: 'Vulkan',
    });
  });

  it('keeps the original text', () => {
    const raw =
      'ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Max, Unspecified Version)';
    expect(parseRenderer(`  ${raw} `).raw).toBe(raw);
  });

  it('leaves alone what is already short and readable', () => {
    expect(parseRenderer('Apple GPU')).toBeNull();
    expect(parseRenderer('Mali-G78')).toBeNull();
    expect(parseRenderer('Adreno (TM) 650')).toBeNull();
  });

  it('gives up on what is not text, or has no name in it', () => {
    expect(parseRenderer(undefined)).toBeNull();
    expect(parseRenderer(42)).toBeNull();
    expect(parseRenderer('ANGLE ()')).toBeNull();
  });
});
