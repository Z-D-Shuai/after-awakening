import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
const read = (name) => readFileSync(name, 'utf8')
const models = 'https://github.com/makehumancommunity/makehuman/'
const materials = JSON.parse(read('assets_source/materials.json'))
const audio = JSON.parse(read('assets_source/audio.json'))
const body = ['3dobjs/base.obj', 'rigs/default.mhskel', 'rigs/default_weights.mhw'].map((n, i) => ({
  file: ['base.obj', 'rig.json', 'weights.json'][i],
  author: 'Data Collection AB, Joel Palmius, Jonas Hauquier / MakeHuman Community',
  url: models + 'blob/master/makehuman/data/' + n,
  license: 'CC0',
  date: '2026-12-14',
  changes: '体型与服饰重建、绑定精简、顶点着色、导出 GLB',
}))
const archive = 'assets_source/ward/'
const license = 'CC0'
const skin = {
  file: archive + 'middleage_lightskinned_male_diffuse2.png',
  author: body[0].author,
  license,
  url: 'https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip',
  original: 'skins/middleage_asian_male',
  evidence: archive + 'middleage_asian_male.mhmat',
}
const modelsByFile = {}
const hash = (path) => createHash('sha256').update(readFileSync(path)).digest('hex')
for (const [name, slug] of Object.entries({
  Host: 'realistic-zombie-man',
  Orderly: 'zombie-office-worker',
  Veil: 'zombie-woman-character',
  Warden: 'scary-monster-creature',
  'hospital-patient-monitor': 'hospital-patient-monitor',
  'adjustable-hospital-bed': 'adjustable-hospital-bed',
  'hospital-privacy-screen': 'hospital-privacy-screen',
})) {
  const modified = name !== slug
  const original = archive + slug + '.glb'
  modelsByFile[name + '.glb'] = {
    author: 'Mint',
    license,
    original,
    sourceHash: hash(original),
    url: 'https://mint.gg/free-3d-models/' + slug,
    modified,
    credit: false,
    use: modified ? '感染者或变异者 · ' + name : '转运室与牢房',
    creator: modified ? 'scripts/ward.py' : 'scripts/ward_props.py',
    sourceProject: modified ? 'assets_source/Ward.blend' : undefined,
    changes: modified ? '适配比例、重新绑定、污渍顶点色、程序化动作及束具' : '原始 GLB，游戏内实例化与调色',
  }
}
for (const [slug, use] of Object.entries({
  'iv-fluid-bag': '吊袋与输液软管',
  'iv-infusion-pump': '床旁输液泵',
  'oxygen-mask-with-tube': '复苏面罩、扣件与手持演出',
  'metal-medicine-cabinet': '药品柜',
  'surgical-operating-light': '复苏室无影灯',
  'hospital-waiting-room-chairs': '候诊区座椅',
  'hospital-gurney-stretcher': '转运推床',
  'hospital-bedside-cabinet': '床头柜与护士站',
})) {
  const file = slug + '.glb'
  const original = archive + file
  const sourceHash = hash(original)
  if (sourceHash !== hash('public/assets/' + file)) throw Error('模型原件不一致 ' + file)
  modelsByFile[file] = {
    author: 'Mint',
    license,
    original,
    sourceHash,
    use,
    modified: false,
    credit: false,
    url: 'https://mint.gg/free-3d-models/' + slug,
    changes:
      slug === 'oxygen-mask-with-tube'
        ? '原件保留，运行时截取面罩并调整透明度，使用随手部运动的管线'
        : '原件保留，运行时适配尺寸、色彩和摆放',
  }
}
for (const name of ['wheelchair_01', 'industrial_wall_lamp', 'tool_cart', 'medical_box']) {
  const meta = JSON.parse(read(archive + name + '.json'))
  modelsByFile[name + '.glb'] = {
    author: meta.authors.join(', '),
    license,
    credit: false,
    modified: true,
    url: 'https://polyhaven.com/a/' + name,
    original: archive + name + '.json',
    use: '监牢与转运室',
    creator: 'scripts/ward_props.py',
    changes: '校验原件并合并为 GLB。壁灯玻璃改用透明材质。',
  }
}
const titleArt = {}
for (const [file, model] of Object.entries({
  'ambush.jpg': 'Orderly',
  'ambush-warden.jpg': 'Warden',
  'ambush-veil.jpg': 'Veil',
  'ambush-clinger.jpg': 'Host',
})) {
  const original = 'public/assets/' + model + '.glb'
  titleArt[file] = {
    author: 'Mint',
    license,
    original,
    sourceHash: hash(original),
    creator: 'scripts/render-ambush.mjs',
    use: '按键检查失误时出现的怪物 · ' + (model === 'Host' ? '镜中附身者' : model),
    changes: '骨骼动作、灯光与透视摄影，预渲染 16 帧',
    credit: false,
  }
}
for (const [key, use] of Object.entries({ portrait: '三章首页群像', corridor: '入场检查走廊' })) {
  const original = 'assets_source/title/' + key + '.png'
  titleArt[key + '.jpg'] = {
    creator: 'OpenAI ImageGen',
    use,
    original,
    sourceHash: hash(original),
    sources:
      key === 'portrait'
        ? ['artifacts/ward/cast.png', 'artifacts/mirror/chrome/24-clinger.jpg']
        : ['assets_source/title/portrait.png'],
    license: '本项目生成插画，角色参考来自项目自有实机画面与清单中的 CC0 模型',
    changes: 'JPEG 编码',
    credit: false,
  }
}
const credits = [
  '醒来之后   /   AFTER AWAKENING',
  '第一章　感染监牢　／　第二章　血水医院　／　第三章　镜中异影',
  '',
  '游戏原案与玩法设计　项目作者',
  '三章群像与入场走廊插画　OpenAI ImageGen（参考本项目角色与实机画面）',
  '程序、关卡搭建、角色改造、程序动画及音效合成　Codex',
  '',
  '模型基础　MakeHuman Community (CC0 1.0)',
  'Data Collection AB, Joel Palmius, Jonas Hauquier',
  ...body.map((d) => d.url),
  models + 'blob/master/LICENSE.md',
  '第一人称皮肤 · ' + skin.original + ' · ' + skin.url,
  '模型与转运间道具 (CC0 1.0) · 在游戏中重新绑定、调整材质与比例',
  ...Object.entries(modelsByFile).map(([file, a]) => file + ' · ' + a.author + ' · ' + a.url),
  '',
  '环境 PBR 材质　Poly Haven (CC0 1.0)',
  ...materials.map((m) => m.name + ' · ' + m.author.join(', ') + ' · ' + m.source),
  'https://polyhaven.com/license',
  'https://creativecommons.org/publicdomain/zero/1.0/',
  '',
  'Horror Sound Library · Little Robot Sound Factory',
  'www.littlerobotsoundfactory.com',
  'https://opengameart.org/content/horror-sound-effects-library',
  'CC BY 3.0 · https://creativecommons.org/licenses/by/3.0/',
  'Selected MP3 files are distributed as supplied. The game adds live mixing, spatialization and pitch changes.',
  'Horror Hit Soundpack 1 · psychhead_ (CC0 1.0) · https://opengameart.org/content/horror-hit-soundpack-1',
  'Monster Sound Effects Pack · Ogrebane (CC0 1.0)',
  'https://opengameart.org/content/monster-sound-effects-pack',
  '100 CC0 SFX #2 · rubberduck · https://opengameart.org/content/100-cc0-sfx-2',
  'Mechanical Sounds · Brian MacIntosh (BMacZero) · CC0 · https://opengameart.org/content/mechanical-sounds',
  'Dark Cavern Ambient · Paul Wortmann · CC0 · https://opengameart.org/content/dark-cavern-ambient',
  '',
  ...Object.entries(audio).map(([name, a]) => name + ' — ' + a.original),
  '',
  'Three.js including bundled examples',
  read('node_modules/three/LICENSE'),
].join('\n')
writeFileSync('public/credits.txt', credits)
const inventory = readdirSync('public/assets')
  .sort()
  .map((file) => {
    const data = readFileSync('public/assets/' + file),
      sha256 = createHash('sha256').update(data).digest('hex')
    const item = materials.find((m) => file.startsWith(m.file) && file === m.file + file.slice(-5))
    const origin = audio[file]
      ? { ...audio[file], use: '空间音效及环境混音', credit: audio[file].license !== 'CC0' }
      : item
        ? {
            ...item,
            file: undefined,
            maps: undefined,
            original: item.maps[file.at(-5)],
            modified: false,
            use: '监牢、转运间、血水医院与镜厅',
            credit: false,
          }
        : file === 'Patient.glb'
          ? {
              sources: [...body, skin],
              modified: true,
              use: file.slice(0, -4),
              sourceProject: 'assets_source/Ward.blend',
              creator: 'scripts/ward.py (base: assets_source/Isolation.blend)',
              credit: false,
            }
          : (modelsByFile[file] ?? titleArt[file])
    if (!origin) throw Error(file)
    return { file: 'public/assets/' + file, bytes: data.length, sha256, origin, status: '许可与出处已核对' }
  })
