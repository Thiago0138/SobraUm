// Motor de imagem: materiais, texturas feitas por código, luz e pós-processamento
// (oclusão ambiente, brilho, profundidade de campo, cor de cinema).
{
const T = THREE, C = x => new T.Color(x);
const X = G.gfx = {};

// ---- Texturas geradas por código ----
const N = 512;
const noise = seed => { // ruído de valor que se repete nas margens
  const r = G.rng(seed), g = new Float32Array(65536); for (let i = 0; i < 65536; i++) g[i] = r();
  const v = (x, y, p) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy), m = (a, b) => g[(((a % p) + p) % p) + 256 * (((b % p) + p) % p) & 65535]; const a = m(xi, yi), b = m(xi + 1, yi), c = m(xi, yi + 1), d = m(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w; };
  return (x, y, p, o = 4) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++) { s += a * v(x * p, y * p, p); t += a; a *= 0.5; p *= 2; if (p > 256) break; } return s / t; };
};
const tex = (data, srgb) => { const t = new T.DataTexture(data, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; t.keep = true; return t; };
// f(u, v) devolve [altura, r, g, b, rugosidade]
const bake = (f, k) => {
  const H = new Float32Array(N * N), A = new Uint8Array(N * N * 4), R = new Uint8Array(N * N * 4), M = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, o = f(x / N, y / N); H[i] = o[0]; A[i * 4] = o[1] * 255; A[i * 4 + 1] = o[2] * 255; A[i * 4 + 2] = o[3] * 255; A[i * 4 + 3] = 255; R[i * 4] = 255; R[i * 4 + 1] = o[4] * 255; R[i * 4 + 2] = 255; R[i * 4 + 3] = 255; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = (H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N]) * k, dy = (H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]) * k, l = 1 / Math.hypot(dx, dy, 1); M[i * 4] = (-dx * l * 0.5 + 0.5) * 255; M[i * 4 + 1] = (-dy * l * 0.5 + 0.5) * 255; M[i * 4 + 2] = (l * 0.5 + 0.5) * 255; M[i * 4 + 3] = 255; }
  return { map: tex(A, true), roughnessMap: tex(R), normalMap: tex(M) };
};
X.noise = noise; const n1 = noise(5), n2 = noise(9), cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), st = (a, b, v) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const lazy = (o, k, f) => Object.defineProperty(o, k, { configurable: true, get() { const v = f(); Object.defineProperty(o, k, { value: v }); return v; } });
X.tex = {};
lazy(X.tex, 'wood', () => bake((u, v) => { // tábuas de palco enceradas
  const b = Math.floor(v * 6), sh = (b * 0.37) % 1, uu = (u + sh) % 1, seg = Math.floor(uu * 2), e = Math.min((v * 6) % 1, 1 - (v * 6) % 1) / 6, e2 = Math.min((uu * 2) % 1, 1 - (uu * 2) % 1) / 2, gap = Math.min(st(0, 0.006, e), st(0, 0.003, e2)), id = n2(b * 0.17 + 0.03, seg * 0.31 + b * 0.09, 32, 1);
  const warp = n1(u, v, 4, 3) * 0.06, gr = n1((u * 0.125 + id) % 1, (v + warp) % 1, 32, 4), fine = n2(u * 0.0625, v, 128, 2), k = 0.55 + 0.3 * id + 0.35 * (gr - 0.5) + 0.12 * (fine - 0.5), wear = st(0.52, 0.75, n2(u, v, 6, 4));
  return [gap * 0.8 + fine * 0.05 + gr * 0.08, cl(0.60 * k * (0.35 + 0.65 * gap) + wear * 0.05), cl(0.33 * k * (0.3 + 0.7 * gap) + wear * 0.035), cl(0.19 * k * (0.3 + 0.7 * gap) + wear * 0.02), cl(0.3 + 0.3 * gr + 0.3 * wear + 0.3 * (1 - gap))]; }, 9));
