// Les ampoules autour de l'écran, en chenillard. Renvoie une fonction qui arrête le chenillard.
export function startBulbs(box) {
  function draw() {
    const w = innerWidth, h = innerHeight, m = innerWidth <= 600 ? 12 : 18, step = innerWidth < 600 ? 34 : 46;
    const pts = [];
    const nx = Math.max(2, Math.round((w - 2 * m) / step)), ny = Math.max(2, Math.round((h - 2 * m) / step));
    for (let i = 0; i <= nx; i++) pts.push([m + (i * (w - 2 * m)) / nx, m], [m + (i * (w - 2 * m)) / nx, h - m]);
    for (let j = 1; j < ny; j++) pts.push([m, m + (j * (h - 2 * m)) / ny], [w - m, m + (j * (h - 2 * m)) / ny]);
    box.innerHTML = pts
      .map(([x, y]) => {
        const k = Math.round(((Math.atan2(y - h / 2, x - w / 2) + Math.PI) / (2 * Math.PI)) * 60);
        return `<i data-k="${k % 3}" style="left:${x}px;top:${y}px"></i>`;
      })
      .join("");
  }
  draw();
  addEventListener("resize", draw);
  let phase = 0;
  box.dataset.phase = phase;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const chase = setInterval(() => {
    phase = (phase + 1) % 3;
    box.dataset.phase = phase;
  }, 160);
  return () => clearInterval(chase);
}
