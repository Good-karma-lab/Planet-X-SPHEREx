// Whether WebGL runs on a graphics card or on the processor. A computer without a graphics card (a Windows office computer, 3 Dec 2026) gets WebGL
// all the same, run by Chrome on the processor (SwiftShader) in its GPU process; a full-screen shader there froze the whole browser, so the pages
// draw less, or on the CPU, when it is so.

export const SOFTWARE_GL = /swiftshader|llvmpipe|softpipe|basic render|software/i;

/** Whether this context is run on the processor, not on a graphics card (SwiftShader, llvmpipe, the Microsoft Basic Render Driver). */
export function softwareRenderer(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  // a check of the pages sets it by hand (`__softGl` before the page draws): this Mac has a graphics card
  const forced = (globalThis as { __softGl?: boolean }).__softGl;
  if (forced !== undefined) return forced;
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    return SOFTWARE_GL.test(name);
  } catch {
    return false;
  }
}
