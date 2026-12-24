import * as T from '../vendor/three.js'
import { BOX, C, LIGHTING, U, filmMaterial, ease } from './film.js'

export const DIE = [15, 14], R = 126 // die width and depth, wafer radius
const PITCH = DIE.map(n => n + .6)
export const FLOOR = [ // the die floorplan, in die units, centred on zero: x, z, w, d
  ['study', -7.5, -7, 3, 5], ['tower', -4.5, -7, 6, 5], ['photo', 1.5, -7, 6, 5], ['cpu', -7.5, -2, 5, 5], ['chain', -2.5, 5, 10, 2],
  ['chess', -2.5, -2, 4, 4], ['sync', -2.5, 2, 4, 3], ['erp', 1.5, -2, 3, 7], ['tonegem', 4.5, -2, 3, 4.5], ['gear', 4.5, 2.5, 3, 2.5], ['snow', -7.5, 3, 5, 4],
]

function floorTexture() { // r: grating angle, g: line work, b: block edge
  const cv = document.createElement('canvas'); const k = 40; cv.width = DIE[0] * k; cv.height = DIE[1] * k
  const g = cv.getContext('2d')
  g.fillStyle = 'rgb(0,60,255)'; g.fillRect(0, 0, cv.width, cv.height)
  FLOOR.forEach(([, x, z, w, d], i) => {
    const px = (x + DIE[0] / 2) * k + 3, pz = (z + DIE[1] / 2) * k + 3, pw = w * k - 6, pd = d * k - 6, a = (i * 53 + 20) % 256
    g.fillStyle = `rgb(${a},120,0)`; g.fillRect(px, pz, pw, pd)
    const step = [10, 22, 7, 8, 12, 28, 18, 14, 20, 16, 11][i]
    for (let X = 4; X < pw - 4; X += step) for (let Z = 4; Z < pd - 4; Z += step) {
      g.fillStyle = `rgb(${(a + ((X * 7 + Z * 13) % 40)) % 256},${150 + (X * Z) % 105},0)`
      g.fillRect(px + X, pz + Z, step * .7, step * (((X + Z) / step | 0) % 3 ? .7 : .35))
    }
  })
  const t = new T.CanvasTexture(cv); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 8; t.flipY = false
  return t
}

const RIPPLE = /* glsl */`
uniform vec3 uPtr; uniform vec3 uWave;
float lift(vec2 p){
  float a = distance(p,uPtr.xy), b = distance(p,uWave.xy), t = uWave.z;
  return uPtr.z*9.*exp(-a*a/900.) + (5.+5.*sin(b*.16 - t*7.))*exp(-pow((b-t*62.)*.035,2.))*exp(-t*.9);
}`

