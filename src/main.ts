import './ui/style.css'
import { game } from './app/game'
game().catch((error) => {
  const panel = document.querySelector<HTMLElement>('#panel')!
  panel.innerHTML =
    '<section><h1>Grafikstart fehlgeschlagen</h1><p role="alert"></p><button>Mit WebGL 2 neu starten</button></section>'
  panel.querySelector('p')!.textContent = String(error)
  panel.querySelector('button')!.onclick = () => {
    const url = new URL(location.href)
    url.searchParams.set('renderer', 'webgl2')
    location.replace(url.href)
  }
})
