import { syncDarkMode } from '../../src/utils/dark-mode.mjs';
import { getCSSVar } from '../../src/utils/theme.mjs';
import { linkLabels, announceChanges } from '../../src/utils/a11y.mjs';
import styles from '../../css/sticigui-tailwind.css';

// Inject styles into document
function injectStyles(el) {
  if (!el.querySelector('.widget-styles')) {
    const styleEl = document.createElement('style');
    styleEl.className = 'widget-styles';
    styleEl.textContent = styles;
    el.appendChild(styleEl);
  }
}


/**
 * Venn Diagram - 3 Sets Widget
 * 
 * Three draggable circles representing sets A, B, and C arranged in an equilateral triangle.
 * Sliders control P(A), P(B), P(C), P(AB), P(AC), P(BC), P(ABC).
 * Buttons highlight different set operations.
 * 
 * Model state:
 * - pa: P(A) - probability of set A (0 to 1)
 * - pb: P(B) - probability of set B (0 to 1)
 * - pc: P(C) - probability of set C (0 to 1)
 * - pab: P(A∩B) - probability of A and B (0 to min(pa, pb))
 * - pac: P(A∩C) - probability of A and C (0 to min(pa, pc))
 * - pbc: P(B∩C) - probability of B and C (0 to min(pb, pc))
 * - pabc: P(A∩B∩C) - probability of all three (0 to min(pab, pac, pbc))
 * - highlight: region to highlight ("A", "B", "C", "ABC", "AB", "AC", "BC", "S")
 */

/**
 * Compute intersection area of two circles
 * Uses the two-circle intersection area formula
 */
function circleIntersectionArea(r1, r2, d) {
  // If circles don't overlap
  if (d >= r1 + r2) return 0;
  
  // If one circle is inside the other
  if (d <= Math.abs(r1 - r2)) {
    const smaller = Math.min(r1, r2);
    return Math.PI * smaller * smaller;
  }
  
  // General case: partial overlap
  const part1 = r1 * r1 * Math.acos((d * d + r1 * r1 - r2 * r2) / (2 * d * r1));
  const part2 = r2 * r2 * Math.acos((d * d + r2 * r2 - r1 * r1) / (2 * d * r2));
  const part3 = 0.5 * Math.sqrt((-d + r1 + r2) * (d + r1 - r2) * (d - r1 + r2) * (d + r1 + r2));
  
  return part1 + part2 - part3;
}

/**
 * Use Newton's method to find distance d such that intersection area equals target
 */
function findDistanceForIntersection(r1, r2, targetArea, maxIterations = 50) {
  // Handle edge case where target area is very small
  if (targetArea < 0.0001) {
    return r1 + r2; // Non-overlapping
  }
  
  // Initial guess: circles overlap by half
  let d = Math.abs(r1 - r2) + (r1 + r2 - Math.abs(r1 - r2)) / 2;
  
  const epsilon = 0.0001;
  
  for (let i = 0; i < maxIterations; i++) {
    const area = circleIntersectionArea(r1, r2, d);
    const error = area - targetArea;
    
    if (Math.abs(error) < epsilon) {
      return d;
    }
    
    // Numerical derivative
    const h = 0.001;
    const areaPlus = circleIntersectionArea(r1, r2, d + h);
    const derivative = (areaPlus - area) / h;
    
    if (Math.abs(derivative) < epsilon) {
      break;
    }
    
    // Newton's method update
    d = d - error / derivative;
    
    // Constrain d to valid range
    d = Math.max(Math.abs(r1 - r2), Math.min(r1 + r2, d));
  }
  
  return d;
}

/**
 * Largest center distance at which two circles still overlap by at least
 * `area` (overlap shrinks as distance grows, so bisect on distance).
 */
function maxDistanceForOverlap(r1, r2, area) {
  let lo = Math.abs(r1 - r2);
  let hi = r1 + r2;
  if (area <= 0) return hi;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (circleIntersectionArea(r1, r2, mid) >= area) lo = mid; else hi = mid;
  }
  return lo;
}

/**
 * Main render function
 */
let vennInstanceCount = 0;

