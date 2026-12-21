import { formatSupport, NO_SUPPORT } from '../utils/format';
import { parseRenderer } from '../utils/gpu';
import { once } from './client';

/**
 * Opens a throwaway WebGL context, reads what the GPU reports, and releases
 * it. Null where that kind of context isn't available. Browsers may mask the
 * vendor and renderer for privacy.
 */
function readWebGL(kind) {
  try {
    const gl = document.createElement('canvas').getContext(kind);
    if (!gl) return null;

    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic');
    const info = {
      version: gl.getParameter(gl.VERSION),
      shading: gl.getParameter(gl.SHADING_LANGUAGE_VERSION),
      vendor: gl.getParameter(debug ? debug.UNMASKED_VENDOR_WEBGL : gl.VENDOR),
      renderer: gl.getParameter(
        debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER
      ),
      maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE),
      maxViewport: Array.from(gl.getParameter(gl.MAX_VIEWPORT_DIMS)).join(
        ' x '
      ),
      maxRenderbufferSize: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
      maxVertexAttributes: gl.getParameter(gl.MAX_VERTEX_ATTRIBS),
      maxTextureUnits: gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS),
      maxAnisotropy: anisotropy
        ? gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)
        : undefined,
      antialias: gl.getContextAttributes()?.antialias,
      extensions: gl.getSupportedExtensions() ?? [],
    };
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return info;
  } catch {
    return null;
  }
}

const webgl = once(() => readWebGL('webgl'));
const webgl2 = once(() => readWebGL('webgl2'));

const gl = key => () => webgl()?.[key] ?? NO_SUPPORT;

/** The adapter WebGPU would use (no permission needed), or null. */
const getAdapter = once(async () => {
  try {
    return (await window.navigator.gpu?.requestAdapter?.()) ?? null;
  } catch {
    return null;
  }
});

async function getAdapterName() {
  const adapter = await getAdapter();
  if (!adapter) return NO_SUPPORT;

  const info = adapter.info ?? (await adapter.requestAdapterInfo?.());
  const name = [info?.vendor, info?.architecture, info?.description]
    .filter(Boolean)
    .join(' / ');
  return name || 'Available';
}

/** The graphics card's name as the browser reports it, or undefined where there is none. */
export const getRendererName = () => webgl()?.renderer;

// The renderer string is hard to read as the browser gives it; when it is in
// a form we can take apart, show the parts (see utils/gpu.js).
function getGpu() {
  const renderer = gl('renderer')();
  return parseRenderer(renderer) ?? renderer;
}

const data = [
  { name: 'GPU', value: getGpu, display: 'gpu', weight: 2.5 },
  { name: 'GPU Vendor', value: gl('vendor') },
  { name: 'WebGL', value: gl('version') },
  {
    name: 'WebGL 2',
    value: () => webgl2()?.version ?? NO_SUPPORT,
    weight: 1.5,
  },
  { name: 'Shading Language', value: gl('shading'), weight: 2.2 },
  { name: 'Max Texture Size', value: gl('maxTextureSize') },
  { name: 'Max Viewport', value: gl('maxViewport') },
  { name: 'Max Renderbuffer', value: gl('maxRenderbufferSize') },
  { name: 'Max Vertex Attributes', value: gl('maxVertexAttributes') },
  { name: 'Max Texture Units', value: gl('maxTextureUnits') },
  { name: 'Max Anisotropy', value: gl('maxAnisotropy') },
  { name: 'Antialiasing', value: gl('antialias') },
  {
    name: 'Extension Count',
    value: () => webgl()?.extensions.length ?? NO_SUPPORT,
  },
  // Around forty names: kept behind a button so they don't swamp the panel.
  {
    name: 'Extensions',
    value: () => webgl()?.extensions ?? NO_SUPPORT,
    variant: 'fetch',
    text: 'Show',
    display: 'tags',
  },
  { name: 'WebGPU', value: () => formatSupport('gpu' in window.navigator) },
  { name: 'WebGPU Adapter', value: getAdapterName, variant: 'auto' },
  {
    name: 'WebGPU Features',
    value: async () => (await getAdapter())?.features?.size ?? NO_SUPPORT,
    variant: 'auto',
  },
];

const graphicsPanel = {
  title: 'Graphics',
  summary: 'What your GPU and its drivers report to the browser.',
  icon: <i className="icon mr-2 ion-md-images" />,
  data,
};

export default graphicsPanel;