export class Wafer {
  constructor() {
    const spots = []
    for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) {
      const near = Math.hypot(Math.max(0, Math.abs(i) - .5) * PITCH[0], Math.max(0, Math.abs(j) - .5) * PITCH[1])
      if ((i || j) && near < R - 1) spots.push([i * PITCH[0], j * PITCH[1]])
    }
    const geo = BOX.clone()
    geo.setAttribute('home', new T.InstancedBufferAttribute(new Float32Array(spots.flat()), 2))
    this.doodle = new T.DataTexture(new Uint8Array(256), 16, 16, T.RedFormat)
    this.doodle.magFilter = this.doodle.minFilter = T.NearestFilter; this.doodle.needsUpdate = true
    this.u = {
      ...U, uDice: { value: 1 }, uInk: { value: 0 }, uPtr: { value: new T.Vector3(0, 0, 0) }, uWave: { value: new T.Vector3(0, 0, 99) },
      uFloor: { value: floorTexture() }, uDoodle: { value: this.doodle },
    }
    const mat = new T.ShaderMaterial({
      uniforms: this.u,
      vertexShader: RIPPLE + /* glsl */`
        attribute vec2 home; uniform float uDice;
        varying vec3 vW, vN, vT; varying vec2 vL, vP; varying float vK;
        mat3 turn(vec3 a, float r){ float c=cos(r),s=sin(r),k=1.-c; return mat3(c+a.x*a.x*k,a.y*a.x*k+a.z*s,a.z*a.x*k-a.y*s, a.x*a.y*k-a.z*s,c+a.y*a.y*k,a.z*a.y*k+a.x*s, a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,c+a.z*a.z*k); }
        void main(){
          float r = length(home)/${R}.; vK = smoothstep(0.,1.,clamp(uDice*2.1 - r,0.,1.));
          vec2 loc = position.xz*vec2(${DIE[0] + .25},${DIE[1] + .25}); float h = lift(home), e = 1.5;
          vec2 grad = vec2(lift(home+vec2(e,0.))-h, lift(home+vec2(0.,e))-h)/e;
          vec3 p = vec3(loc.x, position.y*.9, loc.y);
          p.y += dot(grad,loc);
          vec3 n = normal, tx = vec3(1.,grad.x,0.); if(n.y>.5) n = normalize(vec3(-grad.x,1.,-grad.y));
          float seed = fract(sin(dot(home,vec2(12.98,78.2)))*43758.5);
          mat3 q = turn(normalize(vec3(seed-.5,.4,fract(seed*7.)-.5)), vK*(3.+seed*5.));
          p = q*p; n = q*n; tx = q*tx;
          vec2 out2 = normalize(home)*vK*vK*(60.+seed*90.);
          p += vec3(home.x+out2.x, h - vK*vK*(70.+seed*120.) + sin(vK*3.14)*14., home.y+out2.y);
          vec4 w = modelMatrix*vec4(p,1.); vW = w.xyz; vN = mat3(modelMatrix)*n; vT = mat3(modelMatrix)*tx;
          vL = position.xz+.5; vP = home + loc;
          gl_Position = projectionMatrix*viewMatrix*w;
        }`,
      fragmentShader: LIGHTING + /* glsl */`
        uniform sampler2D uFloor, uDoodle; uniform float uInk;
        varying vec3 vW, vN, vT; varying vec2 vL, vP; varying float vK;
        vec3 bump(vec3 x, vec3 y){ return clamp(1.-x*x-y,0.,1.); }
        vec3 spectrum(float nm){ float x=(nm-400.)/300.; if(x<0.||x>1.) return vec3(0.);
          return bump(vec3(3.5458,2.9322,2.4159)*(x-vec3(.6955,.4923,.2770)), vec3(.0231,.1522,.5261))
               + bump(vec3(3.9031,3.2118,3.9659)*(x-vec3(.1175,.8675,.6608)), vec3(.8489,.8845,.7395)); }
        void main(){
          if(length(vP) > ${R}.) discard;
          vec3 N = normalize(vN), V = normalize(cameraPosition-vW), X = normalize(vT), Z = cross(X,N);
          float nv = clamp(dot(N,V),0.,1.);
          vec4 f = texture2D(uFloor, vL);
          vec3 L = normalize(vec3(uTilt.x*.9-.35, .75, -.55+uTilt.y*.6)), H = L+V;
          float a = f.r*3.1416; vec3 g = X*cos(a)+Z*sin(a);
          float u = abs(dot(H,g)) , w = abs(dot(H,X*-sin(a)+Z*cos(a)));
          vec3 rainbow = spectrum(1750.*u)+spectrum(1750.*u*.5)*.8+spectrum(1500.*w)*.7+spectrum(1500.*w*.5)*.5;
          vec3 e = room(reflect(-V,N));
          vec3 c = vec3(.13,.045,.27)*(.7+f.g) + film(300.+f.r*160.+vP.x*.35, nv)*(.16+.30*e)*(.55+f.g*.6);
          c += rainbow*(.32+.5*f.g)*vec3(.95,.85,1.1);
          c += e*pow(1.-nv,4.)*.5;
          c = mix(c, vec3(.075,.02,.17), f.b*.85);
          if(uInk>.001){
            vec2 cell = (vL-.5)*vec2(${(DIE[0] * 1.5).toFixed(1)},${(DIE[1] * 1.5).toFixed(1)})+8.; float on = 0.;
            if(all(greaterThan(cell,vec2(0.)))&&all(lessThan(cell,vec2(16.)))) on = texture2D(uDoodle, cell/16.).r;
            c = mix(c, mix(c*.42+vec3(.03,0.,.08), vec3(1.,.93,.70)+rainbow*.12, on), uInk);
          }
          if(N.y<.3 && vK<.01) c = vec3(.10,.03,.20)+e*.12;
          gl_FragColor = vec4(haze(c,distance(cameraPosition,vW)),1.);
        }`,
    })
    this.dies = new T.InstancedMesh(geo, mat, spots.length); this.dies.frustumCulled = false
    const I = new T.Matrix4(); spots.forEach((_, i) => this.dies.setMatrixAt(i, I))
    this.tray = new T.Mesh(new T.CylinderGeometry(R + 3, R + 1, 1.6, 160), filmMaterial({ film: 0, edge: 0, color: 0x3a1780 })); this.tray.position.y = -1.7
    this.group = new T.Group().add(this.dies, this.tray)
    this.want = 0; this.at = new T.Vector2()
  }
  point(x, z) { this.want = 1; this.at.set(x, z) }
  tap(x, z) { this.u.uWave.value.set(x, z, 0) }
  setDoodle(bits) { bits.forEach((b, i) => { this.doodle.image.data[i] = b ? 255 : 0 }); this.doodle.needsUpdate = true }
  update(dt, dice, ink) {
    const p = this.u.uPtr.value, k = 1 - Math.exp(-dt * 9)
    p.x += (this.at.x - p.x) * k; p.y += (this.at.y - p.y) * k; p.z = ease(p.z, this.want, dt, 5)
    this.u.uWave.value.z += dt
    this.u.uDice.value = dice; this.u.uInk.value = ink
    this.dies.visible = dice < .985
    const s = Math.max(0, 1 - dice * 2.2); this.tray.visible = s > .01; this.tray.scale.set(s, 1, s)
  }
}
