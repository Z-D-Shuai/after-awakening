import * as T from 'three'
import { interlock, initialTiles } from '../game/pace'
import { B, smooth } from '../game/config'
import type { Prison } from '../game/prison'
import { drawBoard } from '../ui/relay'
import { Kit, basic, solid, label, PI, type Palette } from './craft'

function enamel(text: string, sub: string, bg: string, color: string) {
  const face = label(text, sub, bg, color)
  return new T.MeshBasicMaterial({ map: face.map, transparent: true, color: 0xd3d0bd, depthWrite: false })
}

export class Interlock {
  bars: T.Group
  lever: T.Group
  keyring: T.Group
  brass: T.Group
  keyLamp = basic(0xff993c)
  relayLamp = basic(0xff9141)
  board = document.createElement('canvas')
  map = new T.CanvasTexture(this.board)
  last = ''
  constructor(scene: T.Scene, m: Palette) {
    const ochre = solid(0xb78129, 0.76, 0.29)
    const brass = solid(0xcb9d53, 0.38, 0.69)
    const green = basic(0x89deb1)
    // Allocate the board at its final size before its first GPU upload, even from the title screen.
    drawBoard(this.board, initialTiles, -1, false)
    this.map.colorSpace = T.SRGBColorSpace
    this.map.anisotropy = 4
    const k = new Kit()
    // The grille retracts into the lintel above the first pair of cells.
    const z = interlock.gate
    for (const s of [-1, 1]) {
      k.box(m.rust, s * 1.298, 1.37, z, 0.118, 2.78, 0.19)
      k.box(m.bar, s * 1.21, 1.37, z, 0.056, 2.78, 0.08)
      for (let i = 0; i < 6; i++) k.rod(m.steel, s * 1.29, 0.18 + i * 0.44, z - 0.112, 0.023, 0.04, 'z', 6)
      k.box(m.iron, s * 1.24, 2.43, z, 0.094, 0.34, 0.35)
    }
    k.box(m.bar, 0, 2.704, z, 2.67, 0.279, 0.275)
    k.sign(m.hazard, 0, 2.68, z - 0.142, 2.37, 0.109, PI)
    k.box(m.steel, 0, 0.013, z, 2.52, 0.021, 0.142)
    const moving = new Kit()
    for (let i = -7; i <= 7; i++) moving.rod(m.bar, i * 0.156, 1.31, 0, 0.024, 2.58)
    for (const h of [0.08, 0.95, 1.94, 2.54]) {
      moving.box(m.rust, 0, h, 0, 2.48, 0.083, 0.099)
      for (let i = -3; i <= 3; i++) moving.rod(m.iron, i * 0.312, h, -0.052, 0.018, 0.016, 'z', 6)
    }
    moving.box(m.iron, 0, 1.55, -0.041, 1.06, 0.354, 0.07)
    moving.sign(
      enamel('联 动 内 栅', 'A 闸闭锁后开放   /   INTERLOCK', '#442b20', '#f5d6a0'),
      0,
      1.55,
      -0.081,
      1.008,
      0.313,
      PI,
    )
    moving.rod(m.red, 0, 1.825, -0.065, 0.036, 0.07, 'z')
    this.bars = moving.done(scene)
    this.bars.position.z = z
    k.box(m.black, 0, 2.534, 0.184, 0.93, 0.218, 0.069)
    k.sign(enamel('↑  安全出口', 'EXIT     /     A', '#13523f', '#c2f9ce'), 0, 2.535, 0.224, 0.91, 0.205)
    // Cast lock box with a hinged insulated handle and a retained key.
    const box = new Kit()
    box.box(m.black, 0, 0, 0, 0.58, 0.84, 0.171)
    box.box(ochre, 0, 0, 0.073, 0.551, 0.806, 0.09)
    box.box(m.bar, 0, 0.009, 0.122, 0.463, 0.443, 0.04)
    box.box(m.black, 0, 0, 0.146, 0.227, 0.38, 0.026)
    box.sign(enamel('应 急 开 闸', 'A    /    MANUAL', '#271d13', '#ffcb73'), 0, 0.305, 0.125, 0.447, 0.132)
    box.sign(m.grime, 0, -0.06, 0.154, 0.493, 0.645)
    box.rod(brass, 0, -0.296, 0.13, 0.067, 0.067, 'z', 16)
    box.box(m.black, 0, -0.296, 0.168, 0.013, 0.066, 0.01)
    box.rod(this.keyLamp, -0.18, -0.292, 0.136, 0.031, 0.051, 'z')
    for (const side of [-1, 1]) {
      for (const h of [-0.36, 0.36]) box.rod(m.steel, side * 0.244, h, 0.125, 0.013, 0.025, 'z', 6)
      box.rod(m.iron, side * 0.157, 0, 0.176, 0.075, 0.05, 'x')
    }
    const mount = box.done(scene)
    mount.position.set(1.223, 1.53, interlock.lever)
    mount.rotation.y = -PI / 2
    const handle = new Kit()
    for (const x of [-0.13, 0.13]) handle.rod(brass, x, 0.112, 0, 0.024, 0.237)
    handle.rod(m.rust, 0, 0.217, 0, 0.039, 0.309, 'x')
    handle.rod(ochre, 0, 0.217, 0, 0.041, 0.199, 'x')
    this.lever = handle.done(mount)
    this.lever.position.z = 0.178
    const token = new Kit()
    token.ring(brass, 0, -0.296, 0.236, 0.038, 0.009, PI / 2)
    token.rod(brass, 0, -0.296, 0.202, 0.012, 0.08, 'z')
    this.brass = token.done(mount)
    // The actual tag and sheet are placed on the first trolley.
    const tag = new Kit()
    tag.box(ochre, 0, 0, 0, 0.098, 0.006, 0.159)
    tag.flat(enamel('A', '', '#af772b', '#211600'), 0, 0, 0.079, 0.101, PI, 0.005)
    tag.ring(brass, 0, 0.01, -0.102, 0.041, 0.007, 0, PI / 2)
    tag.box(brass, 0, 0.01, -0.18, 0.018, 0.013, 0.088)
    tag.box(brass, 0.011, 0.01, -0.211, 0.029, 0.013, 0.023)
    this.keyring = tag.done(scene)
    this.keyring.position.set(-1.058, 1.091, 8.573)
    this.keyring.rotation.y = 0.45
    k.sign(enamel('夜班交接', 'NIGHT SHIFT', '#392a19', '#f3cb82'), -1.23, 1.272, 9.117, 0.487, 0.143, PI)
    k.box(m.bar, -1.23, 1.276, 9.131, 0.51, 0.179, 0.022)
    for (const x of [-1.427, -1.033]) k.rod(m.steel, x, 1.116, 9.14, 0.011, 0.233)
    // The board uses the same contact drawing in the room and in close-up.
    const cabinet = new Kit()
    cabinet.box(m.black, 0, 0, 0, 0.95, 1.09, 0.183)
    cabinet.box(m.rust, 0, 0, 0.09, 0.926, 1.064, 0.064)
    cabinet.sign(new T.MeshBasicMaterial({ map: this.map, color: 0xc5bca9 }), 0, -0.052, 0.126, 0.879, 0.879)
    cabinet.sign(enamel('转 运 闸    B', '', '#382917', '#ffdb87'), -0.06, 0.463, 0.126, 0.62, 0.115)
    cabinet.rod(this.relayLamp, 0.35, 0.46, 0.13, 0.037, 0.045, 'z')
    const panel = cabinet.done(scene)
    panel.position.set(1.192, 1.605, interlock.relay)
    panel.rotation.y = -PI / 2
    k.pipe(
      ochre,
      0.023,
      [
        [1.125, 2.02, 22.91],
        [1.125, 2.32, 23.02],
        [1.125, 2.35, 23.64],
        [1.125, 2.35, 28],
        [1.125, 2.35, 37.98],
        [1.125, 2.21, 38.47],
        [1.19, 1.64, 38.5],
      ],
      52,
    )
    for (const p of [24, 26, 28, 30, 32, 34, 36, 38]) k.rod(m.iron, 1.125, 2.35, p, 0.034, 0.082, 'z')
    for (const p of [17.56, 19.62, 21.64]) {
      k.flat(enamel('B   ↑', '', '#413822', '#dbb664'), 0.734, p, 0.47, 0.2, PI, 0.017)
    }
    k.sign(enamel('←   006    配 电 盘', '', '#48341e', '#f2d496'), 1.264, 1.55, 37.49, 0.75, 0.166, -PI / 2)
    k.rod(this.relayLamp, 1.122, 1.63, B - 0.504, 0.045, 0.058, 'z')
    // A backlight and bars produce a readable silhouette beyond A.
    for (let n = -8; n <= 8; n++) k.rod(m.rust, 0.195 * n, 1.6, -6.19, 0.022, 3.24)
    k.box(m.bar, 0, 2.44, -6.01, 2.36, 0.22, 0.23)
    k.box(m.fluor, 0, 2.428, -5.88, 1.92, 0.075, 0.037)
    k.box(green, 0, 2.33, 0.189, 0.087, 0.011, 0.025)
    k.done(scene)
  }
  update(g: Prison, menu: boolean, cz: number) {
    this.bars.visible = !menu && g.gateLift < 1
    this.bars.position.y = g.gateLift * 2.87
    this.keyring.visible = !g.data.keyStage
    this.brass.visible = g.data.keyStage === 2
    this.lever.rotation.x = 0.42 + (this.brass.visible ? 2.28 * smooth((g.age - g.leverAt) / 0.61) : 0)
    this.keyLamp.color.setHex(this.brass.visible ? 0x9affae : 0xff9c32)
    const live = g.powered
    this.relayLamp.color.setHex(live ? 0x84ffac : 0xff7146)
    if (Math.abs(cz - interlock.relay) > 19) return
    const signature = String(g.data.tiles) + '/' + live
    if (this.last !== signature) {
      this.last = signature
      drawBoard(this.board, g.data.tiles!, -1, live)
      this.map.needsUpdate = true
    }
  }
}
