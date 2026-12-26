import * as T from 'three'
import { live } from '../panels.js'
import { revealed } from './ice.js'

// A close picture of the selected contact for the target page of the bridge
// screens. The seats of science and communications face away from the window,
// so this is where they see what they are dealing with. The picture is drawn
// from the same models, with the damage and the lights of the ship outside.
const shared = ['harm', 'fade', 'pulse', 'clock', 'open']
// Every shape is shown from its best side, and long ones a little closer.
const views = { foundry: [0.5, 0.12, 0.92], gunner: [0.9, 0.2, 1.08], freighter: [0.8, 0.2, 1.12], liner: [0.95, 0.16, 1.15], ice: [0.4, 0.3, 0.8], cache: [0.6, 0.35, 0.86], pod: [0.7, 0.3, 0.9], mine: [0.4, 0.3, 0.86] }

export function createScope({ root, fleet, skinOf }) {
  const scene = new T.Scene(),
    eye = new T.PerspectiveCamera(24, 696 / 305, 0.1, 50),
    target = new T.WebGLRenderTarget(696, 305, { samples: 4, type: T.HalfFloatType }),
    old = new T.Color()
  const model = fleet.mesh()
  model.visible = true
  scene.add(model)
  live.scope.value = target.texture
  // An empty triangle, only there to be called once in every frame.
  const hook = new T.Mesh(
    new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(9, 3)),
    new T.ShaderMaterial({ vertexShader: 'void main(){ gl_Position=vec4(2.,2.,2.,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(0.); }', depthWrite: false, colorWrite: false }),
  )
  hook.material.userData.animatedPanel = true
  hook.frustumCulled = false
  hook.visible = false
  let due = false,
    age = 1
  hook.onBeforeRender = (renderer) => {
    if (!due) return
    due = false
    const now = renderer.getRenderTarget(),
      alpha = renderer.getClearAlpha(),
      auto = renderer.autoClear
    renderer.getClearColor(old)
    renderer.setRenderTarget(target)
    renderer.setClearColor(0, 1)
    renderer.autoClear = true
    renderer.render(scene, eye)
    renderer.autoClear = auto
    renderer.setClearColor(old, alpha)
    renderer.setRenderTarget(now)
  }
  root.add(hook)
  return {
    // A `plain` picture needs no scan, like that of somebody who calls.
    // `source` finds the mesh of a contact outside, so that both look alike.
    update(contact, source, dt, t, reduced, plain) {
      const skin = contact && live.amount.value > 0 && skinOf(contact)
      hook.visible = !!skin
      live.shot.value.x = Number(!!skin)
      if (!skin) return false
      const { reach } = fleet.models[skin.model]
      const echo = contact.kind === 'echo'
      // Before a scan the picture is a rough outline in one color.
      live.shot.value.y = plain || contact.scan >= 1 ? 1.1 : contact.scan || 0
      live.shot.value.z = contact.hidden ? 1 : echo ? 1 - 0.75 * Math.max(0, (contact.scan - 0.4) / 0.6) : 0
      age += dt
      if (age < 0.06) return true
      age = 0
      due = true
      model.visible = !contact.hidden && (!echo || revealed(contact))
      fleet.dress(model, skin)
      const from = source(contact)?.material.uniforms,
        u = model.material.uniforms
      for (const key of shared) u[key].value = from ? from[key].value : key === 'pulse' ? 1 : 0
      if (from) u.leaf.value.copy(from.leaf.value)
      const [turn, tilt, size] = views[skin.model] || [0.65, 0.22, 1]
      model.scale.setScalar(size / reach.value)
      model.rotation.set(0, turn + (reduced ? 0 : 0.5 * Math.sin(t * 0.3)), 0)
      eye.position.set(0, Math.sin(tilt) * 4.1, Math.cos(tilt) * 4.1)
      eye.lookAt(0, 0, 0)
      return true
    },
  }
}
