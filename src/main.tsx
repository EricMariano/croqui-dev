import '@fontsource-variable/archivo/wdth.css'
import './styles.css'
import { render } from 'preact'
import { CATALOG } from './model/catalog'
import { get, issuesOf, subscribe, type App as State } from './app/store'
import { Stage, type SceneState } from './scene/stage'
import { bindGestures } from './scene/gestures'
import { App } from './ui/app'
import { setThumb } from './ui/panels'
import { t } from './i18n'

const host = document.getElementById('stage')!
const ui = document.getElementById('app')!
const root = document.documentElement

const view = (s: State): SceneState => ({
  project: s.project, selected: s.selected, opening: s.opening, dragging: s.dragging, issues: issuesOf(s),
  
  plan: s.intro ? false : s.plan, night: s.night, measures: s.measures, props: s.props, intro: s.intro,
})

const start = () => {
  const stage = new Stage(host, view(get()))
  let ground = ''
  stage.onGround = (css, dark) => {
    if (css === ground) return
    ground = css
    root.style.setProperty('--ground', css)
    root.dataset.ground = dark ? 'dark' : 'light'
  }
  subscribe(() => stage.sync(view(get())))
  bindGestures(stage, stage.renderer.domElement)
  render(<App stage={stage} />, ui)
  document.getElementById('boot')?.remove()

  
  const queue = CATALOG.map((k) => k.id)
  const idle = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 900 }) : setTimeout(f, 120))
  const next = () => {
    const id = queue.shift()
    if (!id) return
    setThumb(id, stage.thumbnail(id))
    idle(next)
  }
  
  const skip = !get().intro
  if (skip) stage.overlay.draw = 1
  stage.warm().then(() => (skip ? idle(next) : stage.playIntro(() => idle(next))))
  if (import.meta.env.DEV) Object.assign(window, { stage, replay: () => stage.playIntro(() => {}) })
}

try {
  start()
} catch (e) {
  console.error(e)
  const boot = document.getElementById('boot')
  if (boot) boot.textContent = t('boot.no3d')
}
