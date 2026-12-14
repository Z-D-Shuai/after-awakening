import { mobile } from '../game/profile'
import * as T from 'three'
import type { Palette } from '../world/craft'

// Retain the source UVs, tangent-space normals and roughness. Add grime in
// rest coordinates so it stays on the fabric and skin as the limbs flex.
export function costume(mesh: T.SkinnedMesh, m: Palette, tint: number, patient: boolean) {
  const mat = (mesh.material as T.MeshStandardMaterial).clone()
  const skin = patient && !!mat.map
  const cloth = patient && !skin
  if (mobile && !patient) {
    // Keep only the silhouettes and material grain on the figures.
    mat.map = mat.normalMap = mat.roughnessMap = mat.metalnessMap = null
    mat.color.setHex(0x626e6b)
  }
  mat.color.multiply(new T.Color(tint))
  mat.vertexColors = (!mobile || patient) && !!mesh.geometry.attributes.color
  mat.metalness = 0
  mat.roughness = skin ? 0.6 : cloth ? 0.85 : 0.91
  if (cloth) {
    mat.bumpMap = m.old.roughnessMap
    mat.bumpScale = 0.011
  }
  if (skin) {
    mat.bumpMap = mat.map
    mat.bumpScale = 0.0016
    mat.map!.anisotropy = 4
  }
  mat.customProgramCacheKey = () => 'ward/' + (skin ? 'skin' : cloth ? 'uniform' : 'infected')
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.ageMap = { value: m.rust.roughnessMap }
    shader.uniforms.wearMap = { value: m.block.roughnessMap }
    shader.vertexShader =
      'varying vec3 rest;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrest=position;')
    shader.fragmentShader =
      'uniform sampler2D ageMap,wearMap; varying vec3 rest;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        vec2 xy=rest.xy+rest.z*vec2(.66,-.81);
        float grain=texture2D(wearMap,xy*3.42).g;
        float chip=texture2D(ageMap,xy*1.56).g;
        float smear=texture2D(ageMap,xy*vec2(2.9,1.13)+.03*grain).g;
        float marks = smoothstep(.19,.49,1.-.48*chip-.52*smear);
        ${
          cloth
            ? `float pleat=sin(rest.y*116.+sin(rest.x*29.+rest.y*19.)*2.+rest.x*38.);
        float fold=sin(rest.y*55.-rest.x*13.+sin(rest.x*22.)*.95+grain*2.);
        float weave=cos(rest.x*1670.)*sin(rest.y*1350.);
        diffuseColor.rgb*=.85+.068*pleat+.07*weave+.11*fold+.063*sin(rest.x*900.+rest.y*720.);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.18,.21,.22),smoothstep(.64,.94,grain));`
            : ''
        }
        float factor = ${skin ? '.53' : cloth ? '.73' : '1.'};
        diffuseColor.rgb*=mix(vec3(1.),vec3(${mobile ? '.33,.34,.31' : '.46,.135,.077'}),marks*factor);
        diffuseColor.rgb*=clamp(.46+.76*grain+.17*chip,.68,1.25);
        ${
          patient
            ? ''
            : `
          float luma=dot(diffuseColor.rgb,vec3(.21,.715,.075));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(luma),.31);
          diffuseColor.rgb*=vec3(1.03,1.,.984);`
        }
      `,
      )
  }
  mesh.material = mat
}