lazy(X.tex, 'iron', () => bake((u, v) => { // chapa de ferro com relevo e rebites
  const a = (u * 16) % 1 - 0.5, b = (v * 16) % 1 - 0.5, alt = (Math.floor(u * 16) + Math.floor(v * 16)) % 2, p = alt ? a + b : a - b, q = alt ? a - b : a + b, bump = 1 - st(0.05, 0.11, Math.hypot(p * 0.42, q * 1.5)), e = Math.min((u * 2) % 1, 1 - (u * 2) % 1, (v * 2) % 1, 1 - (v * 2) % 1), seam = st(0.004, 0.014, e), grime = n1(u, v, 5, 5), sc = st(0.62, 0.7, n2(u * 0.5, v, 64, 2));
  const k = 0.36 + 0.22 * grime + bump * 0.16 + sc * 0.08, rust = st(0.55, 0.8, n2(u, v, 7, 5)) * 0.5; return [bump * 0.5 * seam + seam * 0.7 + grime * 0.12, cl(k * (1 + rust * 0.5) * seam), cl(k * (1 - rust * 0.15) * seam), cl(k * (1.04 - rust * 0.4) * seam), cl(0.34 + 0.35 * grime - bump * 0.1 + rust * 0.4)]; }, 7));
lazy(X.tex, 'steel', () => bake((u, v) => { // aço escovado em círculo não; escovado reto, com riscos
  const br = n2(u * 0.03, v, 256, 1), g = n1(u, v, 4, 5), sc = st(0.7, 0.74, n1((u + v * 0.3) % 1, v * 0.1, 128, 1)), k = 0.5 + 0.12 * g + 0.06 * br + sc * 0.08; return [br * 0.12 + g * 0.1 - sc * 0.1, k, k, k * 1.03, cl(0.22 + 0.3 * g + 0.1 * br)]; }, 3));
lazy(X.tex, 'paint', () => bake((u, v) => { // tinta lacada: ondulação leve, marcas de uso
  const g = n1(u, v, 6, 5), f = n2(u, v, 64, 2), sc = st(0.735, 0.76, n1((u + v) % 1, (v * 0.25) % 1, 64, 2)), k = 0.9 + 0.1 * g - sc * 0.15; return [g * 0.25 + f * 0.05 - sc * 0.25, k, k, k, cl(0.72 + 0.4 * (g - 0.5) + sc * 0.4)]; }, 1.6));
lazy(X.tex, 'asphalt', () => bake((u, v) => { // asfalto: pedrinhas, remendos e zonas mais lisas
  const st1 = n2(u, v, 128, 1), st2 = n1(u, v, 64, 2), g = n1(u, v, 3, 5), sm = st(0.5, 0.72, n2(u, v, 4, 4)), cr = st(0.012, 0.0, Math.abs(n1(u, v, 6, 4) - 0.5)) * st(0.5, 0.6, g), k = 0.2 + 0.1 * (st1 - 0.5) + 0.1 * (st2 - 0.5) + 0.09 * (g - 0.5) - sm * 0.02 - cr * 0.07; return [st1 * 0.5 * (1 - sm * 0.6) + st2 * 0.3 - cr * 0.5, cl(k * 1.02), cl(k), cl(k * 1.02), cl(0.82 - sm * 0.3 + 0.12 * (st2 - 0.5))]; }, 1.6));
lazy(X.tex, 'cloth', () => bake((u, v) => { const g = n1(u, v, 8, 4), w = 0.5 + 0.25 * Math.sin(u * 6.2832 * 128) + 0.25 * Math.sin(v * 6.2832 * 128), k = 0.75 + 0.35 * g; return [w * 0.3 + g * 0.3, k, k, k, 0.9]; }, 2));

