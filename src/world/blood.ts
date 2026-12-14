import { mobile } from '../game/profile'
import * as T from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { paint, type Palette } from './craft'
import { water, wardCenter, wardDepth, portal, platforms, solidBlocks } from '../game/wardPlan'

import type { Ripple } from '../game/drowner'
const count = mobile ? 8 : 14
const vertexShader = `
uniform mat4 textureMatrix;
uniform float t;
varying vec4 mirror;
varying vec3 world;
void main(){
  vec3 p=position;
  p.z+=.009*sin(p.x*3.+p.y*2.+t*1.45)+.004*sin(p.y*7.-p.x+t*2.);
  world=(modelMatrix*vec4(p,1.)).xyz;
  mirror=textureMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const fragmentShader = `
uniform sampler2D tDiffuse, normalTex, shore;
uniform float t,muted,quick;
uniform vec4 waves[${count}];
varying vec4 mirror;
varying vec3 world;
void main(){
  vec2 p=world.xz;
  vec2 shoreUV=vec2(.5+p.x/27.,1.-(p.y-(${portal.toFixed(1)}))/${wardDepth.toFixed(1)});
  float edge=texture2D(shore,shoreUV).r;
  vec3 grain=texture2D(normalTex,p*.32+vec2(.029,-.016)*t).rgb-.5;
  vec3 wind=texture2D(normalTex,p.yx*.74+vec2(-.016,.019)*t).rgb-.5;
  vec2 shift=grain.xy*.45+wind.xy*.32+.031*sin(p.yx*6.+t+grain.xy*7.)+.015*cos(p*15.-t*2.);
  float crest=0.;
  for(int i=0;i<${count};i++){
    vec4 a=waves[i];
    vec2 rel=p-a.xy;
    float r=length(rel);
    float dx=r-a.z*1.61+grain.x*.095+.018*sin(p.x*4.+p.y*9.);
    float strength=a.w*max(0.,1.-a.z*.59)*smoothstep(-.96,-.22,dx)*(1.-smoothstep(0.,.15,dx));
    float arc=sin(dx*29.)*strength;
    shift+=.19*arc*rel/max(.01,r);
    crest+=max(0.,arc)*.065;
  }
  float dist=distance(cameraPosition,world);
  vec3 v=normalize(cameraPosition-world);
  vec3 n=normalize(vec3(shift.x,1.,shift.y));
  float fres=pow(1.-max(dot(n,v),0.),3.);
  vec2 uv=mirror.xy/mirror.w+shift*vec2(.064,.11);
  vec3 reflection=quick>.5
    ? vec3(.045,.071,.082)*(.76+.42*sin(p.x*2.+shift.y*8.)+.23*cos(p.y*1.7+shift.x*7.))
    : texture2D(tDiffuse,clamp(uv,.001,.999)).rgb;
  float swirl=.5+.29*sin(p.x*1.67+grain.x*7.+p.y+.42*t)+.16*sin(p.y*.54-p.x*.8);
  vec3 red=mix(vec3(.016,.0015,.001),vec3(.082,.009,.004),swirl);
  vec3 base=mix(red,vec3(${mobile ? '.018,.036,.039' : '.038,.027,.016'}),muted);
  vec3 col=base*(.43+.52*edge)+reflection*(.25+.54*fres)*(.57+.43*edge);
  col+=vec3(${mobile ? '.21,.31,.34' : '.34,.21,.14'})*crest+vec3(.074,.034,.012)*smoothstep(.07,.26,length(shift));
  col=mix(col,vec3(.016,.028,.03),smoothstep(9.,32.,dist)*.92);
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
export class Blood {
  plane: Reflector
  rings = Array.from({ length: count }, () => new T.Vector4(0, 0, 0, 0))
  spray = new T.InstancedMesh(
    new T.SphereGeometry(1, 5, 4),
    new T.MeshStandardMaterial({ color: mobile ? 0x608386 : 0x873222, roughness: 0.19 }),
    count * 18,
  )
  constructor(scene: T.Scene, m: Palette) {
    const plane = (this.plane = new Reflector(new T.PlaneGeometry(27, wardDepth, mobile ? 74 : 148, mobile ? 146 : 292), {
      textureWidth: 640,
      textureHeight: 384,
      multisample: 0,
      clipBias: 0.003,
    }))
    plane.rotation.x = -Math.PI / 2
    plane.position.set(0,water,wardCenter)
    const map = paint(810, 30*wardDepth, (ctx, w, h) => {
      ctx.fillStyle = 'white'
      ctx.fillRect(0, 0, w, h)
      ctx.translate(w / 2, -portal*30)
      ctx.scale(30, 30)
      ctx.shadowBlur = 14
      ctx.shadowColor = '#000'
      ctx.fillStyle = '#777'
      for (const p of [...platforms, ...solidBlocks]) {
        ctx.fillRect(p.x - p.w * 0.48, p.z - p.d * 0.48, p.w * 0.96, p.d * 0.96)
      }
      ctx.lineWidth = 0.46
      ctx.strokeStyle = '#333'
      ctx.strokeRect(-13.5, portal, 27, wardDepth)
    })
    const reflect = plane.onBeforeRender.bind(plane)
    plane.onBeforeRender = (...args) => {
      const [renderer] = args
      if (mat.uniforms.quick.value) return
      if (!renderer.extensions.has('EXT_color_buffer_float'))
        plane.getRenderTarget().texture.type = T.UnsignedByteType
      reflect(...args)
    }
    const mat = plane.material as T.ShaderMaterial
    mat.vertexShader = vertexShader
    mat.fragmentShader = fragmentShader
    Object.assign(mat.uniforms, {
      t: { value: 0 },
      muted: { value: 0 },
      quick: { value: 0 },
      waves: { value: this.rings },
      normalTex: { value: m.floor.normalMap },
      shore: { value: map },
    })
    this.spray.frustumCulled = false
    scene.add(plane, this.spray)
  }
  update(t: number, waves: Ripple[], low: boolean, quality: number) {
    const mat = this.plane.material as T.ShaderMaterial
    mat.uniforms.quick.value = +(mobile && quality === 0)
    mat.uniforms.t.value = t
    mat.uniforms.muted.value = +low
    const size = [320, 576, 864][quality]
    this.plane.getRenderTarget().setSize(size, Math.round(size * 0.6))
    let j = 0
    const temp = new T.Object3D()
    for (let i = 0; i < count; i++) {
      const w = waves[waves.length - 1 - i]
      const age = w ? t - w.at : 10
      if (!w || age > 1.72) {
        this.rings[i].w = 0
        continue
      }
      this.rings[i].set(w.x, w.z, age, w.power)
      if (w.power < 0.48 || age > 0.52) continue
      for (let k = 0; k < 18; k++) {
        const a = k * 2.4 + w.at * 7,
          d = 0.1 + age * (1.12 + 0.36 * Math.cos(k * 14.2))
        const y = age * ((1.66 + 0.91 * Math.sin(k * 4.51)) * Math.min(1.23, w.power) - 5.4 * age)
        if (y < 0) continue
        temp.position.set(w.x + d * Math.cos(a), water + y, w.z + d * Math.sin(a))
        temp.scale.set(0.013, 0.017 + 0.037 * Math.abs(Math.cos(k)), 0.011)
        temp.rotation.set(0.52 * Math.sin(a), 0, 0.52 * Math.cos(a))
        temp.updateMatrix()
        this.spray.setMatrixAt(j++, temp.matrix)
      }
    }
    this.spray.count = j
    if (j) this.spray.instanceMatrix.needsUpdate = true
  }
}
