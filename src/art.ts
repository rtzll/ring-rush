import * as T from 'three'

import type { Uniforms } from './optics.ts'

export function paint(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!, w, h)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  c.beginPath()
  c.moveTo(x, y - r)
  c.quadraticCurveTo(x + r * 0.12, y - r * 0.12, x + r * 0.85, y)
  c.quadraticCurveTo(x + r * 0.12, y + r * 0.12, x, y + r)
  c.quadraticCurveTo(x - r * 0.12, y + r * 0.12, x - r * 0.85, y)
  c.quadraticCurveTo(x - r * 0.12, y - r * 0.12, x, y - r)
  c.fillStyle = color
  c.fill()
}

export function logo(upper = 'Ring', lower = 'Rush') {
  return paint(1200, 700, (c) => {
    c.translate(600, 343)
    c.rotate(-0.08)
    c.transform(1, 0, -0.14, 1, 0, 0)
    c.lineJoin = 'round'
    c.lineCap = 'round'
    c.textAlign = 'center'
    c.font = '310px Titan'
    const words: [string, number, number][] = [
      [upper, -28, -25],
      [lower, 25, 219],
    ]
    if (lower === 'again') {
      c.font = '282px Titan'
      c.translate(0, -25)
      c.scale(0.89, 0.97)
      c.fillStyle = '#19234d'
      c.fillRect(-235, -56, 470, 91)
    }
    const ink = '#19234d'
    for (const [text, x, y] of words) {
      c.strokeStyle = ink
      c.lineWidth = 65
      c.strokeText(text, x - 9, y + 22)
      c.strokeText(text, x, y)
    }
    for (const [text, x, y] of words) {
      c.strokeStyle = ink
      c.lineWidth = 36
      c.strokeText(text, x, y)
      c.fillStyle = text === upper ? '#fffae7' : '#ffdd43'
      c.fillText(text, x, y)
    }
    star(c, -450, -140, 64, '#ffec93')
    star(c, -502, -57, 32, '#fff9dc')
    star(c, 404, -116, 78, '#fff7d5')
    star(c, 472, -218, 36, '#ffda32')
  })
}

export function pumpPrint() {
  return paint(256, 256, (c) => {
    c.strokeStyle = '#e53418'
    c.lineWidth = 21
    c.lineCap = c.lineJoin = 'round'
    for (let y of [125, 183]) {
      c.beginPath()
      c.moveTo(64, y)
      c.lineTo(128, y - 49)
      c.lineTo(192, y)
      c.stroke()
    }
  })
}

export function shade() {
  return paint(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128)
    for (const [t, a] of [
      [0, 1],
      [0.24, 0.85],
      [0.55, 0.45],
      [0.8, 0.1],
      [1, 0],
    ])
      g.addColorStop(t, 'rgba(255,255,255,' + a + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 256, 256)
  })
}

export function bubble() {
  return paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 5, 64, 64, 61)
    g.addColorStop(0, '#2ba3d500')
    g.addColorStop(0.63, '#7ae8ff0a')
    g.addColorStop(0.86, '#1386b679')
    g.addColorStop(0.94, '#ffffffdc')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
    c.strokeStyle = 'white'
    c.lineCap = 'round'
    c.lineWidth = 12
    c.beginPath()
    c.arc(62, 61, 42, 3.54, 4.52)
    c.stroke()
    c.lineWidth = 6
    c.beginPath()
    c.arc(65, 65, 41, 0.25, 1.3)
    c.stroke()
  })
}

// Large rectangular studio lights give curved plastic and acrylic crisp reflections.
export function studio(renderer: T.WebGLRenderer) {
  const env = paint(1024, 512, (c, w, h) => {
    c.fillStyle = '#363448'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#948167'
    c.fillRect(0, 330, w, 182)
    c.fillStyle = '#ffffff'
    for (const [x, y, width, height] of [
      [36, 35, 190, 130],
      [300, 100, 34, 170],
      [540, 40, 130, 100],
      [840, 95, 130, 120],
      [729, 180, 13, 135],
    ] as const)
      c.fillRect(x, y, width, height)
  })
  env.mapping = T.EquirectangularReflectionMapping
  const pmrem = new T.PMREMGenerator(renderer)
  const texture = pmrem.fromEquirectangular(env).texture
  pmrem.dispose()
  env.dispose()
  return texture
}