// ---- Um só material para quase tudo: cor, rugosidade, metal e luz própria vão em cada vértice ----
const patch = m => { m.vertexColors = true; m.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 mr; varying vec3 vMR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMR = mr;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMR; uniform float uDim; uniform float uHot;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * vMR.x * 1.3, 0.04, 1.0);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vMR.y;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vMR.z + vec3(1.0,0.25,0.05) * uHot; diffuseColor.rgb *= uDim;'); s.uniforms.uDim = m.uDim; s.uniforms.uHot = m.uHot; }; m.uDim = { value: 1 }; m.uHot = { value: 0 }; m.customProgramCacheKey = () => 'mr' + m.type; return m; };
let propMat, toyBase;
X.prop = () => propMat || (propMat = patch(new T.MeshStandardMaterial({ roughness: 1, metalness: 1, normalMap: X.tex.paint.normalMap, roughnessMap: X.tex.paint.roughnessMap, normalScale: new T.Vector2(0.5, 0.5) })));
X.toyMat = () => { toyBase = toyBase || { normalMap: X.tex.paint.normalMap, roughnessMap: X.tex.paint.roughnessMap }; return patch(new T.MeshPhysicalMaterial({ ...toyBase, roughness: 1, metalness: 1, normalScale: new T.Vector2(0.22, 0.22), clearcoat: 0.55, clearcoatRoughness: 0.12 })); };
// acabamento: [cor, rugosidade, metal, luz]
const F = X.fin = { gloss: c => [c, 0.32, 0], satin: c => [c, 0.6, 0], matt: c => [c, 1, 0], metal: (c, r = 0.35) => [c, r, 1], glow: (c, e = 3) => [c, 0.6, 0, e], brass: [0xd9a441, 0.3, 1], gold: [0xffc445, 0.24, 1], steel: [0xaab2bd, 0.36, 1], dark: [0x3a3d46, 0.5, 1], black: [0x15131a, 0.35, 0], ivory: [0xf3e6cb, 0.4, 0], red: [0xb51f1a, 0.3, 0] };
X.at = (x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
X.merge = (list, uv = 0.5) => { // [geometria, acabamento, matriz]
  let n = 0; const L = list.map(([g0, f, m]) => { const g = g0.index ? g0.toNonIndexed() : g0.clone(); if (m) g.applyMatrix4(m); n += g.attributes.position.count; return [g, f]; });
  const P = new Float32Array(n * 3), Q = new Float32Array(n * 3), K = new Float32Array(n * 3), R = new Float32Array(n * 3), U = new Float32Array(n * 2); let o = 0; const c = new T.Color();
  for (const [g, f] of L) { const p = g.attributes.position.array, q = g.attributes.normal.array, k = g.attributes.position.count; P.set(p, o * 3); Q.set(q, o * 3); c.set(f[0]); for (let i = 0; i < k; i++) { const j = o + i, a = i * 3; K[j * 3] = c.r; K[j * 3 + 1] = c.g; K[j * 3 + 2] = c.b; R[j * 3] = f[1]; R[j * 3 + 1] = f[2] || 0; R[j * 3 + 2] = f[3] || 0; const ax = Math.abs(q[a]), ay = Math.abs(q[a + 1]), az = Math.abs(q[a + 2]); U[j * 2] = (ax > ay && ax > az ? p[a + 2] : p[a]) * uv; U[j * 2 + 1] = (ay > ax && ay > az ? p[a + 2] : p[a + 1]) * uv; } o += k; g.dispose(); }
  const g = new T.BufferGeometry(); [['position', P, 3], ['normal', Q, 3], ['color', K, 3], ['mr', R, 3], ['uv', U, 2]].forEach(([k, a, s]) => g.setAttribute(k, new T.BufferAttribute(a, s))); return g; };
X.mesh = (list, mat, cast = true, uv) => { const m = new T.Mesh(X.merge(list, uv), mat || X.prop()); m.castShadow = cast; m.receiveShadow = true; return m; };
const RB = {}; Object.assign(X, { box: (w, h, d, r = Math.min(w, h, d) * 0.12) => { const k = [w, h, d, r].join(); return RB[k] || (RB[k] = new T.RoundedBoxGeometry(w, h, d, 2, r)); }, cyl: (a, b, h, n = 20) => new T.CylinderGeometry(a, b, h, n), sph: (r, a = 20, b = 14) => new T.SphereGeometry(r, a, b), tor: (r, t, a = 8, b = 24) => new T.TorusGeometry(r, t, a, b), lathe: (p, n = 28) => new T.LatheGeometry(p.map(q => new T.Vector2(q[0], q[1])), n) });
X.gear = (r, n, d, hole = 0.3) => { const s = new T.Shape(), t = Math.PI * 2 / n; for (let i = 0; i < n; i++) { const a = i * t; [[0, 0.86], [0.18, 0.86], [0.28, 1], [0.62, 1], [0.72, 0.86]].forEach(([k, q], j) => { const x = Math.cos(a + k * t) * r * q, y = Math.sin(a + k * t) * r * q; i || j ? s.lineTo(x, y) : s.moveTo(x, y); }); } s.closePath(); const h = new T.Path(); h.absarc(0, 0, r * hole * 0.5, 0, 6.2832, true); s.holes.push(h); for (let i = 0; i < 5; i++) { const p = new T.Path(), a = i * 1.2566; p.absarc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.17, 0, 6.2832, true); s.holes.push(p); } return new T.ExtrudeGeometry(s, { depth: d, bevelSize: r * 0.02, bevelThickness: r * 0.02, bevelSegments: 2, curveSegments: 10 }); };

