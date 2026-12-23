// One material for everything: a dark base under a thin oxide film, lit by an amber room with strip lights.
// Film colour comes from interference, so it shifts with view angle exactly like a real wafer.
import * as T from '../vendor/three.js'
T.ColorManagement.enabled = false // colours are authored and blended in sRGB

export const C = { amber: 0xffb60a, ink: 0x1e0a3c, deep: 0x2c1058, violet: 0x5b2be0, teal: 0x12c9b6, pink: 0xff4d86, pale: 0xfff0c4, copper: 0xff8a3c }
export const U = {
  uTime: { value: 0 }, uTilt: { value: new T.Vector2() }, uFog: { value: new T.Vector2(100, 200) },
  uAmber: { value: new T.Color(C.amber) },
}

export const LIGHTING = /* glsl */`
uniform float uTime; uniform vec2 uTilt; uniform vec2 uFog; uniform vec3 uAmber;
vec3 room(vec3 d){
  float up = smoothstep(-.35, .75, d.y);
  vec3 c = mix(vec3(.10,.03,.24), vec3(1.,.70,.16), up*up);
  float x = d.x*3.2 + d.z*1.3 + uTilt.x*1.6, s = abs(fract(x)-.5)*2.;
  c += vec3(1.,.93,.78) * smoothstep(.72,.9,s) * smoothstep(.25,.8,d.y);
  return c;
}
vec3 film(float nm, float nv){
  float ct = sqrt(1. - (1.-nv*nv)/2.13);
  vec3 ph = 12.566*1.46*nm*ct / vec3(640.,535.,445.);
  return .5 - .5*cos(ph);
}
vec3 haze(vec3 c, float dist){ return mix(c, uAmber, smoothstep(uFog.x, uFog.y, dist)); }
`

export function filmMaterial({ film = .75, edge = 1, nm = 330, instanced = false, color = C.deep, glow = 0 } = {}) {
  return new T.ShaderMaterial({
    uniforms: { ...U, uFilm: { value: film }, uEdge: { value: edge }, uNm: { value: nm }, uColor: { value: new T.Color(color) }, uGlow: { value: glow } },
    vertexShader: /* glsl */`
      varying vec3 vN, vW, vC; varying vec2 vUv; varying float vG, vH, vS;
      #ifdef USE_INSTANCING
      attribute float glow;
      #endif
      uniform vec3 uColor; uniform float uGlow;
      void main(){
        mat4 m = modelMatrix; vC = uColor; vG = uGlow; vS = 0.;
        #ifdef USE_INSTANCING
          m = modelMatrix * instanceMatrix; vG += glow;
          vS = fract(instanceMatrix[3].x*7.13 + instanceMatrix[3].z*3.71);
        #endif
        #ifdef USE_INSTANCING_COLOR
          vC = instanceColor;
        #endif
        vec4 w = m * vec4(position,1.);
        vW = w.xyz; vN = normalize(mat3(m)*normal); vUv = uv; vH = position.y;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: LIGHTING + /* glsl */`
      varying vec3 vN, vW, vC; varying vec2 vUv; varying float vG, vH, vS;
      uniform float uFilm, uEdge, uNm;
      void main(){
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW), R = reflect(-V,N);
        float nv = clamp(dot(N,V),0.,1.);
        float nm = uNm + vS*190. + 60.*sin(vW.x*.35 + vW.z*.5 + uTilt.x*2.) + uTilt.y*60.;
        vec3 e = room(R), f = film(nm, nv);
        float lit = .55 + .45*clamp(dot(N, normalize(vec3(-.35 + uTilt.x*.4,.9,.35))),0.,1.);
        float fres = pow(1.-nv, 4.);
        vec3 c = vC*lit;
        c = mix(c, f*(.35+.75*e), uFilm*(.45+.55*N.y*N.y));
        c += e*fres*.5 + vC*e*.18;
        c *= mix(1., .55 + .45*smoothstep(0.,.8,vH), uEdge*(1.-abs(N.y)));
        vec2 g = min(vUv,1.-vUv)/max(fwidth(vUv),1e-5);
        c += uEdge*.38*(1.-smoothstep(.4,1.6,min(g.x,g.y)))*(.4+e);
        c = mix(c, vC*(.9+.14*N.y), clamp(vG,0.,1.));
        float d = distance(cameraPosition, vW);
        gl_FragColor = vec4(haze(c,d),1.);
      }`,
  })
}

export const BOX = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0)
const M = new T.Matrix4(), P = new T.Vector3(), Q = new T.Quaternion(), S = new T.Vector3(), COL = new T.Color(), UP = new T.Vector3(0, 1, 0)

export class Boxes extends T.InstancedMesh {
  constructor(n, opts = {}, geo = BOX) {
    const g = geo.clone()
    super(g, filmMaterial(opts), n)
    this.glow = new T.InstancedBufferAttribute(new Float32Array(n), 1)
    g.setAttribute('glow', this.glow)
    this.frustumCulled = false
    for (let i = 0; i < n; i++) { this.put(i, 0, -999, 0, 0, 0, 0); this.setColorAt(i, COL.set(C.deep)) }
  }
  put(i, x, y, z, sx, sy, sz, turn = 0) {
    this.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(UP, turn), S.set(sx, Math.max(sy, 1e-4), sz)))
    this.instanceMatrix.needsUpdate = true
  }
  paint(i, color, glow = 0) {
    this.setColorAt(i, color.isColor ? color : COL.set(color)); this.glow.array[i] = glow
    this.instanceColor.needsUpdate = this.glow.needsUpdate = true
  }
}
export const solid = (geo, opts) => { const m = new T.Mesh(geo, filmMaterial(opts)); m.frustumCulled = false; return m }

// Small canvas-textured sign that lies on, or stands against, a chiplet.
export function sign(w, h, draw, res = 128) {
  const cv = document.createElement('canvas'); cv.width = w * res; cv.height = h * res
  const tex = new T.CanvasTexture(cv); tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = T.LinearMipmapLinearFilter
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.ShaderMaterial({
    uniforms: { ...U, map: { value: tex } }, transparent: true,
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: LIGHTING + 'uniform sampler2D map; varying vec2 vUv; varying vec3 vW; void main(){ vec4 c=texture2D(map,vUv); if(c.a<.02) discard; gl_FragColor=vec4(haze(c.rgb,distance(cameraPosition,vW)),c.a); }',
  }))
  mesh.redraw = (...a) => { const g = cv.getContext('2d'); g.setTransform(res, 0, 0, res, 0, 0); g.clearRect(0, 0, w, h); draw(g, ...a); tex.needsUpdate = true; return mesh }
  mesh.frustumCulled = false
  return mesh.redraw()
}
export const ease = (cur, to, dt, k = 8) => cur + (to - cur) * (1 - Math.exp(-dt * k))
export const rand = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647
