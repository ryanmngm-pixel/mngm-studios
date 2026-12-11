/*
  The Blender model, drawn live. Geometry and occlusion come from
  blender/scene.py (`export`); the camera path below is the same one the
  Blender scene uses, so either can be changed and compared.
*/
import {
  AgXToneMapping,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  DirectionalLight,
  Group,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  ShaderChunk,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  AdditiveBlending,
  HalfFloatType,
  LinearFilter,
  ShaderMaterial,
  Vector2,
} from "three";

const PITCH = 0.178;
const SPREAD = 1.22;
const PIN = [1.74, -0.99];
const W = 4;
const D = 2.5;
const HALO = [1.0, 0.09, 0.2]; // the eye's crimson (--halo)

// explode, azimuth, elevation, distance, focus height (in layers), screen light, key light
const KEYS = [
  [0.0, -36, 22, 10.3, 2.6, 0, 1.15],
  [0.94, -31, 27, 10.4, 0.25, 0, 0.75],
  [1.0, -15, 26, 10.4, 1.1, 0, 0.75],
  [1.0, 10, 26, 10.4, 2.1, 0, 0.75],
  [1.0, 29, 27, 11.2, 3.55, 0, 0.75],
  [0.62, 18, 33, 11.2, 4.3, 0.15, 0.8],
  [0.0, -5, 57, 10.6, 3.0, 1.0, 0.05],
];

function pose(u) {
  const x = Math.min(Math.max(u, 0), 1) * (KEYS.length - 1);
  const i = Math.min(Math.floor(x), KEYS.length - 2);
  const f = x - i;
  const t = 0.35 * f + 0.65 * (f * f * f * (f * (6 * f - 15) + 10));
  return KEYS[i].map((a, k) => a + (KEYS[i + 1][k] - a) * t);
}

/*
  Two things a plain environment map can't do, added to every surface:
  softboxes that are near rather than infinitely far away, so reflections roll
  across a plate, and plates that block the light for the ones beneath them.
*/
const swap = (source, from, to) => {
  if (!source.includes(from)) throw new Error("three.js shader changed: " + from);
  return source.replace(from, to);
};

const ENVIRONMENT = swap(
  swap(
    swap(
      ShaderChunk.envmap_physical_pars_fragment,
      "vec3 getIBLIrradiance(",
      `
      uniform vec3 uCenter;
      uniform float uAbove;
      varying vec3 vBuild;

      vec3 nearField( vec3 ray ) {
        vec3 p = vBuild - uCenter;
        vec3 far = ( sign( ray ) * vec3( 7.5 ) - p ) / ray;
        return normalize( p + ray * min( far.x, min( far.y, far.z ) ) );
      }

      // How much of this ray the plate above lets through
      float openAbove( vec3 ray, float soft ) {
        if ( ray.z < 0.02 || uAbove > 900.0 ) return 1.0;
        float rise = max( uAbove - vBuild.z, 0.0 );
        vec2 hit = vBuild.xy + ray.xy * rise / ray.z;
        vec2 edge = abs( hit ) - vec2( ${W / 2}.0, ${D / 2} );
        float outside = max( edge.x, edge.y );
        float blur = 0.05 + soft * rise;
        return mix( 0.10, 1.0, smoothstep( - blur, blur, outside ) );
      }

      vec3 getIBLIrradiance(`
    ),
    "return PI * envMapColor.rgb * envMapIntensity;",
    "return PI * envMapColor.rgb * envMapIntensity * openAbove( normalize( worldNormal + vec3( 0.0, -0.75, 0.0 ) ), 0.9 );"
  ),
  "vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );",
  `vec4 envMapColor = textureLod( envMap, envMapRotation * nearField( reflectVec ), roughnessToMip( roughness ) );
      envMapColor.rgb *= openAbove( reflectVec, roughness * 0.7 );`
);

