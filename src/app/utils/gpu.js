/** Splits on the commas that aren't inside brackets. */
function splitTopLevel(text) {
  const parts = [];
  let depth = 0;
  let start = 0;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '(') depth += 1;
    else if (char === ')') depth = Math.max(0, depth - 1);
    else if (char === ',' && depth === 0) {
      parts.push(text.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(text.slice(start));

  return parts.map(part => part.trim()).filter(Boolean);
}

// What ANGLE's last part ("D3D11", "OpenGL 4.6 (Core Profile) Mesa 23.0")
// says about how it is talking to the GPU.
function backendOf(text) {
  const d3d = /^D3D(\d+)/i.exec(text) ?? /\bDirect3D(\d+)/i.exec(text);
  if (d3d) return `Direct3D ${d3d[1]}`;
  if (/^OpenGL ES/i.test(text)) return 'OpenGL ES';
  if (/^OpenGL/i.test(text)) return 'OpenGL';
  if (/^Vulkan/i.test(text)) return 'Vulkan';
  if (/^Metal/i.test(text)) return 'Metal';
  return undefined;
}

/**
 * Chromium reports the GPU through ANGLE, so what comes back is a line like
 * "ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Max, Unspecified Version)".
 * This pulls out the GPU's own name, the vendor and how it is being driven.
 * Anything that isn't in that form (Safari's "Apple GPU", a phone's "Mali-G78")
 * is short enough to read as it is, so it gets null.
 */
export function parseRenderer(renderer) {
  if (typeof renderer !== 'string') return null;

  const raw = renderer.trim();
  const inside = /^ANGLE \((.*)\)$/s.exec(raw)?.[1];
  if (!inside) return null;

  const parts = splitTopLevel(inside);
  // "ANGLE (adapter)", "ANGLE (vendor, adapter)" or "ANGLE (vendor, adapter, api)".
  const [vendor, adapter, api] =
    parts.length === 1 ? [undefined, parts[0], undefined] : parts;
  if (!adapter) return null;

  let backend = backendOf(api ?? '');
  let name = adapter;

  const vulkan = /^Vulkan [\d.]+ \((.*)\)$/s.exec(name);
  if (vulkan) {
    backend = 'Vulkan';
    name = vulkan[1];
  }

  const metal = /^ANGLE (\w+) Renderer: /.exec(name);
  if (metal) {
    backend = metal[1];
    name = name.slice(metal[0].length);
  }

  const direct3d = / Direct3D(\d+)(?: vs_\S+)?(?: ps_\S+)?$/.exec(name);
  if (direct3d) {
    backend = `Direct3D ${direct3d[1]}`;
    name = name.slice(0, direct3d.index);
  }

  // The PCI device number, and Mesa's name for itself, say nothing to a person.
  name = name
    .replace(/\s*\(0x[0-9a-f]+\)/gi, '')
    .replace(/^Mesa /, '')
    .trim();

  return name
    ? {
        name,
        vendor: vendor && vendor !== name ? vendor : undefined,
        backend,
        raw,
      }
    : null;
}
