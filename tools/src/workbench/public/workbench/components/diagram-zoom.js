// Diagrams zoom and pan with the mouse: every Mermaid diagram (.mermaid svg) and inline SVG diagram
// (.doc-svg svg: DOT, workflows) on the page, whenever it was rendered. One set of listeners on the
// document, so no view has to wire it up; a diagram's starting view is read on its first use.
//
//   wheel           zooms in and out around the pointer, once the diagram was clicked (so scrolling
//                   the page past a diagram still scrolls); Ctrl/⌘ + wheel or a pinch always zooms
//   drag            pans
//   double-click    back to the whole diagram
//
// Zooming changes the SVG's viewBox, not its size: the diagram stays sharp and the page does not
// move. A drag never counts as a click on a link inside the diagram.

const SELECTOR = ".mermaid svg, .doc-svg svg";
const MIN_SCALE = 0.25; // zoomed out: a quarter of the starting size
const MAX_SCALE = 20;   // zoomed in: twenty times
const views = new WeakMap(); // svg -> { home, box }
let active = null;           // the diagram clicked last: the plain wheel zooms it
let drag = null;             // { svg, x, y, box, unit, moved }
let suppressClick = false;

function diagramAt(target) {
  const svg = target instanceof Element ? target.closest("svg") : null;
  if (!svg) return null;
  // A diagram's own nested <svg> (Mermaid draws some): the outermost one is the diagram.
  let outer = svg;
  while (outer.parentElement?.closest("svg")) outer = outer.parentElement.closest("svg");
  return outer.matches(SELECTOR) ? outer : null;
}

function viewOf(svg) {
  let view = views.get(svg);
  if (!view) {
    const vb = svg.viewBox.baseVal;
    let home = vb && vb.width && vb.height ? { x: vb.x, y: vb.y, w: vb.width, h: vb.height } : null;
    if (!home) { const b = svg.getBBox(); home = { x: b.x, y: b.y, w: b.width || 1, h: b.height || 1 }; }
    view = { home, box: { ...home } };
    views.set(svg, view);
    svg.closest(".mermaid, .doc-svg")?.classList.add("diagram-zoomable");
  }
  return view;
}

function apply(svg, box) {
  viewOf(svg).box = box;
  svg.setAttribute("viewBox", `${box.x} ${box.y} ${box.w} ${box.h}`);
}

// The diagram's coordinates under a point of the screen.
function toDiagram(svg, clientX, clientY) {
  const ctm = svg.getScreenCTM();
  if (!ctm) return null;
  const p = svg.createSVGPoint();
  p.x = clientX; p.y = clientY;
  return p.matrixTransform(ctm.inverse());
}

function zoom(svg, factor, clientX, clientY) {
  const { home, box } = viewOf(svg);
  const scale = home.w / (box.w * factor);
  if (scale < MIN_SCALE || scale > MAX_SCALE) return;
  const at = toDiagram(svg, clientX, clientY) || { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  apply(svg, { x: at.x - (at.x - box.x) * factor, y: at.y - (at.y - box.y) * factor, w: box.w * factor, h: box.h * factor });
}

function activate(svg) {
  if (active === svg) return;
  active?.closest(".diagram-zoomable")?.classList.remove("diagram-zoom-active");
  active = svg;
  active?.closest(".diagram-zoomable")?.classList.add("diagram-zoom-active");
}

document.addEventListener("wheel", (event) => {
  const svg = diagramAt(event.target);
  if (!svg || !(event.ctrlKey || event.metaKey || svg === active)) return;
  event.preventDefault();
  viewOf(svg);
  // deltaMode 1 is lines, not pixels (Firefox with a mouse wheel).
  const delta = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
  zoom(svg, Math.exp(Math.max(-1, Math.min(1, delta / 300))), event.clientX, event.clientY);
}, { passive: false });

document.addEventListener("pointerdown", (event) => {
  const svg = diagramAt(event.target);
  activate(svg);
  if (!svg || event.button !== 0) return;
  const ctm = svg.getScreenCTM();
  if (!ctm) return;
  drag = { svg, x: event.clientX, y: event.clientY, box: { ...viewOf(svg).box }, unit: 1 / ctm.a, moved: false, pointerId: event.pointerId };
});

document.addEventListener("pointermove", (event) => {
  if (!drag || event.pointerId !== drag.pointerId) return;
  const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 4) return;
  if (!drag.moved) {
    drag.moved = true;
    drag.svg.setPointerCapture?.(event.pointerId);
    drag.svg.closest(".diagram-zoomable")?.classList.add("diagram-panning");
  }
  event.preventDefault();
  apply(drag.svg, { ...drag.box, x: drag.box.x - dx * drag.unit, y: drag.box.y - dy * drag.unit });
});

function endDrag(event) {
  if (!drag || event.pointerId !== drag.pointerId) return;
  if (drag.moved) {
    suppressClick = true;
    drag.svg.closest(".diagram-zoomable")?.classList.remove("diagram-panning");
  }
  drag = null;
}
document.addEventListener("pointerup", endDrag);
document.addEventListener("pointercancel", endDrag);

// The click that ends a drag is not a click on what the drag started over (a node's link).
document.addEventListener("click", (event) => {
  if (!suppressClick) return;
  suppressClick = false;
  event.preventDefault();
  event.stopPropagation();
}, true);

document.addEventListener("dblclick", (event) => {
  const svg = diagramAt(event.target);
  if (!svg) return;
  event.preventDefault();
  apply(svg, { ...viewOf(svg).home });
});

// Hovering a diagram marks it as one, with the hint (CSS), before it is first used.
document.addEventListener("pointerover", (event) => { const svg = diagramAt(event.target); if (svg) viewOf(svg); });
