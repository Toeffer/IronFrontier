import type { Category } from '../data/catalog'

// One drawn icon per category, one stroke weight (set in style.css), no emoji or glyph stand-ins.
const paths: Record<Category, string> = {
  Abbau: '<path d="M4 20 12 5l8 15z"/><path d="M8.5 13.5h7"/>',
  Verarbeitung: '<path d="M4 19h16"/><path d="M6 19v-7l6-4 6 4v7"/><path d="M10 19v-4h4v4"/>',
  Montage: '<rect x="4" y="4" width="6.5" height="6.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5"/><path d="M10.5 7.25H16v6.25"/>',
  'Chemie und Fluide': '<path d="M9.5 3h5"/><path d="M10.5 3v5.5L6 16.5A2 2 0 0 0 7.8 19.5h8.4a2 2 0 0 0 1.8-3L13.5 8.5V3"/>',
  Elektronik: '<rect x="7.5" y="7.5" width="9" height="9"/><path d="M10 4v3.5M14 4v3.5M10 16.5V20M14 16.5V20M4 10h3.5M4 14h3.5M16.5 10H20M16.5 14H20"/>',
  Energie: '<path d="M13 3 5.5 13.5H11L10 21l8.5-11H13z"/>',
  Logistik: '<path d="M3 8.5h12"/><path d="M12 5.5l3 3-3 3"/><path d="M21 15.5H9"/><path d="M12 12.5l-3 3 3 3"/>',
  Verkehr: '<path d="M7.5 3.5v17M16.5 3.5v17"/><path d="M7.5 7.5h9M7.5 12h9M7.5 16.5h9"/>',
  'Lager und Depots': '<path d="M3.5 9 12 4.5 20.5 9v11.5h-17z"/><path d="M9 20.5v-6h6v6"/>',
  Siedlung: '<path d="M4 20V10.5L12 4l8 6.5V20"/><path d="M10 20v-5.5h4V20"/>',
  'Forschung und Steuerung': '<circle cx="12" cy="12" r="3.25"/><circle cx="12" cy="12" r="8"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2"/>',
  Bauwerk: '<path d="M3.5 20.5h17"/><path d="M5 20.5V11h14v9.5"/><path d="M5 11 8 4.5h8l3 6.5"/><path d="M9.5 20.5v-5h5v5"/>',
}

export const categoryIcon = (c: Category) =>
  '<svg class="cat-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + paths[c] + '</svg>'

export const starIcon = (on: boolean) =>
  '<svg class="star' + (on ? ' on' : '') + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z"/></svg>'