function lit(material, center, above) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCenter = center;
    shader.uniforms.uAbove = above;
    shader.vertexShader = swap(shader.vertexShader, "void main() {", "varying vec3 vBuild;\nvoid main() {");
    shader.vertexShader = swap(
      shader.vertexShader,
      "#include <project_vertex>",
      "#include <project_vertex>\nvBuild = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;"
    );
    shader.fragmentShader = swap(shader.fragmentShader, "#include <envmap_physical_pars_fragment>", ENVIRONMENT);
    // Same contrast as the Blender render's film look
    shader.fragmentShader = swap(
      shader.fragmentShader,
      "#include <tonemapping_fragment>",
      "#include <tonemapping_fragment>\ngl_FragColor.rgb = pow( gl_FragColor.rgb, vec3( 1.22 ) );"
    );
  };
  material.customProgramCacheKey = () => "build";
  return material;
}

async function loadMesh(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok || !response.body) throw new Error("Model unavailable");
  const raw = await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const headLength = new DataView(raw).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, headLength)));
  let at = 4 + headLength;
  const position = new Int16Array(raw, at, head.vertices * 4);
  at += position.byteLength;
  const normal = new Int8Array(raw, at, head.vertices * 4);
  at += normal.byteLength;
  return { head, position, normal, index: new Uint32Array(raw, at, head.indices) };
}

