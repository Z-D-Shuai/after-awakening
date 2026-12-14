import * as T from 'three'
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js'
import { clamp, smooth } from '../game/config'
import type { Hospital } from '../game/hospital'
import type { Mirror } from '../game/mirror'
import type { Prison } from '../game/prison'

// Single HDR pass. Limit the blur kernel to awakenings and the final fall.
export class Film {
  target = new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType, depthBuffer: true })
  uniforms = {
    base: { value: this.target.texture },
    pixel: { value: new T.Vector2() },
    blur: { value: 0 },
    stamp: { value: 0 },
    hurt: { value: 0 },
    isHome: { value: 0 },
  }
  screen = new FullScreenQuad(
    new T.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: `varying vec2 p;
   void main(){ p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform sampler2D base;
   uniform vec2 pixel;
   uniform float blur,stamp,hurt,isHome;
   varying vec2 p;
   float grain(vec2 xy){
     vec3 a=fract(vec3(xy.xyx)*vec3(.1031,.103,.0973));
     a+=dot(a,a.yxz+33.33);
     return fract((a.x+a.y)*a.z);
   }
   void main(){
     vec2 v=2.*p-1.;
     float r=dot(v,v);
     vec3 c=texture2D(base,p).rgb;
     vec3 glow=vec3(0.);
     vec3 smear=vec3(0.);
     for(int i=0;i<12;i++){
       float n=float(i);
       vec2 dir=vec2(cos(n*2.4),sin(n*2.4))*(.1+.09*n);
       vec3 q=texture2D(base,p+dir*pixel*vec2(26.,16.)).rgb;
       glow+=max(q-.62,vec3(0.));
       if(blur>.005)smear+=texture2D(base,p+dir*pixel*(blur*19.)).rgb;
     }
     c=mix(c,smear/12.,smoothstep(.0,.7,blur));
     c+=min(glow/12.,vec3(.54))*.115;
     c*=1.-smoothstep(.09,2.22,r)*(.51+.24*isHome);
     float val=dot(c,vec3(.255,.674,.071));
     c=mix(vec3(val),c,.78);
     c*=mix(vec3(.78,.975,1.07),vec3(1.04,.98,.925),smoothstep(.0001,.61,val));
     c+=vec3(.0016,.0025,.0027);
     c=mix(c,c*vec3(.46,.18,.16)+vec3(.107,.001,.0),smoothstep(.09,1.95,r)*hurt);
     gl_FragColor=vec4(c,1.);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     gl_FragColor.rgb+=(grain(gl_FragCoord.xy+stamp)-.5)*.022;
   }`,
      depthTest: false,
      depthWrite: false,
    }),
  )
  resize(w: number, h: number, quality: number) {
    this.target.samples = quality === 2 ? 4 : quality === 1 ? 2 : 0
    this.target.setSize(w, h)
    this.uniforms.pixel.value.set(1 / w, 1 / h)
  }
  draw(
    r: T.WebGLRenderer,
    world: T.Scene,
    camera: T.Camera,
    g: Prison | Hospital | Mirror,
    menu: boolean,
    t: number,
  ) {
    const u = this.uniforms,
      st = g.stage
    u.blur.value = menu
      ? 0
      : st === 'infusion'
        ? 1 - smooth((g.time - 0.9) / 2.3)
        : st === 'rescue'
          ? 0.87 * smooth((g.time - 4.14) / 2.54)
          : st === 'stir'
            ? 1 - smooth(g.time / 2.6)
            : st === 'wake'
              ? 1 - smooth((g.time - 0.9) / 2.73)
              : st === 'death'
                ? smooth(g.time / 1.58)
                : st === 'trap'
                  ? smooth((g.time - 5.44) / 2.56)
                  : 0
    u.stamp.value = Math.floor(t * 23) % 163
    u.hurt.value =
      menu || g.settings.lowBlood
        ? 0
        : clamp(g.impact * 0.42 + (st === 'death' || (st === 'trap' && g.time > 5) ? 0.86 : 0))
    u.isHome.value = menu ? 1 : 0
    r.setRenderTarget(this.target)
    r.render(world, camera)
    r.setRenderTarget(null)
    this.screen.render(r)
  }
}