const vary = `
varying vec3 vPos;
varying vec3 vNormal;
varying vec3 vView;
varying vec2 vUV;
uniform float time;
uniform float night;
uniform sampler2D waterHeight;
uniform vec2 jets;
`
const vert =
  vary +
  `
void main(){
  vUV=uv;
  vPos=position;
  vNormal=normalMatrix*normal;
  vec4 p=modelViewMatrix*vec4(position,1.);
  vView=-p.xyz;
  gl_Position=projectionMatrix*p;
}`

// Animated bands are the light refracted by the top of the water onto the tank.
export function water(uniforms: Uniforms, wall = 0, rear = false) {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader: vert,
    fragmentShader:
      vary +
      `
  float wave(vec2 p,float t){
    return sin(p.x*3.1+t+sin(2.4*p.y+t*.79))+cos(p.y*3.2-.7*t+sin(p.x*2.7+t*.62));
  }
  void main(){
    vec2 p=vPos.xy;
    float t=time*.52;
    float y=vUV.y;
    float x=${rear ? '1.-vUV.x' : 'vUV.x'};
    ${rear ? 'p.x=-p.x;' : ''}
    float side=min(x,1.-x);
    float u=${wall ? (wall < 0 ? '0.' : '1.') : 'x'};
    float swell=(texture2D(waterHeight,vec2(u,.5)).r*255.-128.)/360.;
    float h=2.465+swell;
    float d=h-p.y;
    vec3 col=mix(vec3(.05,.69,.88),vec3(.62,.95,.97),pow(y,.85));
    p.x+=swell*.48*y*y;
    vec2 dx=vec2(p.x+1.94,p.x-1.94)+.088*sin(time*12.-p.y*7.);
    float plume=dot(jets,exp(-dx*dx*(9.-6.*y)));
    ${wall ? 'plume=0.;' : ''}
    col+=plume*vec3(.62,.44,.28)*(1.-y)*(.86+.14*sin(time*28.-p.y*12.));
    float light=p.x-.38*p.y+.05*sin(2.*p.y+t);
    col+=.045*(sin(light*3.+t)+.67*sin(light*5.-t)+.5*sin(light*11.3+t*.42))*smoothstep(-2.,2.,p.y);
    float a=wave(p*vec2(.78,1.42),t);
    float b=wave(p.yx*vec2(1.38,.8)+a*.35,-t*.77);
    float caustic=pow(max(0.,1.-abs(a+b*.44)*.55),6.);
    col+=vec3(.16,.095,.08)*caustic*(.35+.65*abs(2.*y-1.));
    col+=vec3(.065,.05,.01)*sin(2.*x+1.)+.022*b;
    // Focusing bands and shafts shift with the slope of the actual free surface.
    float slope=texture2D(waterHeight,vec2(u+.024,.5)).r-texture2D(waterHeight,vec2(u-.024,.5)).r;
    float beam=p.x-.46*p.y+.44*slope+.08*sin(p.x*3.+t);
    float shaft=.5+.5*cos(beam*6.4+sin(beam*3.4+t)+.34*sin(beam*15.+t));
    float glow=pow(shaft,5.)*y*y;
    float lace=pow(max(0.,1.-abs(b-.38*a)*.69),8.);
    col+=vec3(.105,.066,.045)*(glow+lace*.54);
    col=mix(col,vec3(.038,.044,.21)+vec3(.01,.45,.52)*pow(y,2.4)
      +vec3(.09,.016,.17)*(.5+.5*sin(light*1.35+t))+
      vec3(.06,.64,.79)*(.46*glow+.21*caustic+.14*lace+.64*plume)+
      vec3(.066,.14,.22)*shaft*y,night);
    col*=.78+.22*smoothstep(0.,.095,side);
    col*=.72+.28*smoothstep(.0,.11,y);
    col+=vec3(.25,.24,.13)*exp(-abs(side-.022)*135.);
    col+=vec3(.12,.2,.1)*exp(-abs(y-.026)*109.);
    if (d<0.) col=mix(vec3(.32,.68,.77),vec3(.88,.97,.95),smoothstep(0.,.20,-d))*(1.-.7*night);
    col+=vec3(.34,.26,.23)*exp(-abs(d-.013)*45.);
    col*=1.-.23*exp(-abs(d-.065)*25.);
    col*=.71+.29*smoothstep(.0,.05,1.-y);
    col+=night*vec3(.04,.31,.43)*exp(-abs(d)*7.);
    ${
      wall
        ? `col*=vec3(.69,.86,.92);
    col+=.13*pow(abs(sin(x*13.)),2.);
    col+=.24*exp(-abs(x-.89)*45.);`
        : ''
    }
    gl_FragColor=vec4(col,1.);
  }`,
  })
}

