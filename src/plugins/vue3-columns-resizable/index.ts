import type { App, Directive } from 'vue';

const BAR_WIDTH = 8;

interface Instance {
  sync: () => void;
  destroy: () => void;
}

const instances = new WeakMap<HTMLElement, Instance>();

// One <th> per column: the lowest one when the header has several rows.
function getColumnHeaders(table: HTMLTableElement): HTMLElement[] {
  const rows = Array.from(table.tHead?.rows ?? []);
  const taken = rows.map(() => new Set<number>());
  const columns: HTMLElement[] = [];

  rows.forEach((row, rowIndex) => {
    let column = 0;
    for (const cell of Array.from(row.cells)) {
      while (taken[rowIndex]?.has(column)) column++;
      const rowSpan = cell.rowSpan || rows.length;
      for (let c = column; c < column + cell.colSpan; c++) {
        for (let r = rowIndex; r < rowIndex + rowSpan; r++) taken[r]?.add(c);
        if (cell.nodeName === 'TH') columns[c] = cell;
      }
      column += cell.colSpan;
    }
  });

  return [...new Set(columns.filter(Boolean))];
}

function offsetLeftWithin(cell: HTMLElement, table: HTMLElement): number {
  let left = 0;
  let node: HTMLElement | null = cell;
  while (node && node !== table) {
    left += node.offsetLeft;
    node = node.offsetParent as HTMLElement | null;
  }
  return left;
}

function setWidth(th: HTMLElement, width: number) {
  // offsetWidth includes padding, so without border-box every write grows the cell.
  th.style.boxSizing = 'border-box';
  th.style.width = `${width}px`;
}

function create(el: HTMLElement): Instance | undefined {
  if (el.nodeName !== 'TABLE' && el.nodeName !== 'THEAD') return;

  const table = el.closest('table');
  if (!table) return;

  if (getComputedStyle(table).position === 'static') {
    table.style.position = 'relative';
  }

  const container = document.createElement('div');
  container.className = 'vue3-columns-resizable';
  container.style.cssText = 'position:relative;flex:none;width:0;height:0';

  const pinned = new WeakSet<HTMLElement>();
  let ths: HTMLElement[] = [];
  let bars: HTMLElement[] = [];

  const isRtl = () => getComputedStyle(table).direction === 'rtl';

  const pinWidths = (cells: HTMLElement[]) => {
    const widths = cells.map((th) => th.offsetWidth);
    cells.forEach((th, i) => {
      setWidth(th, widths[i]!);
      pinned.add(th);
    });
  };

  const layout = () => {
    const target = el === table ? table : table.tHead;
    if (!target || !table.offsetWidth || !target.offsetHeight) {
      container.remove();
      return;
    }
    if (container.nextSibling !== table) table.before(container);

    pinWidths(ths.filter((th) => !pinned.has(th)));

    const rtl = isRtl();
    const height = target.offsetHeight;
    const left = table.offsetLeft - container.offsetLeft - BAR_WIDTH / 2;
    const top =
      table.offsetTop -
      container.offsetTop +
      (target === table ? 0 : target.offsetTop);
    const edges = bars.map((_, i) => {
      const next = ths[i + 1]!;
      return offsetLeftWithin(next, table) + (rtl ? next.offsetWidth : 0);
    });

    bars.forEach((bar, i) => {
      bar.style.left = `${left + edges[i]!}px`;
      bar.style.top = `${top}px`;
      bar.style.height = `${height}px`;
    });
  };

  const startResize = (bar: HTMLElement, index: number, down: PointerEvent) => {
    if (down.button !== 0 || !down.isPrimary) return;

    const th = ths[index]!;
    const nextTh = ths[index + 1]!;
    pinWidths(ths);

    const direction = isRtl() ? -1 : 1;
    const startWidth = th.offsetWidth;
    const total = startWidth + nextTh.offsetWidth;

    const onMove = (move: PointerEvent) => {
      const delta = (move.clientX - down.clientX) * direction;
      let width = Math.min(Math.max(startWidth + delta, 0), total);
      setWidth(th, width);
      setWidth(nextTh, total - width);

      // Cells cannot shrink below their content, so settle on what was rendered.
      const min = th.offsetWidth;
      const nextMin = nextTh.offsetWidth;
      if (min > width + 1) width = Math.min(min, total);
      else if (nextMin > total - width + 1) width = Math.max(total - nextMin, 0);
      setWidth(th, width);
      setWidth(nextTh, total - width);
      layout();

      el.dispatchEvent(
        new CustomEvent('column-resized', {
          detail: {
            index,
            width,
            nextIndex: index + 1,
            nextWidth: total - width,
          },
          bubbles: true,
        })
      );
    };

    bar.setPointerCapture(down.pointerId);
    bar.addEventListener('pointermove', onMove);
    bar.addEventListener(
      'lostpointercapture',
      () => bar.removeEventListener('pointermove', onMove),
      { once: true }
    );
  };

  const createBar = (index: number) => {
    const bar = document.createElement('div');
    bar.className = 'columns-resize-bar';
    bar.style.cssText = `position:absolute;width:${BAR_WIDTH}px;cursor:col-resize;z-index:1;touch-action:none;user-select:none;-webkit-user-select:none`;
    bar.addEventListener('pointerdown', (e) => startResize(bar, index, e));
    return bar;
  };

  // jsdom has no ResizeObserver.
  const resizeObserver =
    typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(layout);

  const sync = () => {
    const current = getColumnHeaders(table);
    const changed =
      current.length !== ths.length || current.some((th, i) => th !== ths[i]);

    if (changed) {
      ths = current;
      bars = ths.slice(1).map((_, i) => createBar(i));
      container.replaceChildren(...bars);
      resizeObserver?.disconnect();
      [table, ...ths].forEach((node) => resizeObserver?.observe(node));
    }
    layout();
  };

  const mutationObserver = new MutationObserver(sync);
  mutationObserver.observe(table, { childList: true, subtree: true });
  resizeObserver?.observe(table);
  sync();

  return {
    sync,
    destroy() {
      mutationObserver.disconnect();
      resizeObserver?.disconnect();
      container.remove();
    },
  };
}

const columnsResizableDirective: Directive<HTMLElement> = {
  mounted(el) {
    const instance = create(el);
    if (instance) instances.set(el, instance);
  },

  updated(el) {
    instances.get(el)?.sync();
  },

  unmounted(el) {
    instances.get(el)?.destroy();
    instances.delete(el);
  },
};

export default {
  install(app: App) {
    app.directive('columns-resizable', columnsResizableDirective);
  },
};
