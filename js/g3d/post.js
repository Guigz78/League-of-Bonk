// Image finale : la scène est rendue en HDR (lumières au-delà du blanc) avec anticrénelage, puis
//  1. halo lumineux (bloom) : seules les parties plus claires que le blanc débordent (magie, tirs, gemmes, flammes) ;
//  2. étalonnage propre à chaque monde (teinte des ombres et des lumières, contraste, saturation), hautes lumières douces,
//     vignette, bord rouge quand le héros est blessé, bandes de cinéma ;
//  3. tramage fin contre les dégradés en escalier.
// Coupé en mode allégé : la scène est alors dessinée directement (renderer.js).
import { THREE } from './kit.js';

const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const LUM = 'float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }';
// seuil doux + réduction 4 prises (pondérées : pas de points qui scintillent)
const PRE_FS = `varying vec2 vUv; uniform sampler2D tex; uniform vec2 px; uniform float th; ${LUM}
vec3 s(vec2 o) { vec3 c = min(texture2D(tex, vUv + o * px).rgb, vec3(12.0)); float m = max(c.r, max(c.g, c.b)), k = max(0.0, m - th) / max(m, 1e-4); return c * k / (1.0 + lum(c) * 0.35); }
void main() { gl_FragColor = vec4((s(vec2(-1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, 1.0)) + s(vec2(1.0))) * 0.25, 1.0); }`;
const DOWN_FS = `varying vec2 vUv; uniform sampler2D tex; uniform vec2 px;
void main() { vec3 c = texture2D(tex, vUv).rgb * 4.0;
  c += texture2D(tex, vUv + px * vec2(-1.0)).rgb + texture2D(tex, vUv + px * vec2(1.0, -1.0)).rgb + texture2D(tex, vUv + px * vec2(-1.0, 1.0)).rgb + texture2D(tex, vUv + px).rgb;
  gl_FragColor = vec4(c / 8.0, 1.0); }`;
const UP_FS = `varying vec2 vUv; uniform sampler2D tex; uniform sampler2D base; uniform vec2 px; uniform float k;
void main() { vec2 h = px; vec3 c = texture2D(tex, vUv + vec2(-h.x * 2.0, 0.0)).rgb + texture2D(tex, vUv + vec2(h.x * 2.0, 0.0)).rgb + texture2D(tex, vUv + vec2(0.0, h.y * 2.0)).rgb + texture2D(tex, vUv + vec2(0.0, -h.y * 2.0)).rgb;
  c += (texture2D(tex, vUv + vec2(-h.x, h.y)).rgb + texture2D(tex, vUv + h).rgb + texture2D(tex, vUv + vec2(h.x, -h.y)).rgb + texture2D(tex, vUv - h).rgb) * 2.0;
  gl_FragColor = vec4(texture2D(base, vUv).rgb + c / 12.0 * k, 1.0); }`;
const OUT_FS = `varying vec2 vUv; uniform sampler2D tex; uniform sampler2D blo; uniform float bloom, vig, sat, con, expo, hurt, bars, flash;
uniform vec3 shT, hiT; uniform vec2 asp; ${LUM}
void main() {
  vec3 c = texture2D(tex, vUv).rgb + texture2D(blo, vUv).rgb * bloom;
  c *= expo;
  // hautes lumières : épaule douce au-delà de 0,72 ; ce qui est très fort glisse vers le blanc
  float m = max(c.r, max(c.g, c.b));
  if (m > 0.72) { float t = 0.72 + 0.28 * (1.0 - exp(-(m - 0.72) / 0.28 * 0.62)); c *= t / m; c = mix(c, vec3(t), clamp((m - 1.4) * 0.16, 0.0, 0.7)); }
  vec3 s = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
  float l = lum(s);
  s = mix(vec3(l), s, sat);
  s = mix(s, s * s * (3.0 - 2.0 * s), con);
  s *= mix(shT, vec3(1.0), smoothstep(0.0, 0.55, l)); s *= mix(vec3(1.0), hiT, smoothstep(0.35, 1.0, l));
  vec2 q = (vUv - 0.5) * asp; float r = dot(q, q);
  s *= 1.0 - vig * smoothstep(0.16, 0.95, r);
  s = mix(s, vec3(0.62, 0.02, 0.05), hurt * smoothstep(0.14, 0.62, r));
  s = mix(s, vec3(1.0), flash);
  if (bars > 0.0) s *= step(bars, min(vUv.y, 1.0 - vUv.y));
  s += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  gl_FragColor = vec4(s, 1.0);
}`;

