/**
 * Rendu SVG léger pour les courbes de tendances BeBroken (zéro dépendance).
 */
export function renderTrendsSvg(container, series, gauges) {
  if (!container) return;

  const width = 720;
  const height = 240;
  const pad = { top: 18, right: 20, bottom: 32, left: 36 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const n = series.length;
  const xAt = (idx) => (n <= 1 ? pad.left + plotW / 2 : pad.left + (idx / (n - 1)) * plotW);
  const yAt = (val) => pad.top + plotH - (Math.max(0, Math.min(100, val)) / 100) * plotH;

  // Grille horizontale (0, 25, 50, 75, 100)
  const gridLines = [0, 25, 50, 75, 100].map(v => {
    const y = yAt(v).toFixed(1);
    return `
      <line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="rgba(148,163,184,0.14)" stroke-dasharray="3 3" />
      <text x="${pad.left - 8}" y="${Number(y) + 4}" text-anchor="end" fill="#64748b" font-size="10">${v}%</text>
    `;
  }).join('');

  // Labels de dates en bas
  const xLabels = series.map((pt, i) => {
    const x = xAt(i).toFixed(1);
    return `<text x="${x}" y="${height - 8}" text-anchor="middle" fill="#64748b" font-size="10">${pt.label}</text>`;
  }).join('');

  // Courbes par jauge
  const paths = gauges.map(g => {
    const points = [];
    series.forEach((pt, i) => {
      if (pt.snapshot && typeof pt.snapshot[g.id] === 'number') {
        points.push({ x: xAt(i), y: yAt(pt.snapshot[g.id]), val: pt.snapshot[g.id] });
      }
    });
    if (points.length === 0) return '';

    const d = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const dots = points.map(p => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.2" fill="${g.color}" />`).join('');
    return `
      <path d="${d}" fill="none" stroke="${g.color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      ${dots}
    `;
  }).join('');

  container.innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" class="trends-svg" role="img" aria-label="Tendances des jauges">
      ${gridLines}
      ${xLabels}
      ${paths}
    </svg>
  `;
}