export function acrylic(uniforms: Uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader: vert,
    transparent: true,
    depthWrite: false,
    fragmentShader:
      vary +
      `
  uniform sampler2D behind;
  uniform vec4 region;
  uniform vec4 pulses[5];
  uniform float screenScale;
  void main(){
    vec3 n=normalize(vNormal);
    vec3 v=normalize(vView);
    vec3 r=reflect(-v,n);
    float f=pow(1.-abs(dot(n,v)),2.);
    float x=vPos.x;
    float y=vPos.y;
    bool front=abs(vPos.z)>.72;
    float side=front?3.43-abs(x):.915-abs(vPos.z);
    float d=max(.0,min(side,2.82-abs(y)));
    float edges=exp(-d*10.);
    // Moving softboxes reflected in the face. Keep the centre clear.
    float band=x-.34*y+.85*r.x;
    float refl=.11*smoothstep(-3.,-2.85,band)*(1.-smoothstep(-2.2,-2.14,band));
    refl+=.042*smoothstep(-1.97,-1.92,band)*(1.-smoothstep(-1.82,-1.78,band));
    refl+=.052*smoothstep(1.95,2.1,band);
    float spec=pow(max(0.,dot(r,normalize(vec3(-.62,.28,.82)))),65.);
    spec+=pow(max(0.,dot(r,normalize(vec3(.88,.15,.46)))),85.);
    spec+=.7*pow(max(0.,dot(r,normalize(vec3(.02,.85,.58)))),50.);
    float rim=exp(-abs(d-.105)*110.)+.65*exp(-abs(d-.155)*180.);
    spec+=.46*exp(-abs(x+3.19)*44.)*smoothstep(-2.,2.,y);
    spec+=.52*exp(-abs(x-3.23)*52.)*smoothstep(2.,4.,2.-y);
    vec2 uv=(gl_FragCoord.xy-region.xy)/region.zw;
    vec2 bend=vec2(0.);
    float shimmer=0.;
    for(int i=0;i<5;i++){
      vec4 pulse=pulses[i];
      if(pulse.z>=1.)continue;
      vec2 q=vec2(x,y+.985)-pulse.xy;
      float radius=length(q);
      float phase=radius-4.9*pulse.z;
      float strength=pulse.w*exp(-phase*phase*4.)*(1.-pulse.z)*(1.-pulse.z);
      float wave=sin(14.*phase);
      bend+=q/max(.1,radius)*wave*.084*strength;
      shimmer+=pow(max(0.,wave),3.)*strength;
    }
    float surface=(texture2D(waterHeight,vec2(x/6.62+.5,.5)).r*255.-128.)/360.;
    float level=exp(-abs(y-2.46-surface)*6.);
    bend.y+=.049*level*sin(time*2.+3.*x);
    bend.x*=sign(vPos.z);
    bend+=.11*n.xy*exp(-side*8.);
    bend+=.003*vec2(sin(4.*y+time),cos(3.*x-time*.91));
    // Separately sample the colour channels through the rounded acrylic edge.
    bend*=smoothstep(.0,.13,d);
    vec2 offset=screenScale/region.zw*bend;
    vec2 split=offset*(.014+.16*edges);
    vec4 sampleColor=texture2D(behind,uv+offset);
    vec3 col=vec3(texture2D(behind,uv+offset+split).r,sampleColor.g,texture2D(behind,uv+offset-split).b);
    col=mix(col,vec3(.05,.59,.79),edges*.44+f*.23);
    vec3 reflection=mix(vec3(1.),vec3(.54,.89,1.),night);
    float light=(.012+refl+f*.28+rim*.51+spec*.88+shimmer*.25)*(1.-night*.34);
    col=mix(col,reflection,min(1.,light));
    col+=.19*edges*vec3(.39,.84,1.);
    gl_FragColor=vec4(col,max(sampleColor.a,.32+light));
  }`,
  })
}