// ---- Luz e ar ----
const VOL = 'varying vec3 vN,vV;varying float vY,vZ;varying vec3 vW;';
X.shaft = (r0, r1, h, col, k = 0.5) => { // feixe de luz: de r0 em cima a r1 no chão, base em y=0
  const g = new T.CylinderGeometry(r0, r1, h, 48, 1, true); g.translate(0, h / 2, 0); const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { c: { value: C(col) }, k: { value: k }, t: X.time, h: { value: h } }, vertexShader: VOL + 'uniform float h;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*vec3(normal.x,0.,normal.z));vV=normalize(-p.xyz);vY=position.y/h;vZ=-p.z;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*p;}', fragmentShader: VOL + 'uniform vec3 c;uniform float k,t;void main(){float e=pow(abs(dot(normalize(vN),vV)),2.2);float n=.75+.25*sin(vW.x*1.7+t*.4+sin(vW.y*1.1-t*.3)*1.6)*sin(vW.z*1.3-t*.25);gl_FragColor=vec4(c*k*e*n*smoothstep(0.,.12,vY)*(.6+.4*vY)*smoothstep(1.,.85,vY)*smoothstep(2.,11.,vZ),1.);}' }); const o = new T.Mesh(g, m); o.renderOrder = 4; return o; };