// par monde : seuil et force du halo, ombres / lumières teintées, saturation, contraste, exposition, vignette
export const GRADE = {
  lane:   { th: 1.0, bloom: 0.8, sh: '#ccd8ff', hi: '#fff8e6', sat: 0.98, con: 0.16, expo: 1.08, vig: 0.26 },
  jungle: { th: 1.0, bloom: 0.85, sh: '#bce0dc', hi: '#fff6d4', sat: 1.02, con: 0.2, expo: 1.1, vig: 0.34 },
  river:  { th: 1.02, bloom: 0.8, sh: '#c8deff', hi: '#fffcf0', sat: 1.0, con: 0.16, expo: 1.06, vig: 0.26 },
  ice:    { th: 1.12, bloom: 0.75, sh: '#b0c6ff', hi: '#fff4f2', sat: 1.12, con: 0.3, expo: 0.98, vig: 0.3 },
  shadow: { th: 0.78, bloom: 1.1, sh: '#a8c8e8', hi: '#e8fff4', sat: 1.12, con: 0.22, expo: 1.3, vig: 0.44 },
  void:   { th: 0.76, bloom: 1.15, sh: '#c0a8f0', hi: '#ffe8ff', sat: 1.14, con: 0.22, expo: 1.3, vig: 0.44 },
};
const rgb = (hex, v) => { const n = parseInt(hex.slice(1), 16); return v.set((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };

export class Post {
  constructor(renderer, zoneBg) {
    this.R = renderer; this.G = GRADE[zoneBg] || GRADE.lane; this.rt = null; this.mips = []; this.ups = [];
    const ex = renderer.extensions;
    this.hdr = ex.has('EXT_color_buffer_float') || ex.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const mat = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending });
    const t = () => ({ value: null }), px = () => ({ value: new THREE.Vector2() });
    this.pre = mat(PRE_FS, { tex: t(), px: px(), th: { value: this.G.th } });
    this.down = mat(DOWN_FS, { tex: t(), px: px() });
    this.up = mat(UP_FS, { tex: t(), base: t(), px: px(), k: { value: 0.9 } });
    this.out = mat(OUT_FS, { tex: t(), blo: t(), bloom: { value: this.G.bloom }, vig: { value: this.G.vig }, sat: { value: this.G.sat }, con: { value: this.G.con }, expo: { value: this.G.expo },
      hurt: { value: 0 }, bars: { value: 0 }, flash: { value: 0 }, shT: { value: rgb(this.G.sh, new THREE.Vector3()) }, hiT: { value: rgb(this.G.hi, new THREE.Vector3()) }, asp: { value: new THREE.Vector2(1, 1) } });
    const g = new THREE.BufferGeometry(); // un seul grand triangle
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.tri = new THREE.Mesh(g, this.pre); this.tri.frustumCulled = false;
    this.sc = new THREE.Scene(); this.sc.add(this.tri); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  // w, h : pixels du tampon ; samples : anticrénelage
  resize(w, h, samples) {
    if (this.w === w && this.h === h && this.samples === samples) return;
    this.free(); this.w = w; this.h = h; this.samples = samples;
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: this.hdr, samples, stencilBuffer: true, depthBuffer: true, resolveDepthBuffer: false, resolveStencilBuffer: false, generateMipmaps: false });
    const o = { type: this.hdr, depthBuffer: false, generateMipmaps: false };
    let a = Math.max(2, w >> 1), b = Math.max(2, h >> 1);
    for (let i = 0; i < 5 && Math.min(a, b) > 6; i++) { this.mips.push(new THREE.WebGLRenderTarget(a, b, o)); this.ups.push(i < 4 ? new THREE.WebGLRenderTarget(a, b, o) : null); a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); }
    this.out.uniforms.asp.value.set(Math.min(1, w / h) * 1.35, 1);
    // tampon refusé par l'appareil : on essaie sans HDR ni anticrénelage, puis on renonce (rendu direct)
    const gl = this.R.getContext(); this.R.setRenderTarget(this.rt);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; this.R.setRenderTarget(null);
    if (!ok && this.hdr !== THREE.UnsignedByteType) { this.hdr = THREE.UnsignedByteType; this.w = 0; this.resize(w, h, 0); } else if (!ok) this.bad = true;
  }
  free() { this.rt?.dispose(); for (const m of this.mips) m.dispose(); for (const m of this.ups) m?.dispose(); this.rt = null; this.mips = []; this.ups = []; }
  pass(mat, to) { this.tri.material = mat; this.R.setRenderTarget(to); this.R.render(this.sc, this.cam); }
  begin() { this.R.setRenderTarget(this.rt); }
  // o : { hurt, bars, flash }
  end(o = {}) {
    const M = this.mips, U = this.ups, n = M.length, P = this.pre.uniforms, D = this.down.uniforms, V = this.up.uniforms, O = this.out.uniforms;
    P.tex.value = this.rt.texture; P.px.value.set(1 / this.w, 1 / this.h); this.pass(this.pre, M[0]);
    for (let i = 1; i < n; i++) { D.tex.value = M[i - 1].texture; D.px.value.set(1 / M[i - 1].width, 1 / M[i - 1].height); this.pass(this.down, M[i]); }
    let src = M[n - 1];
    for (let i = n - 2; i >= 0; i--) { V.tex.value = src.texture; V.base.value = M[i].texture; V.px.value.set(0.5 / src.width, 0.5 / src.height); this.pass(this.up, U[i]); src = U[i]; }
    O.tex.value = this.rt.texture; O.blo.value = src.texture;
    O.hurt.value = o.hurt || 0; O.bars.value = o.bars || 0; O.flash.value = o.flash || 0;
    this.pass(this.out, null);
  }
  dispose() { this.free(); for (const m of [this.pre, this.down, this.up, this.out]) m.dispose(); this.tri.geometry.dispose(); }
}
