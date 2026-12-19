
import { BufferGeometry, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, PerspectiveCamera, RingGeometry, Scene, Vector3, WebGLRenderer } from 'three'
import { t } from '../i18n'

export const arReady = async () => {
  try {
    return !!navigator.xr && (await navigator.xr.isSessionSupported('immersive-ar'))
  } catch {
    return false
  }
}

export const isApple = (ua: string, platform: string, touch: number) =>
  /iPhone|iPad|iPod/.test(ua) || (platform === 'MacIntel' && touch > 1)

export const onApple = () => typeof navigator !== 'undefined' && isApple(navigator.userAgent, navigator.platform, navigator.maxTouchPoints)

export interface Ruler {
  
  say: (text: string) => void
  
  overlay: HTMLElement
}

export const measureWithCamera = async ({ say, overlay }: Ruler): Promise<number | null> => {
  const xr = navigator.xr!
  const session = await xr.requestSession('immersive-ar', {
    requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay'], domOverlay: { root: overlay },
  } as XRSessionInit)
  const renderer = new WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(devicePixelRatio)
  renderer.xr.enabled = true
  renderer.xr.setReferenceSpaceType('local')
  await renderer.xr.setSession(session)
  const scene = new Scene()
  const camera = new PerspectiveCamera()
  const reticle = new Mesh(new RingGeometry(0.03, 0.04, 32).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0xffffff }))
  reticle.matrixAutoUpdate = false
  reticle.visible = false
  scene.add(reticle)
  const line = new Line(new BufferGeometry(), new LineBasicMaterial({ color: 0xffd24a }))
  scene.add(line)
  const viewer = await session.requestReferenceSpace('viewer')
  const source = await session.requestHitTestSource!({ space: viewer })
  const points: Vector3[] = []
  const here = new Vector3()
  let found = false
  say(t('ar.first'))

  return new Promise((resolve) => {
    let result: number | null = null
    const end = () => {
      source?.cancel()
      renderer.setAnimationLoop(null)
      renderer.dispose()
      resolve(result)
    }
    session.addEventListener('end', end, { once: true })
    session.addEventListener('select', () => {
      if (!found) return say(t('ar.miss'))
      points.push(here.clone())
      if (points.length === 1) return say(t('ar.second'))
      result = Math.round(points[0].distanceTo(points[1]) * 100)
      say(`${result} cm`)
      
      setTimeout(() => session.end(), 900)
    })
    renderer.setAnimationLoop((_, frame) => {
      if (!frame) return
      const space = renderer.xr.getReferenceSpace()!
      const hit = frame.getHitTestResults(source!)[0]?.getPose(space)
      found = !!hit
      reticle.visible = found
      if (hit) {
        reticle.matrix.fromArray(hit.transform.matrix)
        here.setFromMatrixPosition(reticle.matrix)
      }
      if (points.length === 1) line.geometry.setFromPoints([points[0], here])
      else if (points.length === 2) line.geometry.setFromPoints(points)
      renderer.render(scene, camera)
    })
  })
}