X.time = { value: 0 };
X.dust = (n, R, H, col, size = 0.05, up = 0.1) => { const p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 2 * R; p[i * 3 + 1] = Math.random() * H; p[i * 3 + 2] = (Math.random() - 0.5) * 2 * R; s[i] = Math.random(); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('s', new T.BufferAttribute(s, 1)); const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { c: { value: C(col) }, t: X.time, z: { value: size }, h: { value: H }, u: { value: up }, px: X.px }, vertexShader: 'attribute float s;varying float a;uniform float t,z,h,u,px;void main(){vec3 p=position;p.y=mod(p.y+t*u*(.4+s),h);p.x+=sin(t*.3+s*40.)*.5;p.z+=cos(t*.23+s*50.)*.5;vec4 q=modelViewMatrix*vec4(p,1.);a=(.35+.65*sin(t*(.6+s)+s*90.)*.5+.3)*smoothstep(0.,.1,p.y/h)*smoothstep(1.,.8,p.y/h);gl_PointSize=min(z*(.5+s)*px/-q.z,14.);gl_Position=projectionMatrix*q;}', fragmentShader: 'varying float a;uniform vec3 c;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(c*a*smoothstep(.5,.0,d),1.);}' }); const o = new T.Points(g, m); o.frustumCulled = false; return o; };
X.px = { value: 600 };
X.glowDisc = (r, col, k = 1, soft = 0.35) => { const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { c: { value: C(col) }, k: { value: k }, s: { value: soft } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform vec3 c;uniform float k,s;void main(){float d=length(u);gl_FragColor=vec4(c*k*smoothstep(1.,1.-s,d),1.);}' }), o = new T.Mesh(new T.PlaneGeometry(r * 2, r * 2), m); o.rotation.x = -Math.PI / 2; return o; };

// Reflexos: um estúdio com painéis de luz, para o latão e a tinta terem o que refletir
X.env = (gl, warm = 0xffc58a, cool = 0x5fa8c8, amb = 0x20181c) => {
  const s = new T.Scene(); s.background = C(amb); const P = (w, h, x, y, z, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: C(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  P(5, 3, 2, 7, 4, warm, 14); P(1.2, 7, -8, 2, 2, cool, 9); P(1.2, 7, 8, 2, -3, warm, 6); P(9, 1, 0, 3, -9, 0xffffff, 3); P(14, 14, 0, -6, 0, warm, 0.18); for (let i = 0; i < 7; i++) P(0.5, 0.5, Math.cos(i) * 7, 4.5, Math.sin(i) * 7, 0xfff0d0, 22);
  const p = new T.PMREMGenerator(gl), t = p.fromScene(s, 0.03).texture; p.dispose(); s.traverse(o => o.geometry && (o.geometry.dispose(), o.material.dispose())); return t; };

// ---- Pós-processamento ----
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', pass = (fs, un, o = {}) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: un, depthTest: false, depthWrite: false, ...o });
X.Post = class {
  constructor(gl) {
    this.gl = gl; this.sc = new T.Scene(); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new T.Mesh(new T.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q); const v = x => ({ value: x });
    this.ao = pass(`varying vec2 u;uniform sampler2D d;uniform vec2 s,pr;uniform float n,f,rad;uniform int cnt;
      float z(vec2 p){float x=texture2D(d,p).x;return n*f/(f-x*(f-n));}
      vec3 P(vec2 p){float k=z(p);return vec3((p*2.-1.)*pr*k,-k);}
      void main(){vec3 p=P(u);if(-p.z>f*.6){gl_FragColor=vec4(1.,-p.z,0.,1.);return;}
      vec3 l=P(u-vec2(s.x,0.)),r=P(u+vec2(s.x,0.)),b=P(u-vec2(0.,s.y)),t=P(u+vec2(0.,s.y));
      vec3 dx=abs(l.z-p.z)<abs(r.z-p.z)?p-l:r-p,dy=abs(b.z-p.z)<abs(t.z-p.z)?p-b:t-p;vec3 N=normalize(cross(dx,dy));
      float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,o=0.;float R=rad/(-p.z)/pr.y*.5;R=min(R,.18);
      for(int i=0;i<16;i++){if(i>=cnt)break;float k=(float(i)+.5)/float(cnt),g=a+float(i)*2.39996;vec2 q=u+vec2(cos(g)*pr.y/pr.x,sin(g))*R*sqrt(k)*k;vec3 w=P(q)-p;float L=length(w);o+=max(0.,dot(N,w)/(L+.001)-.08)*smoothstep(rad*1.4,rad*.3,L);}
      gl_FragColor=vec4(pow(clamp(1.-o*2.3/float(cnt),0.,1.),1.5),-p.z,0.,1.);}`, { d: v(null), s: v(new T.Vector2()), pr: v(new T.Vector2()), n: v(0.1), f: v(100), rad: v(0.9), cnt: v(12) });
    this.blur = pass(`varying vec2 u;uniform sampler2D a;uniform vec2 s;void main(){vec2 c=texture2D(a,u).xy;float t=c.x,w=1.;for(int i=-3;i<=3;i++){if(i==0)continue;vec2 q=texture2D(a,u+s*float(i)).xy;float k=exp(-float(i*i)*.12)*step(abs(q.y-c.y),.12+c.y*.02);t+=q.x*k;w+=k;}gl_FragColor=vec4(t/w,c.y,0.,1.);}`, { a: v(null), s: v(new T.Vector2()) });
    this.down = pass(`varying vec2 u;uniform sampler2D a;uniform vec2 s;uniform float first;vec3 S(vec2 o){vec3 c=texture2D(a,u+o*s).rgb;if(first>.5)c=min(c,vec3(30.))/(1.+max(c.r,max(c.g,c.b))*.08);return c;}void main(){vec3 c=S(vec2(0.))*.25;c+=(S(vec2(1.,1.))+S(vec2(-1.,1.))+S(vec2(1.,-1.))+S(vec2(-1.,-1.)))*.125;c+=(S(vec2(2.,0.))+S(vec2(-2.,0.))+S(vec2(0.,2.))+S(vec2(0.,-2.)))*.0625;gl_FragColor=vec4(max(c,vec3(0.)),1.);}`, { a: v(null), s: v(new T.Vector2()), first: v(0) });
    this.up = pass(`varying vec2 u;uniform sampler2D a,b;uniform vec2 s;uniform float k;void main(){vec3 c=texture2D(a,u).rgb*4.;c+=(texture2D(a,u+vec2(s.x,0.)).rgb+texture2D(a,u-vec2(s.x,0.)).rgb+texture2D(a,u+vec2(0.,s.y)).rgb+texture2D(a,u-vec2(0.,s.y)).rgb)*2.;c+=texture2D(a,u+s).rgb+texture2D(a,u-s).rgb+texture2D(a,u+vec2(s.x,-s.y)).rgb+texture2D(a,u+vec2(-s.x,s.y)).rgb;gl_FragColor=vec4(mix(texture2D(b,u).rgb,c/16.,k),1.);}`, { a: v(null), b: v(null), s: v(new T.Vector2()), k: v(0.62) });
    this.mix = pass(`varying vec2 u;uniform sampler2D c,b,m,a,d;uniform float ao,bl,dofA,dofB,n,f,t,vig,dan,fl,ca,ex,sat,asp;uniform vec3 tintS,tintH;
      vec3 aces(vec3 x){const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);return clamp(B*x,0.,1.);}
      void main(){vec2 q=u-.5;float r2=dot(q,q);vec3 x;if(ca>.001){vec2 o=q*r2*ca;x=vec3(texture2D(c,u+o).r,texture2D(c,u).g,texture2D(c,u-o).b);}else x=texture2D(c,u).rgb;
      if(ao>.0)x*=mix(1.,texture2D(a,u).x,ao);
      if(dofB>0.){float z=texture2D(d,u).x;z=n*f/(f-z*(f-n));float k=smoothstep(dofA,dofB,z);x=mix(x,texture2D(m,u).rgb,k*.92);}
      vec3 g=texture2D(b,u).rgb;x=mix(x,g,bl)+g*bl*.6;x*=ex;x=aces(x*1.5);
      float l=dot(x,vec3(.2126,.7152,.0722));x=mix(vec3(l),x,sat*(1.-dan*.45));x*=mix(tintS,tintH,smoothstep(0.,.75,l));x=mix(x,x*x*(3.-2.*x),.28);
      vec2 w=q*vec2(mix(1.,asp,.35),1.);float V=smoothstep(.25,1.05,length(w)*(1.+dan*.35));x*=1.-V*vig;x+=vec3(.42,.02,.0)*V*dan;x=mix(x,vec3(1.,.96,.88),fl);
      x=mix(x*12.92,1.055*pow(max(x,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,x));x+=(fract(sin(dot(gl_FragCoord.xy+t,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;gl_FragColor=vec4(x,1.);}`,
      { c: v(null), b: v(null), m: v(null), a: v(null), d: v(null), ao: v(1), bl: v(0.09), dofA: v(20), dofB: v(0), n: v(0.1), f: v(100), t: v(0), vig: v(0.62), dan: v(0), fl: v(0), ca: v(0), ex: v(1), sat: v(1.12), asp: v(1.6), tintS: v(new T.Vector3(0.92, 0.98, 1.06)), tintH: v(new T.Vector3(1.03, 1, 0.95)) });
    this.u = this.mix.uniforms;
  }
  size(w, h, lv) {
    this.free(); this.w = w; this.h = h; this.lv = lv; const R = (w, h, o = {}) => new T.WebGLRenderTarget(Math.max(2, Math.floor(w)), Math.max(2, Math.floor(h)), { type: T.HalfFloatType, depthBuffer: false, ...o });
    this.main = R(w, h, { depthBuffer: true, samples: [4, 4, 2, 0][lv] }); this.main.depthTexture = new T.DepthTexture(this.main.width, this.main.height, T.UnsignedIntType);
    if (lv < 2) { this.a1 = R(w / 2, h / 2); this.a2 = R(w / 2, h / 2); } this.d = []; this.p = []; const n = lv > 2 ? 4 : 6; for (let i = 0, a = w / 2, b = h / 2; i < n && a > 4 && b > 4; i++, a /= 2, b /= 2) { this.d.push(R(a, b)); this.p.push(R(a, b)); }
  }
  free() { [this.main, this.a1, this.a2, ...(this.d || []), ...(this.p || [])].forEach(t => { if (t) { if (t.depthTexture) t.depthTexture.dispose(); t.dispose(); } }); this.a1 = this.a2 = null; }
  run(m, to) { this.q.material = m; this.gl.setRenderTarget(to); this.gl.render(this.sc, this.cam); }
  render(scene, cam) {
    const gl = this.gl, u = this.u; gl.setRenderTarget(this.main); gl.clear(); gl.render(scene, cam); const auto = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false; const D = this.main.depthTexture;
    if (this.a1) { const a = this.ao.uniforms, h = Math.tan(cam.fov * Math.PI / 360); a.d.value = D; a.s.value.set(1 / this.w, 1 / this.h); a.pr.value.set(h * cam.aspect, h); a.n.value = cam.near; a.f.value = cam.far; a.cnt.value = this.lv ? 8 : 14; this.run(this.ao, this.a1); const b = this.blur.uniforms; b.a.value = this.a1.texture; b.s.value.set(2 / this.w, 0); this.run(this.blur, this.a2); b.a.value = this.a2.texture; b.s.value.set(0, 2 / this.h); this.run(this.blur, this.a1); }
    let s = this.main; const d = this.down.uniforms; this.d.forEach((t, i) => { d.a.value = s.texture; d.s.value.set(1 / s.width, 1 / s.height); d.first.value = i ? 0 : 1; this.run(this.down, t); s = t; });
    const k = this.up.uniforms; for (let i = this.d.length - 2; i >= 0; i--) { k.a.value = s.texture; k.b.value = this.d[i].texture; k.s.value.set(1 / s.width, 1 / s.height); this.run(this.up, this.p[i]); s = this.p[i]; }
    u.c.value = this.main.texture; u.b.value = s.texture; u.m.value = this.p[1] ? this.p[1].texture : s.texture; u.a.value = this.a1 ? this.a1.texture : null; u.ao.value = this.a1 ? 1 : 0; u.d.value = D; u.n.value = cam.near; u.f.value = cam.far; u.t.value = (X.time.value * 61) % 1000; u.asp.value = cam.aspect; if (this.lv > 2) u.dofB.value = 0; this.run(this.mix, null); gl.shadowMap.autoUpdate = auto;
  }
};
}