/* Fine grain stretched along x: what a brushing wheel leaves behind */
function grain() {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(64, 512);
  let seed = 7;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let y = 0; y < 512; y++) {
    const row = random();
    for (let x = 0; x < 64; x++) {
      const v = 205 + (row * 0.7 + random() * 0.3) * 50;
      image.data.set([v, v, v, 255], (y * 64 + x) * 4);
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(1, 1);
  texture.anisotropy = 4;
  return texture;
}

function glowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,0.9)");
  g.addColorStop(0.35, "rgba(255,255,255,0.22)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

/* The photographic studio: softboxes in a dark room, seen only as reflections */
function studio(renderer) {
  const room = new Scene();
  const walls = new Mesh(new BoxGeometry(40, 40, 40), new MeshBasicMaterial({ color: 0x0f1115, side: BackSide }));
  room.add(walls);
  const panel = (position, size, power, tint = [1, 1, 1]) => {
    const material = new MeshBasicMaterial();
    material.color.setRGB(tint[0] * power, tint[1] * power, tint[2] * power);
    const mesh = new Mesh(new PlaneGeometry(...size), material);
    mesh.up.set(0, 0, 1);
    mesh.position.set(...position);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  panel([-1.5, 4.5, 7], [7, 3], 9, [1, 0.97, 0.94]);
  panel([6.5, 4, 2.2], [0.8, 7], 20, [0.8, 0.86, 1]);
  panel([-7, 2, 2.2], [0.6, 7], 13, [0.86, 0.9, 1]);
  panel([-5.5, -6, 0.6], [0.7, 3.2], 22, [0.9, 0.93, 1]);
  panel([-2.6, -4.6, 3.4], [4, 1.3], 7);
  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.012, 0.1, 60);
  pmrem.dispose();
  room.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
  return target;
}

// Second pass: the finished frame is reprinted in text characters, like the eye (src/asciiEye.js).
// Each 5×9 px cell takes the colour under its centre and picks a glyph by how bright it is.
const RAMP = " .,:;-=+*x#%@";
function asciiPass() {
  const g = document.createElement("canvas");
  g.width = RAMP.length * 20;
  g.height = 36;
  const c = g.getContext("2d");
  c.fillStyle = "#fff";
  c.font = "32px ui-monospace, Menlo, Consolas, monospace";
  c.textAlign = "center";
  c.textBaseline = "middle";
  [...RAMP].forEach((ch, i) => c.fillText(ch, i * 20 + 10, 19));
  const glyphs = new CanvasTexture(g);
  glyphs.minFilter = LinearFilter; // no mipmaps: they'd seam at every cell edge
  glyphs.generateMipmaps = false;

  const target = new WebGLRenderTarget(1, 1, { samples: 4, type: HalfFloatType });
  const material = new ShaderMaterial({
    uniforms: { frame: { value: target.texture }, glyphs: { value: glyphs }, cell: { value: new Vector2() }, size: { value: new Vector2() } },
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `
      uniform sampler2D frame, glyphs;
      uniform vec2 cell, size;
      void main() {
        vec2 c = floor(gl_FragCoord.xy / cell);
        vec4 s = texture2D(frame, (c + 0.5) * cell / size);
        if (s.a < 0.02) discard;
        vec3 col = toneMapping(s.rgb / s.a);
        float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
        float level = floor(clamp(pow(l, 0.5) * 1.35, 0.0, 1.0) * ${RAMP.length - 1}.0 + 0.5);
        vec2 f = fract(gl_FragCoord.xy / cell);
        float ink = texture2D(glyphs, vec2((level + f.x) / ${RAMP.length}.0, f.y)).r * s.a;
        // keep the hue (the crimson pin stays crimson) but never let a printed glyph go darker than ash
        gl_FragColor = vec4(col / max(max(col.r, max(col.g, col.b)), 1e-4) * mix(0.6, 1.0, sqrt(l)), 1.0);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb * ink, ink);
      }`,
    depthTest: false,
    depthWrite: false,
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new Scene().add(quad);
  const px = new Vector2();
  return {
    resize(renderer, ratio) {
      renderer.getDrawingBufferSize(px);
      target.setSize(px.x, px.y);
      material.uniforms.size.value.copy(px);
      material.uniforms.cell.value.set(5 * ratio, 9 * ratio);
    },
    render(renderer, world, camera) {
      renderer.setRenderTarget(target);
      renderer.render(world, camera);
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
    // The model draws into the target, not the screen, so its shaders must be compiled for that
    warm(renderer, world, camera) {
      renderer.setRenderTarget(target);
      const model = renderer.compileAsync(world, camera);
      renderer.setRenderTarget(null);
      return Promise.all([model, renderer.compileAsync(scene, camera)]);
    },
    dispose() {
      [target, glyphs, material, quad.geometry].forEach((x) => x.dispose());
    },
  };
}

export async function createBuild(canvas, { base, signal, onLost }) {
  const [mesh, ao] = await Promise.all([
    loadMesh(base + "/build.mesh", signal),
    new TextureLoader().loadAsync(base + "/ao.webp"),
  ]);
  if (signal.aborted) throw new DOMException("Aborted", "AbortError");

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = AgXToneMapping;
  renderer.toneMappingExposure = 1.25;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const ascii = asciiPass();
  const environment = studio(renderer);
  
  const brushed = grain();
  const standard = (color, metalness, roughness, extra = {}) => {
    const m = new MeshStandardMaterial({ metalness, roughness, aoMap: ao, envMap: environment.texture, ...extra });
    m.color.setRGB(...color);
    return m;
  };
  const screen = (color) => {
    const m = standard([0.01, 0.01, 0.012], 0, 0.4);
    m.emissive.setRGB(...color);
    m.emissiveIntensity = 0;
    return m;
  };
  const materials = {
    Graphite: standard([0.022, 0.023, 0.027], 0.35, 0.48),
    "Brushed aluminium": standard([0.6, 0.61, 0.63], 1, 0.42, { roughnessMap: brushed }),
    "Dark anodised": standard([0.085, 0.088, 0.098], 1, 0.46, { roughnessMap: brushed }),
    "Bone ceramic": standard([0.74, 0.73, 0.69], 0, 0.42),
    "Frosted glass": standard([0.15, 0.13, 0.135], 0, 0.38),
    "Screen glass": standard([0.004, 0.004, 0.005], 0, 0.16, { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 }),
    "Pin of light": new MeshBasicMaterial({ toneMapped: false }),
    "UI bone": screen([0.85, 0.83, 0.78]),
    "UI ash": screen([0.2, 0.2, 0.22]),
  };
  materials["Pin of light"].color.setRGB(1.0, 0.09, 0.2); // the crimson of --halo

  // Geometry shared by every part
  const { head } = mesh;
  const position = new InterleavedBufferAttribute(new InterleavedBuffer(mesh.position, 4), 3, 0, true);
  const normal = new InterleavedBufferAttribute(new InterleavedBuffer(mesh.normal, 4), 3, 0, true);
  const unit = head.scale * 32767;
  const uv = new Float32Array(head.vertices * 2); // occlusion: top-down, one tile per layer
  const grainUv = new Float32Array(head.vertices * 2);
  for (const part of head.parts) {
    const col = part.layer % 3;
    const row = Math.floor(part.layer / 3);
    for (let i = part.start; i < part.start + part.count; i++) {
      const v = mesh.index[i];
      const x = mesh.position[v * 4] * head.scale;
      const y = mesh.position[v * 4 + 1] * head.scale;
      const s = Math.min(Math.max(x / W + 0.5, 0.004), 0.996);
      const t = Math.min(Math.max(0.5 - y / D, 0.004), 0.996);
      uv[v * 2] = (col + s) / 3;
      uv[v * 2 + 1] = 1 - (row + t) / 2;
      grainUv[v * 2] = x * 0.5;
      grainUv[v * 2 + 1] = (y + mesh.position[v * 4 + 2] * head.scale) * 0.9;
    }
  }
  const uvAttribute = new BufferAttribute(uv, 2);
  const grainAttribute = new BufferAttribute(grainUv, 2);
  ao.channel = 0;
  brushed.channel = 1;
  ao.anisotropy = 4;

  const root = new Group();
  scene.add(root);
  const layers = Array.from({ length: 6 }, () => {
    const g = new Group();
    root.add(g);
    return g;
  });
  const center = { value: new Vector3() };
  const above = layers.map(() => ({ value: 1000 }));
  const used = [];
  for (const part of head.parts) {
    const g = new BufferGeometry();
    g.setAttribute("position", position);
    g.setAttribute("normal", normal);
    g.setAttribute("uv", uvAttribute);
    g.setAttribute("uv1", grainAttribute);
    g.setIndex(new BufferAttribute(mesh.index.subarray(part.start, part.start + part.count), 1));
    const shared = materials[part.material];
    const material = shared.isMeshStandardMaterial ? lit(shared.clone(), center, above[part.layer]) : shared;
    used.push([part.material, material]);
    const m = new Mesh(g, material);
    m.scale.setScalar(unit);
    m.frustumCulled = false;
    m.castShadow = !part.material.startsWith("UI") && part.material !== "Pin of light";
    m.receiveShadow = true;
    layers[part.layer].add(m);
  }

  const pin = new Mesh(new CylinderGeometry(0.013, 0.013, 1, 20).rotateX(Math.PI / 2).translate(0, 0, 0.5), materials["Pin of light"]);
  pin.position.set(...PIN, 0);
  root.add(pin);

  const glow = new MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false });
  glow.color.setRGB(HALO[0] * 0.28, HALO[1] * 0.28, HALO[2] * 0.28);
  for (let i = 0; i < 5; i++) {
    const spot = new Mesh(new PlaneGeometry(0.5, 0.5), glow);
    spot.position.set(...PIN, 0.152);
    layers[i].add(spot);
  }

  const sun = new DirectionalLight(0xfff6ee, 1.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -4.2, right: 4.2, top: 5.4, bottom: -5.4, near: 1, far: 22 });
  sun.shadow.normalBias = 0.02;
  sun.shadow.bias = -0.0004;
  sun.shadow.radius = 5;
  scene.add(sun, sun.target);
  const fill = new DirectionalLight(0xe9eeff, 0.5);
  scene.add(fill, fill.target);

  const camera = new PerspectiveCamera(20, 1.6, 2, 40);
  camera.up.set(0, 0, 1);
  const target = new Vector3();

  let frame = { width: 1, height: 1, x: 0, y: 0, scale: 1 };
  let view = { width: 1, height: 1 };
  let ratio = 1;

  // Points the camera for pose u
  const aim = (u) => {
    const [ex, az, el, dist, focus] = pose(u);
    const gap = PITCH + (SPREAD - PITCH) * ex;
    const tz = focus * gap + 0.08;
    const a = (az * Math.PI) / 180;
    const e = (el * Math.PI) / 180;
    const d = dist * frame.scale;
    target.set(0, 0, tz);
    camera.position.set(Math.sin(a) * Math.cos(e) * d, -Math.cos(a) * Math.cos(e) * d, tz + Math.sin(e) * d);
    camera.lookAt(target);
    return { ex, gap, tz };
  };

  const lost = (event) => {
    event.preventDefault();
    onLost();
  };
  canvas.addEventListener("webglcontextlost", lost);

  const build = {
    /* `rect` is the picture area the Blender camera frames; the canvas may extend beyond it */
    resize(width, height, rect, pixelRatio) {
      ratio = pixelRatio;
      view = { width, height };
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      ascii.resize(renderer, ratio);
      frame = rect;
      camera.aspect = rect.width / rect.height;
      // 50 mm lens on a 36 mm sensor, measured across the width
      camera.fov = (2 * Math.atan(36 / 100 / camera.aspect) * 180) / Math.PI;
      camera.setViewOffset(rect.width, rect.height, -rect.x, -rect.y, width, height);
    },

    render(u) {
      const [, , , , , ui, key] = pose(u);
      const { ex, gap, tz } = aim(u);
      layers.forEach((layer, i) => (layer.position.z = i * gap));
      above.forEach((uniform, i) => (uniform.value = i < 5 ? (i + 1) * gap : 1000));
      const top = 5 * gap;
      pin.scale.z = top + 0.14;
      pin.visible = true;
      center.value.set(0, 0, tz);

      sun.position.set(-2.2, 4.6, top + 8);
      sun.target.position.set(0, 0, top / 2);
      sun.intensity = 0.75 * Math.min(key, 1);
      fill.position.set(-2.6, -4.6, tz + 3.4);
      fill.target.position.set(0, 0, tz);
      fill.intensity = 0.12 + 0.28 * ex;
      const studioLight = 0.5 + 0.5 * Math.min(key, 1);
      for (const [name, material] of used) {
        material.envMapIntensity = studioLight * (name === "Screen glass" ? Math.max(1 - ui * 0.93, 0.07) : 1);
        if (name === "UI bone") material.emissiveIntensity = 1.05 * ui;
        else if (name === "UI ash") material.emissiveIntensity = ui;
      }
      ascii.render(renderer, scene, camera);
    },

    /* Where the pin of light leaves the bottom plate at pose u, in px from the canvas's top-left */
    pin(u) {
      aim(u);
      camera.updateMatrixWorld();
      const p = new Vector3(PIN[0], PIN[1], 0).project(camera);
      return { x: ((p.x + 1) / 2) * view.width, y: ((1 - p.y) / 2) * view.height };
    },

    /* Compile every shader off the main path before the first visible frame */
    warm: () => ascii.warm(renderer, scene, camera),

    dispose() {
      canvas.removeEventListener("webglcontextlost", lost);
      scene.traverse((o) => o.geometry?.dispose());
      for (const [, material] of used) material.dispose();
      [ao, brushed, glow.map, environment].forEach((t) => t.dispose());
      glow.dispose();
      ascii.dispose();
      sun.shadow.map?.dispose();
      renderer.dispose();
    },
  };
  return build;
}
