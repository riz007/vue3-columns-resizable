import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, nextTick, ref, type App } from 'vue';
import Plugin from '../src/plugins/vue3-columns-resizable';

const WIDTH = 100;
const HEIGHT = 40;

let app: App | undefined;
let columns = ref<string[]>([]);
let onResized = vi.fn();

function mount(
  template = `
    <table v-columns-resizable @column-resized="onResized">
      <thead><tr><th v-for="c in columns" :key="c">{{ c }}</th></tr></thead>
    </table>`
) {
  const root = document.body.appendChild(document.createElement('div'));
  app = createApp(
    defineComponent({ template, setup: () => ({ columns, onResized }) })
  );
  app.use(Plugin).mount(root);
}

const bars = () => [
  ...document.querySelectorAll<HTMLElement>('.columns-resize-bar'),
];
const lefts = () => bars().map((bar) => bar.style.left);
const widths = () =>
  [...document.querySelectorAll('th')].map((th) => th.style.width);

function pointer(type: string, clientX = 0, init: PointerEventInit = {}) {
  return new PointerEvent(type, {
    clientX,
    pointerId: 1,
    isPrimary: true,
    ...init,
  });
}

function drag(index: number, delta: number) {
  const bar = bars()[index]!;
  bar.dispatchEvent(pointer('pointerdown', 0));
  bar.dispatchEvent(pointer('pointermove', delta));
  bar.dispatchEvent(pointer('lostpointercapture', delta));
}

beforeEach(() => {
  columns = ref(['A', 'B', 'C']);
  onResized = vi.fn();
  Element.prototype.setPointerCapture = vi.fn();

  // jsdom has no layout: lay cells out in a row, honouring inline widths.
  const widthOf = (el: Element) =>
    parseFloat((el as HTMLElement).style.width || String(WIDTH));
  const proto = HTMLElement.prototype;
  vi.spyOn(proto, 'offsetHeight', 'get').mockReturnValue(HEIGHT);
  vi.spyOn(proto, 'offsetWidth', 'get').mockImplementation(function (
    this: HTMLElement
  ) {
    return this.nodeName === 'TH' ? widthOf(this) : 3 * WIDTH;
  });
  vi.spyOn(proto, 'offsetLeft', 'get').mockImplementation(function (
    this: HTMLElement
  ) {
    if (this.nodeName !== 'TH') return 0;
    const cells = [...this.parentElement!.children];
    return cells
      .slice(0, cells.indexOf(this))
      .reduce((sum, cell) => sum + widthOf(cell), 0);
  });
});

afterEach(() => {
  app?.unmount();
  app = undefined;
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('v-columns-resizable', () => {
  it('places a full-height bar on every column boundary', () => {
    mount();
    expect(lefts()).toEqual(['96px', '196px']);
    expect(bars()[0]!.style.height).toBe(`${HEIGHT}px`);
  });

  it('follows columns added and removed after mount', async () => {
    columns.value = [];
    mount();
    expect(bars()).toHaveLength(0);

    columns.value = ['A', 'B', 'C', 'D'];
    await nextTick();
    expect(lefts()).toEqual(['96px', '196px', '296px']);

    columns.value = ['A', 'D'];
    await nextTick();
    expect(lefts()).toEqual(['96px']);
  });

  it('uses leaf columns when the header is grouped', () => {
    mount(`
      <table v-columns-resizable>
        <thead>
          <tr><th rowspan="2">Id</th><th colspan="2">Name</th></tr>
          <tr><th>First</th><th>Last</th></tr>
        </thead>
      </table>`);
    expect(bars()).toHaveLength(2);
  });

  it('moves width between neighbours and emits column-resized', () => {
    mount();
    drag(0, 30);
    expect(widths()).toEqual(['130px', '70px', '100px']);
    expect(lefts()).toEqual(['126px', '196px']);
    expect(onResized.mock.lastCall![0].detail).toEqual({
      index: 0,
      width: 130,
      nextIndex: 1,
      nextWidth: 70,
    });
  });

  it('never produces a negative width', () => {
    mount();
    drag(0, 500);
    expect(widths()).toEqual(['200px', '0px', '100px']);
    drag(0, -500);
    expect(widths()).toEqual(['0px', '200px', '100px']);
  });

  it('stops resizing once the pointer is released', () => {
    mount();
    drag(0, 30);
    bars()[0]!.dispatchEvent(pointer('pointermove', 60));
    expect(onResized).toHaveBeenCalledTimes(1);
  });

  it('ignores non-primary buttons', () => {
    mount();
    bars()[0]!.dispatchEvent(pointer('pointerdown', 0, { button: 2 }));
    bars()[0]!.dispatchEvent(pointer('pointermove', 30));
    expect(onResized).not.toHaveBeenCalled();
  });

  it('sizes cells as border-box so padding is not added on each write', () => {
    mount();
    expect(document.querySelector('th')!.style.boxSizing).toBe('border-box');
  });

  it('supports <thead> and ignores other elements', () => {
    mount(`
      <div v-columns-resizable>
        <table>
          <thead v-columns-resizable><tr><th>A</th><th>B</th></tr></thead>
        </table>
      </div>`);
    expect(bars()).toHaveLength(1);
  });

  it('removes everything it added on unmount', () => {
    mount();
    app!.unmount();
    app = undefined;
    expect(document.querySelector('.vue3-columns-resizable')).toBeNull();
  });
});