export function render({ model, el }) {
  // Prefix SVG ids per instance so two diagrams on a page don't share clip paths or masks.
  const svgIdPrefix = `venn${++vennInstanceCount}`;
  const svgId = (name) => `${svgIdPrefix}-${name}`;
  // Inject CSS
  injectStyles(el);

  // Get model state
  let sets = model.get('sets') ?? 3;
  let title = model.get('title');
  let pa = model.get('pa') ?? 0.5;
  let pb = model.get('pb') ?? 0.4;
  let pc = model.get('pc') ?? 0.3;
  let pab = model.get('pab') ?? 0.15;
  let pac = model.get('pac') ?? 0.12;
  let pbc = model.get('pbc') ?? 0.10;
  let pabc = model.get('pabc') ?? 0.05;

  // Coordinates for circles (initialize on first render)
  let coords = null;

  let highlight = model.get('highlight') ?? (sets === 3 ? 'ABC' : 'AB');
  
  // Ensure valid probabilities
  pa = Math.max(0, Math.min(1, pa));
  pb = Math.max(0, Math.min(1, pb));
  pc = Math.max(0, Math.min(1, pc));
  // P(X∩Y) lies between max(0, P(X)+P(Y)-1) and min(P(X), P(Y)); the lower
  // bound keeps P(X∪Y) <= 1.
  const clampPair = (px, py, pxy) => Math.max(0, px + py - 1, Math.min(px, py, pxy));
  pab = clampPair(pa, pb, pab);
  pac = clampPair(pa, pc, pac);
  pbc = clampPair(pb, pc, pbc);
  pabc = Math.max(0, Math.min(pab, pac, pbc, pabc));
  // With three sets, each of the eight regions of the diagram needs a
  // probability of at least 0, which bounds P(A∩B∩C) on both sides. If the
  // bounds cross, the numbers describe no possible sets; the widget then
  // takes them from the picture instead (at the end of render).
  let inconsistent = false;
  if (sets === 3) {
    const lower = Math.max(0, pab + pac - pa, pab + pbc - pb, pac + pbc - pc);
    const upper = Math.min(pab, pac, pbc, 1 - (pa + pb + pc - pab - pac - pbc));
    if (lower <= upper + 1e-12) pabc = Math.max(lower, Math.min(upper, pabc));
    else inconsistent = true;
  }
  
  // Create container
  const container = document.createElement('div');
  container.className = 'sg-font-sans sg-p-6 sg-max-w-[800px] sg-bg-white dark:sg-bg-stone-950 sg-rounded-xl sg-shadow-sm sg-border sg-border-slate-200 dark:sg-border-stone-800 sg-text-slate-900 dark:sg-text-stone-100 sg-widget-root sg-transition-colors';
  // Follow the page's light/dark theme; redraw so SVG colors update.
  const cleanupDarkMode = syncDarkMode(container, () => renderVenn());

  
  // Title (optional)
  if (title) {
    const titleEl = document.createElement('h3');
    titleEl.className = 'sg-m-0 sg-mb-6 sg-text-2xl sg-font-semibold sg-tracking-tight sg-text-slate-900 dark:sg-text-stone-100';
    titleEl.textContent = title;
    container.appendChild(titleEl);
  }
  
  // Controls container
  const controls = document.createElement('div');
  controls.style.marginBottom = '1rem';
  controls.style.display = 'grid';
  controls.style.gridTemplateColumns = 'repeat(auto-fit, minmax(200px, 1fr))';
  controls.style.gap = '1rem';
  
  // Helper function to create a slider
  function createSlider(label, value, testid, onInput) {
    const group = document.createElement('div');
    const labelEl = document.createElement('label');
    labelEl.className = 'sg-text-sm sg-font-medium sg-text-slate-700 dark:sg-text-stone-300';
    labelEl.textContent = label;
    labelEl.style.display = 'block';
    labelEl.style.marginBottom = '0.25rem';
    
    const slider = document.createElement('input');
    slider.className = 'sg-px-3 sg-py-2 sg-text-sm sg-border sg-border-slate-300 dark:sg-border-stone-700 sg-rounded-md sg-bg-white dark:sg-bg-stone-900 sg-text-slate-900 dark:sg-text-stone-100 sg-shadow-sm sg-transition-colors hover:sg-border-slate-400 dark:hover:sg-border-stone-500 sg-focus:outline-none sg-focus:ring-2 sg-focus:ring-blue-500 sg-focus:border-blue-500';
    slider.type = 'range';
    slider.min = '0';
    slider.max = '1';
    slider.step = '0.01';
    slider.value = value;
    slider.style.width = '100%';
    slider.setAttribute('data-testid', testid);
    
    const valueSpan = document.createElement('span');
    valueSpan.className = 'sg-text-sm sg-font-medium sg-text-slate-700 dark:sg-text-stone-300';
    valueSpan.textContent = value.toFixed(3);
    valueSpan.style.marginLeft = '0.5rem';
    valueSpan.setAttribute('data-testid', `${testid}-value`);
    
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.alignItems = 'center';
    row.appendChild(slider);
    row.appendChild(valueSpan);
    
    group.appendChild(labelEl);
    group.appendChild(row);
    
    slider.addEventListener('input', () => {
      const newValue = parseFloat(slider.value);
      valueSpan.textContent = newValue.toFixed(3);
      onInput(newValue);
    });
    
    return { group, slider, valueSpan };
  }
  
  // P(A) slider
  const paSlider = createSlider('P(A):', pa, 'pa-slider', (newValue) => {
    pa = newValue;
    model.set('pa', pa);
    if (coords) { pullTogether('A'); shrinkToFit(); updateProbsFromCoords(); }
    renderVenn();
    updateProbDisplay();
  });
  controls.appendChild(paSlider.group);
  
  // P(B) slider
  const pbSlider = createSlider('P(B):', pb, 'pb-slider', (newValue) => {
    pb = newValue;
    model.set('pb', pb);
    if (coords) { pullTogether('B'); shrinkToFit(); updateProbsFromCoords(); }
    renderVenn();
    updateProbDisplay();
  });
  controls.appendChild(pbSlider.group);
  
  // P(C) slider
  if (sets === 3) {
    const pcSlider = createSlider('P(C):', pc, 'pc-slider', (newValue) => {
      pc = newValue;
      model.set('pc', pc);
      if (coords) { pullTogether('C'); shrinkToFit(); updateProbsFromCoords(); }
      renderVenn();
      updateProbDisplay();
    });
    controls.appendChild(pcSlider.group);
  }
  
  
  container.appendChild(controls);
  

  let highlightOptions = [];
  if (sets === 3) {
    highlightOptions = [
      { value: 'A', label: 'A' },
      { value: 'B', label: 'B' },
      { value: 'C', label: 'C' },
      { value: 'Ac', label: 'Ac' },
      { value: 'Bc', label: 'Bc' },
      { value: 'Cc', label: 'Cc' },
      { value: 'AB', label: 'A∩B' },
      { value: 'AC', label: 'A∩C' },
      { value: 'BC', label: 'B∩C' },
      { value: 'AorB', label: 'A∪B' },
      { value: 'AorC', label: 'A∪C' },
      { value: 'BorC', label: 'B∪C' },
      { value: 'ABC', label: 'A∩B∩C' },
      { value: 'AorBorC', label: 'A∪B∪C' },
      { value: 'ABc', label: 'A∩Bc' },
      { value: 'AcB', label: 'Ac∩B' },
      { value: 'AcBC', label: 'Ac∩B∩C' },
      { value: 'AcorBC', label: 'Ac∪(B∩C)' },
      { value: 'S', label: 'S' },
      { value: 'empty', label: '{}' },
      { value: 'PA_B', label: 'P(A|B)' },
      { value: 'PAc_B', label: 'P(Ac|B)' },
      { value: 'PB_A', label: 'P(B|A)' },
      { value: 'PA_BC', label: 'P(A|BC)' },
      { value: 'PAc_BC', label: 'P(Ac|BC)' },
      { value: 'PA_BorC', label: 'P(A|B∪C)' }
    ];
  } else {
    highlightOptions = [
      { value: 'A', label: 'A' },
      { value: 'B', label: 'B' },
      { value: 'Ac', label: 'Ac' },
      { value: 'Bc', label: 'Bc' },
      { value: 'AB', label: 'A∩B' },
      { value: 'AorB', label: 'A∪B' },
      { value: 'ABc', label: 'A∩Bc' },
      { value: 'AcB', label: 'Ac∩B' },
      { value: 'S', label: 'S' },
      { value: 'empty', label: '{}' }
    ];
  }

  const highlightGroup = document.createElement('div');
  highlightGroup.className = 'sg-flex sg-items-center sg-gap-2.5';
  highlightGroup.style.marginBottom = '1rem';
  
  const highlightLabel = document.createElement('label');
  highlightLabel.className = 'sg-text-sm sg-font-medium sg-text-slate-700 dark:sg-text-stone-300';
  highlightLabel.textContent = 'Highlight:';
  
  const highlightSelect = document.createElement('select');
  highlightSelect.className = 'sg-px-3 sg-py-2 sg-text-sm sg-border sg-border-slate-300 dark:sg-border-stone-700 sg-rounded-md sg-bg-white dark:sg-bg-stone-900 sg-text-slate-900 dark:sg-text-stone-100 sg-shadow-sm sg-transition-colors hover:sg-border-slate-400 dark:hover:sg-border-stone-500 sg-focus:outline-none sg-focus:ring-2 sg-focus:ring-blue-500 sg-focus:border-blue-500';
  highlightSelect.setAttribute('data-testid', 'highlight-select');
  
  highlightOptions.forEach(opt => {
    const option = document.createElement('option');
    option.value = opt.value;
    option.innerHTML = opt.label;
    if (opt.value === highlight) option.selected = true;
    highlightSelect.appendChild(option);
  });
  
  highlightSelect.addEventListener('change', () => {
    highlight = highlightSelect.value;
    model.set('highlight', highlight);
    updateHighlight();
  });
  
  highlightGroup.appendChild(highlightLabel);
  highlightGroup.appendChild(highlightSelect);
  container.appendChild(highlightGroup);

  function updateButtons() {
    highlightSelect.value = highlight;
  }
  
  // Probability display
  const probDisplay = document.createElement('div');
  probDisplay.className = 'sg-mb-4 sg-text-sm sg-text-slate-900 dark:sg-text-stone-200';
  probDisplay.setAttribute('data-testid', 'prob-display');
  announceChanges(probDisplay);
  container.appendChild(probDisplay);
  
  // SVG container
  const svgContainer = document.createElement('div');
  svgContainer.style.width = '100%';
  svgContainer.style.height = '500px';
  svgContainer.className = 'sg-border sg-border-slate-200 dark:sg-border-stone-700';
  svgContainer.style.borderRadius = '4px';
  svgContainer.className += ' sg-bg-white dark:sg-bg-stone-950';
  svgContainer.setAttribute('data-testid', 'svg-container');
  container.appendChild(svgContainer);
  
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.style.width = '100%';
  svg.style.height = '100%';
  svg.setAttribute('data-testid', 'venn-svg');
  svg.setAttribute('role', 'group');
  svgContainer.appendChild(svg);
  
  /**
   * Compute circle positions and radii
   * Circles are arranged in an equilateral triangle
   */

  let currentGeom = null;

  function computeGeometry() {
    const rect = svgContainer.getBoundingClientRect();
    const width = rect.width || 500;
    const height = rect.height || 500;
    const padding = 40;
    
    const availableWidth = width - 2 * padding;
    const availableHeight = height - 2 * padding;
    const maxDim = Math.min(availableWidth, availableHeight);
    
    const C = maxDim / 2.2;
    const rA = C * Math.sqrt(pa);
    const rB = C * Math.sqrt(pb);
    const rC = sets === 3 ? C * Math.sqrt(pc) : 0;
    
    if (!coords) {
      const targetAreaAB = Math.PI * C * C * pab;
      const dAB = findDistanceForIntersection(rA, rB, targetAreaAB);
      const centerX = width / 2;
      const centerY = height / 2;

      if (sets === 3) {
        const targetAreaAC = Math.PI * C * C * pac;
        const targetAreaBC = Math.PI * C * C * pbc;
        
        const dAC = findDistanceForIntersection(rA, rC, targetAreaAC);
        const dBC = findDistanceForIntersection(rB, rC, targetAreaBC);
        
        // Place the centers on a triangle whose sides are the three pairwise
        // distances, so each pairwise overlap matches its probability. B at
        // the origin, C along the x-axis, A above them by the law of cosines
        // (clamped when the distances can't form a triangle).
        const cosB = dAB > 0 && dBC > 0
          ? Math.max(-1, Math.min(1, (dAB * dAB + dBC * dBC - dAC * dAC) / (2 * dAB * dBC)))
          : 1;
        const pts = {
          A: [dAB * cosB, -dAB * Math.sqrt(1 - cosB * cosB)],
          B: [0, 0],
          C: [dBC, 0]
        };
        // Center the triangle in the view.
        const cx = (pts.A[0] + pts.B[0] + pts.C[0]) / 3;
        const cy = (pts.A[1] + pts.B[1] + pts.C[1]) / 3;
        coords = {
          xA: centerX + pts.A[0] - cx, yA: centerY + pts.A[1] - cy,
          xB: centerX + pts.B[0] - cx, yB: centerY + pts.B[1] - cy,
          xC: centerX + pts.C[0] - cx, yC: centerY + pts.C[1] - cy
        };
      } else {
        coords = {
          xA: centerX - dAB / 2,
          yA: centerY,
          xB: centerX + dAB / 2,
          yB: centerY,
          xC: 0,
          yC: 0
        };
      }
    }
    
    currentGeom = { 
      rA, rB, rC, 
      xA: coords.xA, yA: coords.yA, 
      xB: coords.xB, yB: coords.yB, 
      xC: coords.xC, yC: coords.yC, 
      width, height, C 
    };
    return currentGeom;
  }

  function get3CircleIntersectionArea(geom) {
    // Midpoint rule on a fixed grid over the bounding box of the overlap:
    // deterministic, so the same picture always gives the same P(A∩B∩C).
    const { xA, yA, rA, xB, yB, rB, xC, yC, rC } = geom;
    const minX = Math.max(xA - rA, xB - rB, xC - rC);
    const maxX = Math.min(xA + rA, xB + rB, xC + rC);
    const minY = Math.max(yA - rA, yB - rB, yC - rC);
    const maxY = Math.min(yA + rA, yB + rB, yC + rC);
    if (minX >= maxX || minY >= maxY) return 0;

    const N = 160;
    const dx = (maxX - minX) / N;
    const dy = (maxY - minY) / N;
    let hits = 0;
    for (let i = 0; i < N; i++) {
      const px = minX + (i + 0.5) * dx;
      for (let j = 0; j < N; j++) {
        const py = minY + (j + 0.5) * dy;
        if ((px - xA) ** 2 + (py - yA) ** 2 <= rA * rA &&
            (px - xB) ** 2 + (py - yB) ** 2 <= rB * rB &&
            (px - xC) ** 2 + (py - yC) ** 2 <= rC * rC) {
          hits++;
        }
      }
    }
    return hits * dx * dy;
  }

  /**
   * How far the three circles' union exceeds S, as a probability (0 when
   * it fits). Always 0 with two sets: pullTogether keeps A∪B inside S.
   */
  function overflow() {
    if (sets !== 3 || !coords) return 0;
    const g = computeGeometry();
    const d = (a, b) => Math.hypot(g[`x${a}`] - g[`x${b}`], g[`y${a}`] - g[`y${b}`]);
    const union = Math.PI * (g.rA ** 2 + g.rB ** 2 + g.rC ** 2)
      - circleIntersectionArea(g.rA, g.rB, d('A', 'B'))
      - circleIntersectionArea(g.rA, g.rC, d('A', 'C'))
      - circleIntersectionArea(g.rB, g.rC, d('B', 'C'))
      + get3CircleIntersectionArea(g);
    return Math.max(0, union / (Math.PI * g.C * g.C) - 1);
  }

  const OVERFLOW_TOL = 1e-4;

  /**
   * Draw all three circles toward their centroid just far enough that
   * A∪B∪C fits in S. Always possible: with one center the union is the
   * largest circle.
   */
  function shrinkToFit() {
    if (overflow() <= OVERFLOW_TOL) return;
    const names = ['A', 'B', 'C'];
    const base = { ...coords };
    const cx = (base.xA + base.xB + base.xC) / 3;
    const cy = (base.yA + base.yB + base.yC) / 3;
    const scale = (t) => {
      for (const n of names) {
        coords[`x${n}`] = cx + t * (base[`x${n}`] - cx);
        coords[`y${n}`] = cy + t * (base[`y${n}`] - cy);
      }
    };
    let lo = 0, hi = 1;
    for (let k = 0; k < 20; k++) {
      const mid = (lo + hi) / 2;
      scale(mid);
      if (overflow() <= OVERFLOW_TOL) lo = mid; else hi = mid;
    }
    scale(lo);
  }

  /**
   * Move circle `name` toward (x, y), stopping where A∪B∪C would start to
   * exceed S (or exceed it by more than it already did).
   */
  function moveCircle(name, x, y) {
    const from = { x: coords[`x${name}`], y: coords[`y${name}`] };
    // A fixed ceiling, so that many small moves can't creep past it
    const limit = Math.max(overflow(), OVERFLOW_TOL);
    const place = (t) => {
      coords[`x${name}`] = from.x + t * (x - from.x);
      coords[`y${name}`] = from.y + t * (y - from.y);
      pullTogether(name);
    };
    place(1);
    if (overflow() <= limit) return;
    let lo = 0, hi = 1;
    for (let k = 0; k < 20; k++) {
      const mid = (lo + hi) / 2;
      place(mid);
      if (overflow() <= limit) lo = mid; else hi = mid;
    }
    place(lo);
  }

  /**
   * Update probability display
   */
  function updateProbDisplay() {
    if (sets === 3) {
      const pAorBorC = pa + pb + pc - pab - pac - pbc + pabc;
      probDisplay.innerHTML = 
        `P(A) = ${pa.toFixed(3)} | P(B) = ${pb.toFixed(3)} | P(C) = ${pc.toFixed(3)}<br>` +
        `P(A∩B) = ${pab.toFixed(3)} | P(A∩C) = ${pac.toFixed(3)} | P(B∩C) = ${pbc.toFixed(3)}<br>` +
        `P(A∩B∩C) = ${pabc.toFixed(3)} | P(A∪B∪C) = ${pAorBorC.toFixed(3)}`;
    } else {
      const pAorB = pa + pb - pab;
      probDisplay.innerHTML = 
        `P(A) = ${pa.toFixed(3)} | P(B) = ${pb.toFixed(3)}<br>` +
        `P(A∩B) = ${pab.toFixed(3)} | P(A∪B) = ${pAorB.toFixed(3)}`;
    }
  }
  
  /**
   * Render the Venn diagram
   */
  function renderVenn() {
    // Clear SVG
    while (svg.firstChild) {
      svg.removeChild(svg.firstChild);
    }
    
    const geom = computeGeometry();
    
    // Create defs for clip paths
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    
    // Clip path for circle A
    const clipA = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
    clipA.setAttribute('id', svgId('clipA'));
    const clipACircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    clipACircle.setAttribute('cx', geom.xA);
    clipACircle.setAttribute('cy', geom.yA);
    clipACircle.setAttribute('r', geom.rA);
    clipA.appendChild(clipACircle);
    defs.appendChild(clipA);
    
    // Clip path for circle B
    const clipB = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
    clipB.setAttribute('id', svgId('clipB'));
    const clipBCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    clipBCircle.setAttribute('cx', geom.xB);
    clipBCircle.setAttribute('cy', geom.yB);
    clipBCircle.setAttribute('r', geom.rB);
    clipB.appendChild(clipBCircle);
    defs.appendChild(clipB);
    
    // Clip path for circle C
    if (sets === 3) {
      const clipC = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
      clipC.setAttribute('id', svgId('clipC'));
      const clipCCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      clipCCircle.setAttribute('cx', geom.xC);
      clipCCircle.setAttribute('cy', geom.yC);
      clipCCircle.setAttribute('r', geom.rC);
      clipC.appendChild(clipCCircle);
      defs.appendChild(clipC);
    }
    
    // Diagonal hatching over the highlighted region: the pale fill alone is
    // hard to see against a white background
    const hatch = document.createElementNS('http://www.w3.org/2000/svg', 'pattern');
    hatch.setAttribute('id', svgId('hatch'));
    hatch.setAttribute('patternUnits', 'userSpaceOnUse');
    hatch.setAttribute('width', '8');
    hatch.setAttribute('height', '8');
    hatch.setAttribute('patternTransform', 'rotate(45)');
    const hatchLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    hatchLine.setAttribute('x1', '0');
    hatchLine.setAttribute('y1', '0');
    hatchLine.setAttribute('x2', '0');
    hatchLine.setAttribute('y2', '8');
    hatchLine.setAttribute('stroke', getCSSVar('--widget-venn-hatch', container));
    hatchLine.setAttribute('stroke-width', '2');
    hatch.appendChild(hatchLine);
    defs.appendChild(hatch);
    svg.appendChild(defs);
    
    // Draw highlight region based on current highlight mode
    const highlightGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    highlightGroup.setAttribute('data-testid', 'highlight-region');
    

    // SVG Mask Helpers for Complex Regions
    let maskCounter = 0;
    function createMask(includes, excludes) {
      maskCounter++;
      const maskId = 'mask_venn3_' + maskCounter;
      const mask = document.createElementNS('http://www.w3.org/2000/svg', 'mask');
      mask.setAttribute('id', svgId(maskId));
      
      const baseRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      baseRect.setAttribute('x', '0');
      baseRect.setAttribute('y', '0');
      baseRect.setAttribute('width', geom.width);
      baseRect.setAttribute('height', geom.height);
      baseRect.setAttribute('fill', includes.length === 0 ? 'white' : 'black');
      mask.appendChild(baseRect);
      
      if (includes.length > 0) {
        let parent = mask;
        for (let i = 0; i < includes.length - 1; i++) {
          const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
          g.setAttribute('clip-path', `url(#${svgId(includes[i])})`);
          parent.appendChild(g);
          parent = g;
        }
        const includeRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        includeRect.setAttribute('x', '0');
        includeRect.setAttribute('y', '0');
        includeRect.setAttribute('width', geom.width);
        includeRect.setAttribute('height', geom.height);
        includeRect.setAttribute('fill', 'white');
        includeRect.setAttribute('clip-path', `url(#${svgId(includes[includes.length - 1])})`);
        parent.appendChild(includeRect);
      }
      
      excludes.forEach(ex => {
        const excludeRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        excludeRect.setAttribute('x', '0');
        excludeRect.setAttribute('y', '0');
        excludeRect.setAttribute('width', geom.width);
        excludeRect.setAttribute('height', geom.height);
        excludeRect.setAttribute('fill', 'black');
        excludeRect.setAttribute('clip-path', `url(#${svgId(ex)})`);
        mask.appendChild(excludeRect);
      });
      
      defs.appendChild(mask);
      return maskId;
    }

    function createUnionMask(regions) {
      maskCounter++;
      const maskId = 'maskUnion_' + maskCounter;
      const mask = document.createElementNS('http://www.w3.org/2000/svg', 'mask');
      mask.setAttribute('id', svgId(maskId));
      
      const baseRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      baseRect.setAttribute('x', '0');
      baseRect.setAttribute('y', '0');
      baseRect.setAttribute('width', geom.width);
      baseRect.setAttribute('height', geom.height);
      baseRect.setAttribute('fill', 'black');
      mask.appendChild(baseRect);
      
      regions.forEach(inc => {
        const incRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        incRect.setAttribute('x', '0');
        incRect.setAttribute('y', '0');
        incRect.setAttribute('width', geom.width);
        incRect.setAttribute('height', geom.height);
        incRect.setAttribute('fill', 'white');
        incRect.setAttribute('clip-path', `url(#${svgId(inc)})`);
        mask.appendChild(incRect);
      });
      
      defs.appendChild(mask);
      return maskId;
    }

    function createAcorBCMask() {
      maskCounter++;
      const maskId = 'maskAcorBC_' + maskCounter;
      const mask = document.createElementNS('http://www.w3.org/2000/svg', 'mask');
      mask.setAttribute('id', svgId(maskId));
      
      const baseRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      baseRect.setAttribute('x', '0');
      baseRect.setAttribute('y', '0');
      baseRect.setAttribute('width', geom.width);
      baseRect.setAttribute('height', geom.height);
      baseRect.setAttribute('fill', 'white');
      mask.appendChild(baseRect);
      
      const exclA = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      exclA.setAttribute('x', '0');
      exclA.setAttribute('y', '0');
      exclA.setAttribute('width', geom.width);
      exclA.setAttribute('height', geom.height);
      exclA.setAttribute('fill', 'black');
      exclA.setAttribute('clip-path', `url(#${svgId('clipA')})`);
      mask.appendChild(exclA);
      
      const gBC = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      gBC.setAttribute('clip-path', `url(#${svgId('clipB')})`);
      const bcRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      bcRect.setAttribute('x', '0');
      bcRect.setAttribute('y', '0');
      bcRect.setAttribute('width', geom.width);
      bcRect.setAttribute('height', geom.height);
      bcRect.setAttribute('fill', 'white');
      bcRect.setAttribute('clip-path', `url(#${svgId('clipC')})`);
      gBC.appendChild(bcRect);
      mask.appendChild(gBC);
      
      defs.appendChild(mask);
      return maskId;
    }

    function createIntersectionUnionMask(intersectRegion, unionRegions) {
      maskCounter++;
      const maskId = 'maskIntUn_' + maskCounter;
      const mask = document.createElementNS('http://www.w3.org/2000/svg', 'mask');
      mask.setAttribute('id', svgId(maskId));
      
      const baseRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      baseRect.setAttribute('x', '0');
      baseRect.setAttribute('y', '0');
      baseRect.setAttribute('width', geom.width);
      baseRect.setAttribute('height', geom.height);
      baseRect.setAttribute('fill', 'black');
      mask.appendChild(baseRect);
      
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('clip-path', `url(#${svgId(intersectRegion)})`);
      
      unionRegions.forEach(inc => {
        const incRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        incRect.setAttribute('x', '0');
        incRect.setAttribute('y', '0');
        incRect.setAttribute('width', geom.width);
        incRect.setAttribute('height', geom.height);
        incRect.setAttribute('fill', 'white');
        incRect.setAttribute('clip-path', `url(#${svgId(inc)})`);
        g.appendChild(incRect);
      });
      
      mask.appendChild(g);
      defs.appendChild(mask);
      return maskId;
    }

    function fillMaskedRect(maskId, fill, opacity) {
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', '0');
      rect.setAttribute('y', '0');
      rect.setAttribute('width', geom.width);
      rect.setAttribute('height', geom.height);
      rect.setAttribute('fill', fill);
      rect.setAttribute('fill-opacity', opacity);
      rect.setAttribute('mask', `url(#${svgId(maskId)})`);
      highlightGroup.appendChild(rect);
      const hatched = rect.cloneNode();
      hatched.setAttribute('fill', `url(#${svgId('hatch')})`);
      hatched.setAttribute('fill-opacity', '1');
      hatched.setAttribute('data-hatch', '');
      highlightGroup.appendChild(hatched);
    }

    if (highlight === 'A') {
      fillMaskedRect(createMask(['clipA'], []), '#fbbf24', '0.75');
    } else if (highlight === 'B') {
      fillMaskedRect(createMask(['clipB'], []), '#fbbf24', '0.75');
    } else if (highlight === 'C') {
      fillMaskedRect(createMask(['clipC'], []), '#fbbf24', '0.75');
    } else if (highlight === 'Ac') {
      fillMaskedRect(createMask([], ['clipA']), '#fbbf24', '0.75');
    } else if (highlight === 'Bc') {
      fillMaskedRect(createMask([], ['clipB']), '#fbbf24', '0.75');
    } else if (highlight === 'Cc') {
      fillMaskedRect(createMask([], ['clipC']), '#fbbf24', '0.75');
    } else if (highlight === 'AB') {
      fillMaskedRect(createMask(['clipA', 'clipB'], []), '#fbbf24', '0.75');
    } else if (highlight === 'AC') {
      fillMaskedRect(createMask(['clipA', 'clipC'], []), '#fbbf24', '0.75');
    } else if (highlight === 'BC') {
      fillMaskedRect(createMask(['clipB', 'clipC'], []), '#fbbf24', '0.75');
    } else if (highlight === 'AorB') {
      fillMaskedRect(createUnionMask(['clipA', 'clipB']), '#fbbf24', '0.75');
    } else if (highlight === 'AorC') {
      fillMaskedRect(createUnionMask(['clipA', 'clipC']), '#fbbf24', '0.75');
    } else if (highlight === 'BorC') {
      fillMaskedRect(createUnionMask(['clipB', 'clipC']), '#fbbf24', '0.75');
    } else if (highlight === 'ABC') {
      fillMaskedRect(createMask(['clipA', 'clipB', 'clipC'], []), '#fbbf24', '0.75');
    } else if (highlight === 'AorBorC') {
      fillMaskedRect(createUnionMask(['clipA', 'clipB', 'clipC']), '#fbbf24', '0.75');
    } else if (highlight === 'ABc') {
      fillMaskedRect(createMask(['clipA'], ['clipB']), '#fbbf24', '0.75');
    } else if (highlight === 'AcB') {
      fillMaskedRect(createMask(['clipB'], ['clipA']), '#fbbf24', '0.75');
    } else if (highlight === 'AcBC') {
      fillMaskedRect(createMask(['clipB', 'clipC'], ['clipA']), '#fbbf24', '0.75');
    } else if (highlight === 'AcorBC') {
      fillMaskedRect(createAcorBCMask(), '#fbbf24', '0.75');
    } else if (highlight === 'S') {
      fillMaskedRect(createMask([], []), '#fbbf24', '0.75');
    } else if (highlight === 'empty') {
      // empty is not highlighted
    } else if (highlight === 'PA_B') {
      fillMaskedRect(createMask(['clipB'], []), 'cyan', '0.5');
      fillMaskedRect(createMask(['clipA', 'clipB'], []), '#fbbf24', '0.75');
    } else if (highlight === 'PAc_B') {
      fillMaskedRect(createMask(['clipB'], []), 'cyan', '0.5');
      fillMaskedRect(createMask(['clipB'], ['clipA']), '#fbbf24', '0.75');
    } else if (highlight === 'PB_A') {
      fillMaskedRect(createMask(['clipA'], []), 'cyan', '0.5');
      fillMaskedRect(createMask(['clipA', 'clipB'], []), '#fbbf24', '0.75');
    } else if (highlight === 'PA_BC') {
      fillMaskedRect(createMask(['clipB', 'clipC'], []), 'cyan', '0.5');
      fillMaskedRect(createMask(['clipA', 'clipB', 'clipC'], []), '#fbbf24', '0.75');
    } else if (highlight === 'PAc_BC') {
      fillMaskedRect(createMask(['clipB', 'clipC'], []), 'cyan', '0.5');
      fillMaskedRect(createMask(['clipB', 'clipC'], ['clipA']), '#fbbf24', '0.75');
    } else if (highlight === 'PA_BorC') {
      fillMaskedRect(createUnionMask(['clipB', 'clipC']), 'cyan', '0.5');
      fillMaskedRect(createIntersectionUnionMask('clipA', ['clipB', 'clipC']), '#fbbf24', '0.75');
    }
    
    svg.appendChild(highlightGroup);
    
    // Draw Universal Set S bounding box and label
    const sBox = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    sBox.setAttribute('x', '2');
    sBox.setAttribute('y', '2');
    sBox.setAttribute('width', geom.width - 4);
    sBox.setAttribute('height', geom.height - 4);
    sBox.setAttribute('fill', 'none');
    sBox.setAttribute('stroke', '#64748b');
    sBox.setAttribute('stroke-width', '1');
    svg.appendChild(sBox);
    
    const sLabel = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    sLabel.setAttribute('x', '10');
    sLabel.setAttribute('y', '20');
    sLabel.setAttribute('fill', 'currentColor');
    sLabel.setAttribute('font-size', '16');
    sLabel.setAttribute('font-weight', 'bold');
    sLabel.textContent = 'S';
    svg.appendChild(sLabel);

    // Draw circles (outline only)
    const circleA = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circleA.setAttribute('cx', geom.xA);
    circleA.setAttribute('cy', geom.yA);
    circleA.setAttribute('r', geom.rA);
    circleA.setAttribute('fill', 'none');
    circleA.style.stroke = '#3b82f6';
    circleA.setAttribute('stroke-width', '2');
    circleA.setAttribute('data-testid', 'circle-a');
    svg.appendChild(circleA);
    
    const circleB = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circleB.setAttribute('cx', geom.xB);
    circleB.setAttribute('cy', geom.yB);
    circleB.setAttribute('r', geom.rB);
    circleB.setAttribute('fill', 'none');
    circleB.style.stroke = '#f43f5e';
    circleB.setAttribute('stroke-width', '2');
    circleB.setAttribute('data-testid', 'circle-b');
    svg.appendChild(circleB);
    
    if (sets === 3) {
      const circleC = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circleC.setAttribute('cx', geom.xC);
      circleC.setAttribute('cy', geom.yC);
      circleC.setAttribute('r', geom.rC);
      circleC.setAttribute('fill', 'none');
      circleC.style.stroke = getCSSVar('--widget-venn-c', container);
      circleC.setAttribute('stroke-width', '2');
      circleC.setAttribute('data-testid', 'circle-c');
      svg.appendChild(circleC);
    }
    
    // Labels
    const labelA = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    labelA.setAttribute('x', geom.xA - (sets === 3 ? 0 : geom.rA * 0.6));
    labelA.setAttribute('y', geom.yA - (sets === 3 ? geom.rA * 0.6 : 0));
    labelA.setAttribute('text-anchor', 'middle');
    labelA.setAttribute('dominant-baseline', 'middle');
    labelA.style.fill = 'currentColor';
    labelA.setAttribute('font-size', '1.5rem');
    labelA.setAttribute('font-weight', 'bold');
    labelA.textContent = 'A';
    labelA.setAttribute('data-testid', 'label-a');
    svg.appendChild(labelA);
    
    const labelB = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    labelB.setAttribute('x', geom.xB + (sets === 3 ? -geom.rB * 0.6 : geom.rB * 0.6));
    labelB.setAttribute('y', geom.yB + (sets === 3 ? geom.rB * 0.4 : 0));
    labelB.setAttribute('text-anchor', 'middle');
    labelB.setAttribute('dominant-baseline', 'middle');
    labelB.style.fill = 'currentColor';
    labelB.setAttribute('font-size', '1.5rem');
    labelB.setAttribute('font-weight', 'bold');
    labelB.textContent = 'B';
    labelB.setAttribute('data-testid', 'label-b');
    svg.appendChild(labelB);
    
    if (sets === 3) {
      const labelC = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      labelC.setAttribute('x', geom.xC + geom.rC * 0.6);
      labelC.setAttribute('y', geom.yC + geom.rC * 0.4);
      labelC.setAttribute('text-anchor', 'middle');
      labelC.setAttribute('dominant-baseline', 'middle');
      labelC.style.fill = 'currentColor';
      labelC.setAttribute('font-size', '1.5rem');
      labelC.setAttribute('font-weight', 'bold');
      labelC.textContent = 'C';
      labelC.setAttribute('data-testid', 'label-c');
      svg.appendChild(labelC);
    }

    // Screen readers: describe the diagram, hide the drawing, and expose
    // each circle as a control moved with the arrow keys.
    const shown = highlightOptions.find(o => o.value === highlight)?.label ?? highlight;
    svg.setAttribute('aria-label',
      `Venn diagram of ${sets === 3 ? 'A, B and C' : 'A and B'} in S, ${shown} highlighted. ` +
      'Tab to a circle and use the arrow keys to move it.');
    for (const child of svg.children) {
      const name = { 'circle-a': 'A', 'circle-b': 'B', 'circle-c': 'C' }[child.getAttribute('data-testid')];
      if (!name) {
        child.setAttribute('aria-hidden', 'true');
        continue;
      }
      child.dataset.circle = name;
      child.setAttribute('tabindex', '0');
      child.setAttribute('role', 'button');
      child.setAttribute('aria-roledescription', 'movable circle');
      child.setAttribute('aria-label', `Circle ${name}`);
      child.style.outline = 'none';
    }
  }
  
  /**
   * Update highlight region only (without full re-render)
   */
  function updateHighlight() {
    renderVenn();
  }
  
  // Append container to element
  linkLabels(container);
  el.appendChild(container);
  
  // Initial render
  renderVenn();
  // The picture is drawn from the pairwise overlaps; it can overfill S
  // even when the numbers fit.
  if (inconsistent || overflow() > OVERFLOW_TOL) {
    shrinkToFit();
    updateProbsFromCoords();
    renderVenn();
  }
  updateProbDisplay();
  updateButtons();
  
  // Drag handling
  let dragging = null;
  let dragOffset = { x: 0, y: 0 };
  let dragPointerId = null;
  
  // Which circle (if any) is under client point (clientX, clientY).
  // Overlaps go to the circle whose center is nearest.
  function circleAt(clientX, clientY) {
    if (!currentGeom) return null;
    const rect = svg.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const names = sets === 3 ? ['A', 'B', 'C'] : ['A', 'B'];
    let hit = null;
    let minDist = Infinity;
    for (const name of names) {
      const dist = Math.hypot(x - coords[`x${name}`], y - coords[`y${name}`]);
      if (dist <= currentGeom[`r${name}`] && dist < minDist) {
        hit = name;
        minDist = dist;
      }
    }
    return hit ? { name: hit, x, y } : null;
  }

  // Pointer events cover mouse, touch and pen.
  function handlePointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const hit = circleAt(e.clientX, e.clientY);
    if (!hit) return;
    dragging = hit.name;
    dragPointerId = e.pointerId;
    dragOffset = { x: hit.x - coords[`x${hit.name}`], y: hit.y - coords[`y${hit.name}`] };
    e.preventDefault(); // Prevent text selection while dragging
  }

  // A touch that starts on a circle drags it instead of scrolling the page;
  // touches elsewhere on the diagram still scroll.
  function handleTouchStart(e) {
    const t = e.touches[0];
    if (e.touches.length === 1 && circleAt(t.clientX, t.clientY)) e.preventDefault();
  }

  function handlePointerMove(e) {
    if (!dragging) {
      if (e.pointerType !== 'touch') {
        svg.style.cursor = circleAt(e.clientX, e.clientY) ? 'grab' : 'default';
      }
      return;
    }
    if (e.pointerId !== dragPointerId) return;
    svg.style.cursor = 'grabbing';
    const rect = svg.getBoundingClientRect();
    const x = e.clientX - rect.left - dragOffset.x;
    const y = e.clientY - rect.top - dragOffset.y;
    
    moveCircle(dragging, x, y);
    
    updateProbsFromCoords();
    renderVenn();
    updateProbDisplay();
  }
  
  function handlePointerUp(e) {
    if (e.pointerId !== dragPointerId) return;
    dragging = null;
    dragPointerId = null;
    svg.style.cursor = 'default';
  }
  
  /**
   * Keep the picture consistent with P(X∩Y) ≥ P(X) + P(Y) − 1: move circle
   * `moving` toward any circle it is too far from to overlap that much.
   */
  function pullTogether(moving) {
    if (!coords) return;
    const geom = computeGeometry();
    const C2 = Math.PI * geom.C * geom.C;
    const p = { A: pa, B: pb, C: pc };
    const r = { A: geom.rA, B: geom.rB, C: geom.rC };
    const names = sets === 3 ? ['A', 'B', 'C'] : ['A', 'B'];
    for (let pass = 0; pass < 3; pass++) {
      for (const other of names) {
        if (other === moving) continue;
        const minOverlap = p[moving] + p[other] - 1;
        if (minOverlap <= 0) continue;
        const dMax = maxDistanceForOverlap(r[moving], r[other], minOverlap * C2);
        const dx = coords[`x${moving}`] - coords[`x${other}`];
        const dy = coords[`y${moving}`] - coords[`y${other}`];
        const d = Math.hypot(dx, dy);
        if (d > dMax) {
          coords[`x${moving}`] = coords[`x${other}`] + dx * dMax / d;
          coords[`y${moving}`] = coords[`y${other}`] + dy * dMax / d;
        }
      }
    }
  }

  function updateProbsFromCoords() {
    const geom = computeGeometry();
    const C2 = Math.PI * geom.C * geom.C;
    
    const dAB = Math.hypot(coords.xA - coords.xB, coords.yA - coords.yB);
    const areaAB = circleIntersectionArea(geom.rA, geom.rB, dAB);
    pab = clampPair(pa, pb, areaAB / C2);
    model.set('pab', pab);

    if (sets === 3) {
      const dAC = Math.hypot(coords.xA - coords.xC, coords.yA - coords.yC);
      const dBC = Math.hypot(coords.xB - coords.xC, coords.yB - coords.yC);
      
      const areaAC = circleIntersectionArea(geom.rA, geom.rC, dAC);
      const areaBC = circleIntersectionArea(geom.rB, geom.rC, dBC);
      
      pac = clampPair(pa, pc, areaAC / C2);
      pbc = clampPair(pb, pc, areaBC / C2);
      
      const areaABC = get3CircleIntersectionArea(geom);
      pabc = Math.max(0, Math.min(pab, pac, pbc, areaABC / C2));
      
      model.set('pac', pac);
      model.set('pbc', pbc);
      model.set('pabc', pabc);
    }
  }

  // Keyboard: arrow keys move the focused circle (Shift for bigger steps).
  const KEY_STEPS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  function handleKeyDown(e) {
    const name = e.target.dataset?.circle;
    const step = KEY_STEPS[e.key];
    if (!name || !step || !coords) return;
    e.preventDefault();
    const size = e.shiftKey ? 20 : 4;
    const geom = computeGeometry();
    moveCircle(name,
      Math.max(0, Math.min(geom.width, coords[`x${name}`] + step[0] * size)),
      Math.max(0, Math.min(geom.height, coords[`y${name}`] + step[1] * size)));
    updateProbsFromCoords();
    renderVenn();
    updateProbDisplay();
    svg.querySelector(`[data-circle="${name}"]`)?.focus();
  }

  // Show keyboard focus by thickening the focused circle's outline.
  function handleFocusIn(e) {
    if (e.target.dataset?.circle) e.target.setAttribute('stroke-width', '5');
  }
  function handleFocusOut(e) {
    if (e.target.dataset?.circle) e.target.setAttribute('stroke-width', '2');
  }

  svg.addEventListener('keydown', handleKeyDown);
  svg.addEventListener('focusin', handleFocusIn);
  svg.addEventListener('focusout', handleFocusOut);
  svg.addEventListener('pointerdown', handlePointerDown);
  svg.addEventListener('touchstart', handleTouchStart, { passive: false });
  window.addEventListener('pointermove', handlePointerMove);
  window.addEventListener('pointerup', handlePointerUp);
  window.addEventListener('pointercancel', handlePointerUp);
  
  // Cleanup
  return () => {
    cleanupDarkMode();
    svg.removeEventListener('keydown', handleKeyDown);
    svg.removeEventListener('focusin', handleFocusIn);
    svg.removeEventListener('focusout', handleFocusOut);
    svg.removeEventListener('pointerdown', handlePointerDown);
    svg.removeEventListener('touchstart', handleTouchStart);
    window.removeEventListener('pointermove', handlePointerMove);
    window.removeEventListener('pointerup', handlePointerUp);
    window.removeEventListener('pointercancel', handlePointerUp);
  };
}

export default { render };
