import * as T from 'three'

// Copy only the area behind the tank. The transparent shell draws after the
// underwater objects and before the result lettering, so the latter stays sharp.
export function optics(renderer: T.WebGLRenderer, waterHeight: T.DataTexture) {
  const copy = new T.Vector2(),
    size = new T.Vector2()
  const pulses = Array.from({ length: 5 }, () => new T.Vector4(0, 0, 9, 0))
  const uniforms = {
    time: { value: 0 },
    waterHeight: { value: waterHeight },
    jets: { value: new T.Vector2() },
    night: { value: 0 },
    behind: { value: null as T.FramebufferTexture | null },
    region: { value: new T.Vector4() },
    pulses: { value: pulses },
    screenScale: { value: 1 },
  }
  let next = 0
  function ripple(x: number, y: number, strength = 1) {
    pulses[next++ % pulses.length].set(x, y, 0, strength)
  }
  function resize(scale: number) {
    renderer.getDrawingBufferSize(size)
    const px = scale * renderer.getPixelRatio()
    const w = Math.min(size.x, Math.ceil(px * 8.6))
    const h = Math.min(size.y, Math.ceil(px * 9.6))
    copy.set(Math.floor((size.x - w) / 2), Math.floor((size.y - h) / 2))
    const tex = new T.FramebufferTexture(w, h)
    tex.minFilter = tex.magFilter = T.LinearFilter
    uniforms.behind.value?.dispose()
    uniforms.behind.value = tex
    uniforms.region.value.set(copy.x, copy.y, w, h)
    uniforms.screenScale.value = px
  }
  function release() {
    uniforms.behind.value?.dispose()
    uniforms.behind.value = null
  }
  return {
    uniforms,
    resize,
    release,
    ripple,
    update(dt: number) {
      for (const p of pulses) p.z = Math.min(9, p.z + dt)
    },
    capture(this: void) {
      if (uniforms.behind.value) renderer.copyFramebufferToTexture(uniforms.behind.value, copy)
    },
  }
}

// Motes live at different depths and circulate faster in the pump jets.
export type Uniforms = ReturnType<typeof optics>['uniforms']
export function plankton(parent: T.Group, uniforms: Uniforms) {
  const count = 248
  const geometry = new T.BufferGeometry()
  const points = new Float32Array(count * 3)
  for (let i = 0; i < points.length; i++) points[i] = Math.random()
  geometry.setAttribute('position', new T.BufferAttribute(points, 3))
  const material = new T.ShaderMaterial({
    uniforms,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float time,night,screenScale;
      uniform vec2 jets;
      varying vec3 tint;
      void main(){
        float t=time*(.013+.018*position.z);
        vec3 p=vec3((position.x-.5)*6.13,-1.47+fract(position.y+t)*4.67,(position.z-.5)*1.45);
        float phase=position.x*178.+position.y*369.;
        p.x+=.145*sin(time*.95+phase+1.3*p.y);
        vec2 d=vec2(p.x-1.94,p.x+1.94);
        float wave=dot(jets.yx,exp(-d*d*3.));
        float twinkle=.5+.5*sin(phase+time*(1.4+position.z));
        tint=mix(vec3(.26,.86,1.),vec3(.86,.61,1.),position.y)*(.24+.76*twinkle)*(.14+.82*night+wave);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=max(1.,screenScale*(.009+.046*pow(twinkle,4.)+wave*.024));
      }`,
    fragmentShader: `
      varying vec3 tint;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float f=max(0.,1.-dot(q,q));
        gl_FragColor=vec4(tint,f*f);
      }`,
  })
  const dots = new T.Points(geometry, material)
  dots.frustumCulled = false
  dots.renderOrder = 3
  parent.add(dots)
}

// A shallow pool of moving light spilled from the tank onto the tabletop.
// The masks soften its boundaries and keep the keyboard legend clear.
export function spill(scene: T.Scene, uniforms: Uniforms) {
  const pool = new T.Mesh(
    new T.PlaneGeometry(17, 9),
    new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      uniforms,
      vertexShader: `
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform float time,night;
      uniform vec2 jets;
      varying vec2 p;
      void main(){
        vec2 q=vec2(abs(p.x)-3.4,p.y-.15);
        float mask=exp(-dot(q*q,vec2(.21,.5)));
        float flash=dot(jets,vec2(1.-step(0.,p.x),step(0.,p.x)));
        float t=time*.78;
        float a=sin(3.2*p.x+t+1.3*sin(3.*p.y+.6*t));
        float b=cos(4.6*p.y+.7*t+1.8*cos(2.2*p.x-t));
        float vein=pow(max(0.,1.-abs(a+b)*.68),6.);
        vec3 hue=mix(vec3(.33,.86,.75),vec3(.055,.49,1.),night);
        gl_FragColor=vec4(hue,mask*(.3+.7*vein)*(.24+.44*night+.37*flash));
      }`,
    }),
  )
  pool.position.set(0.35, -4.23, 0.25)
  pool.rotation.x = -Math.PI * 0.5
  scene.add(pool)
}

// Project a common moving light field across curved surfaces. This preserves
// the specular highlights of the plastic while the caustics sweep over it.
export function wetPlastic(material: T.MeshStandardMaterial, uniforms: Uniforms) {
  material.customProgramCacheKey = () => 'wetPlastic'
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.time
    shader.uniforms.uDark = uniforms.night
    shader.uniforms.uJets = uniforms.jets
    shader.vertexShader =
      'varying vec3 waterPoint;\n' +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nwaterPoint=(modelMatrix*vec4(transformed,1.)).xyz;',
      )
    shader.fragmentShader =
      'varying vec3 waterPoint; uniform float uTime,uDark; uniform vec2 uJets;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec2 wp=waterPoint.xy+.57*waterPoint.z;
        float wt=uTime*.82;
        float a=sin(wp.x*4.+sin(wp.y*4.4-wt)+wt);
        float b=sin(wp.y*5.7+cos(wp.x*5.-wt*.6)+wt*.65);
        float caustic=pow(max(0.,1.-abs(a+b)*.79),5.);
        float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
        vec2 dist=wp.x+vec2(1.94,-1.94);
        float lift=dot(uJets,exp(-dist*dist*2.));
        vec3 glint=mix(vec3(.42,.85,1.),vec3(.3,.72,1.),uDark);
        outgoingLight+=glint*(.095+uDark*.16)*caustic;
        outgoingLight+=glint*(.24*lift+.52*edge)*(.3+.7*uDark);
        #include <opaque_fragment>
      `,
      )
  }
  return material
}
