import './ui/style.css'
import {game} from './app/game'
game().catch(error=>{document.querySelector<HTMLElement>('#panel')!.textContent=String(error)})
