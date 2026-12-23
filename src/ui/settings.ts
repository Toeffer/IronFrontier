import { parseModelStyle, profiles, type Settings, type Profile } from '../app/settings'
type Key = keyof Settings
export function settingsPanel(s: Settings, fromStart: boolean) {
  const select = (k: Key, title: string, values: (string | number)[]) =>
    '<label>' +
    title +
    '<select data-setting="' +
    k +
    '">' +
    values
      .map((v) => '<option ' + (s[k] === v ? 'selected' : '') + '>' + v + '</option>')
      .join('') +
    '</select></label>'
  const range = (k: Key, title: string, min: number, max: number, step: number) =>
    '<label>' +
    title +
    '<input data-setting="' +
    k +
    '" type="range" min="' +
    min +
    '" max="' +
    max +
    '" step="' +
    step +
    '" value="' +
    s[k] +
    '"><output>' +
    s[k] +
    '</output></label>'
  const check = (k: Key, title: string) =>
    '<label>' +
    title +
    '<input data-setting="' +
    k +
    '" type="checkbox" ' +
    (s[k] ? 'checked' : '') +
    '></label>'
  return (
    '<p id="graphics-info" class="graphics-info"></p><div class="settings">' +
    select('profile', 'Grafikprofil · Material beim Neustart', Object.keys(profiles)) +
    range('scale', 'Render-Skalierung', 0.5, 1.5, 0.05) +
    range('distance', 'Sichtweite in Metern', 80, 360, 10) +
    select('shadows', 'Schattenauflösung', [0, 1024, 2048]) +
    range('sensitivity', 'Maus-Empfindlichkeit', 0.3, 3, 0.1) +
    range('machineVolume', 'Maschinen', 0, 1, 0.05) +
    range('ambientVolume', 'Umgebung', 0, 1, 0.05) +
    range('uiVolume', 'Bedienung', 0, 1, 0.05) +
    range('volume', 'Lautstärke', 0, 1, 0.05) +
    check('mute', 'Stumm') +
    check('diagnostics', 'Diagnose anzeigen') +
    select('renderer', 'Renderer beim Neustart', ['auto', 'webgpu', 'webgl2']) +
    '<label>Modellstil beim Neustart<select data-setting="modelStyle">' +
    '<option value="concept"' +
    (s.modelStyle === 'concept' ? ' selected' : '') +
    '>Tal (neu)</option>' +
    '<option value="previous"' +
    (s.modelStyle === 'previous' ? ' selected' : '') +
    '>Concept Atlas (bis 0.10.4)</option>' +
    '<option value="classic"' +
    (s.modelStyle === 'classic' ? ' selected' : '') +
    '>Klassisch</option></select></label>' +
    '<label>Tageszeit<select data-setting="daytime">' +
    '<option value="cycle"' + (s.daytime === 'cycle' ? ' selected' : '') + '>Verlauf</option>' +
    '<option value="noon"' + (s.daytime === 'noon' ? ' selected' : '') + '>fest: Mittag</option></select></label>' +
    '</div><button data-act="settings-back">Zurück</button><button data-act="restart">Speichern und neu starten</button>' +
    (fromStart
      ? '<details><summary>Leistungsmessung</summary><p>Separate Testfabrik · 10 s Aufwärmen + 60 s Messung</p><a href="?benchmark=300">300 Gebäude</a>　<a href="?benchmark=1000">1.000 Gebäude</a></details>'
      : '')
  )
}
export function changeSetting(s: Settings, input: HTMLInputElement | HTMLSelectElement) {
  const k = input.dataset.setting
  if (k === 'profile') {
    s.profile = input.value as Profile
    Object.assign(s, profiles[s.profile])
  }
  if (k === 'mute' || k === 'diagnostics') s[k] = (input as HTMLInputElement).checked
  if (k === 'renderer') s[k] = input.value as Settings['renderer']
  if (k === 'modelStyle') s[k] = parseModelStyle(input.value)
  if (k === 'daytime') s[k] = input.value === 'noon' ? 'noon' : 'cycle'
  if (k === 'scale' || k === 'distance' || k === 'volume' || k === 'machineVolume' || k === 'uiVolume' || k === 'ambientVolume' || k === 'sensitivity' || k === 'shadows')
    s[k] = Number(input.value)
}
