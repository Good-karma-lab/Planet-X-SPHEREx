import { describe, expect, it } from 'vitest';
import { SOFTWARE_GL } from '../../src/lib/gpu';

// A computer without a graphics card runs WebGL on the processor; the globe's GPU painter froze Chrome there (3 Dec 2026), so those renderers
// are left to the CPU loop.
describe('software WebGL is told apart', () => {
  it('names the processor renderers', () => {
    for (const n of [
      'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
      'Google SwiftShader',
      'llvmpipe (LLVM 15.0.7, 256 bits)',
      'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)',
    ])
      expect(SOFTWARE_GL.test(n)).toBe(true);
  });
  it('leaves graphics cards alone', () => {
    for (const n of [
      'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)',
      'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'Adreno (TM) 650',
      'Apple GPU',
    ])
      expect(SOFTWARE_GL.test(n)).toBe(false);
  });
});