writeFileSync(
  'docs/ASSET_MANIFEST.json',
  JSON.stringify(
    {
      date: '2026-12-14',
      scope: 'C1 C2 C3',
      inventory,
      generated: [
        'scripts/render-ambush.mjs 渲染四个入场近景，附身者使用第三章的孤眼印记。按键页四段短音效取自 Ogrebane 的 snarl.wav、growl.wav，rubberduck 的 clang.ogg、wet1.ogg、wet2.ogg、scrape.ogg 和 psychhead_ 的 hitTurn.wav，均为 CC0。截取、变调、倒放、混音并淡出。',
        '临床场景自制监护屏和波形、病历、隔帘、接线及环境演出。8 件 Mint 医疗模型的原件、许可与散列见 inventory。',
        '第三章复用本地 Patient、Host、材质和音源。src/actors/clinger.ts 制作绷带、附身姿势、变形与脱离动画。src/world/silver.ts 使用 Three.js Reflector（MIT）。src/world/votive.ts 自制镜框、烛台、建筑和痕迹。src/game/mirrorPlan.ts 原创九枚印记，src/audio/sound.ts 合成烛芯声音。',
        '第二章复用第一章 GLB、PBR、录音与其原许可。Patient 用于主角，Host 和 Orderly 用于漂浮遗体，Veil 改作水中感染者，Warden 再次登场。',
        'src/world/infirmary.ts、bays.ts、airlock.ts 自制医疗连接、柜台、病床附件、隔离门、演出道具及绘制标牌。src/actors/bedside.ts、wardCast.ts 程序化动作。',
        'src/world/blood.ts 自制水面与波纹着色器、粒子，调用 Three.js Reflector（MIT）。src/audio/sound.ts 合成监测仪与浪花声。',
        'src/world/craft.ts、prison.ts、ward.ts、interlock.ts、src/ui/relay.ts 程序化结构、道具、标牌、污渍、水渍、灯光与贴花。依赖 Three.js 和系统字体，不分发字体。',
        'src/actors/ 服饰附件、道具、步态、手部约束与演出。依赖上述 GLB。',
        'src/audio/sound.ts 素材混音、冲撞低频、铁链共振、马达与耳鸣合成。',
        'src/world/film.ts 自行编写调色与景深效果。Three.js MIT，详见 public/credits.txt。',
      ],
    },
    null,
    2,
  ),
)
console.log(inventory.length + ' assets checked')
