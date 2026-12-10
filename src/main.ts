import './ui/style.css'
import { game } from './app/game'
import { restartWithSafeGraphics } from './app/offline'
game().catch((error) => {
  const panel = document.querySelector<HTMLElement>('#panel')!
  if (document.pointerLockElement) document.exitPointerLock()
  panel.hidden = false
  document.querySelector<HTMLElement>('#hud')!.hidden = true
  panel.innerHTML =
    '<section><h1>Grafikstart fehlgeschlagen</h1><p role="alert"></p><button>Grafikstart reparieren</button></section>'
  panel.querySelector('p')!.textContent = String(error)
  const repair = panel.querySelector('button')!
  repair.onclick = () => {
    repair.disabled = true
    repair.textContent = 'Grafikstart wird geprüft …'
    void restartWithSafeGraphics()
  }
})
