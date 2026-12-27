# vue3-columns-resizable

[![npm version](https://img.shields.io/npm/v/vue3-columns-resizable.svg)](https://www.npmjs.com/package/vue3-columns-resizable)
[![license](https://img.shields.io/npm/l/vue3-columns-resizable.svg)](https://github.com/riz007/vue3-columns-resizable/blob/main/LICENSE)

A Vue 3 directive that lets users resize HTML table columns by dragging the edges between them.

- Works on a plain `<table>` or `<thead>`, with no wrapper component
- Mouse, touch and pen input
- Keeps up when columns are added, removed or reordered
- Supports grouped headers and right-to-left tables
- Includes TypeScript types, and has no dependencies besides Vue

## Contents

- [Install](#install)
- [Quick start](#quick-start)
- [Usage](#usage)
- [The `column-resized` event](#the-column-resized-event)
- [Recipes](#recipes)
- [How it works](#how-it-works)
- [Limitations](#limitations)
- [Troubleshooting](#troubleshooting)
- [Upgrading from 1.0.x](#upgrading-from-10x)
- [Development](#development)

## Install

```bash
npm install vue3-columns-resizable
```

```bash
yarn add vue3-columns-resizable
```

Vue 3 is a peer dependency, so the package uses the copy already in your app.

### From a CDN

```html
<script src="https://unpkg.com/vue@3"></script>
<script src="https://unpkg.com/vue3-columns-resizable@1"></script>
<script>
  Vue.createApp({ /* ... */ }).use(Vue3ColumnsResizable).mount('#app');
</script>
```

## Quick start

Register the plugin once:

```ts
// main.ts
import { createApp } from 'vue';
import ColumnsResizable from 'vue3-columns-resizable';
import App from './App.vue';

createApp(App).use(ColumnsResizable).mount('#app');
```

Then add `v-columns-resizable` to a table:

```vue
<template>
  <table v-columns-resizable>
    <thead>
      <tr>
        <th>Name</th>
        <th>Age</th>
        <th>City</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Emma</td>
        <td>18</td>
        <td>Bangkok</td>
      </tr>
    </tbody>
  </table>
</template>
```

The drag handles are invisible until you [style them](#show-the-handles), but the cursor changes when it is over one.

## Usage

The directive takes no value or modifiers. Where you put it decides how tall the handles are:

| Element   | Handles cover         |
| --------- | --------------------- |
| `<table>` | The full table height |
| `<thead>` | The header only       |

On any other element it does nothing.

The table needs a `<thead>` with `<th>` cells. There is one handle between each pair of neighbouring columns, and none after the last column.

## The `column-resized` event

A native `CustomEvent`, sent repeatedly while the user drags. It fires on the element that has the directive, and it bubbles.

| `event.detail` | Type     | Description                                 |
| -------------- | -------- | ------------------------------------------- |
| `index`        | `number` | Column to the left of the handle, from zero |
| `width`        | `number` | Its new width in pixels                     |
| `nextIndex`    | `number` | The neighbouring column, always `index + 1` |
| `nextWidth`    | `number` | The neighbour's new width in pixels         |

In right-to-left tables, `index` is the column to the right of the handle.

Widths include padding and border, and can be fractional.

```vue
<script setup lang="ts">
interface ColumnResize {
  index: number;
  width: number;
  nextIndex: number;
  nextWidth: number;
}

function onColumnResized(event: CustomEvent<ColumnResize>) {
  const { index, width } = event.detail;
  console.log(`Column ${index} is now ${width}px wide`);
}
</script>

<template>
  <table v-columns-resizable @column-resized="onColumnResized">
    <thead>
      <tr>
        <th>Name</th>
        <th>Age</th>
      </tr>
    </thead>
  </table>
</template>
```

## Recipes

### Show the handles

Each handle has the class `columns-resize-bar`. The directive adds handles outside your template, so `scoped` styles don't reach them. Use a global stylesheet or an unscoped `<style>` block:

```css
.columns-resize-bar:hover,
.columns-resize-bar:active {
  background: #1976d2;
}
```

Position, size and cursor are inline styles, so overriding those needs `!important`.

### Set a minimum width

In the default table layout, the browser keeps each column at least as wide as its content. With `table-layout: fixed`, a column can shrink until its text is hidden.

The directive has no minimum width option. To set a floor, put an element with a `min-width` inside the header cell and keep the default layout:

```html
<th><div style="min-width: 80px">Name</div></th>
```

### Save and restore widths

Read the header widths when a column is resized, then apply them the next time the table renders. `box-sizing: border-box` matters here: without it, padding is added again on every restore.

```vue
<script setup lang="ts">
import { ref } from 'vue';

const STORAGE_KEY = 'users-table-widths';

const columns = ['Name', 'Email', 'Role'];
const widths = ref<number[]>(
  JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
);

function saveWidths(event: Event) {
  const table = event.currentTarget as HTMLTableElement;
  const cells = table.querySelectorAll<HTMLElement>('thead th');
  widths.value = Array.from(cells, (th) => th.offsetWidth);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(widths.value));
}

function widthStyle(index: number) {
  const width = widths.value[index];
  return width
    ? { boxSizing: 'border-box' as const, width: `${width}px` }
    : undefined;
}
</script>

<template>
  <table v-columns-resizable @column-resized="saveWidths">
    <thead>
      <tr>
        <th
          v-for="(column, index) in columns"
          :key="column"
          :style="widthStyle(index)"
        >
          {{ column }}
        </th>
      </tr>
    </thead>
  </table>
</template>
```

The event fires on every pointer movement, so debounce the save if you send it to a server.

### Vuetify

`<v-table>` renders a `<div>` around the table, so put the directive on the `<thead>` inside it:

```vue
<template>
  <v-table>
    <thead v-columns-resizable>
      <tr>
        <th v-for="column in columns" :key="column">{{ column }}</th>
      </tr>
    </thead>
    <tbody>
      <!-- rows -->
    </tbody>
  </v-table>
</template>
```

### Nuxt

Register it in a plugin that runs on both server and client:

```ts
// plugins/columns-resizable.ts
import ColumnsResizable from 'vue3-columns-resizable';

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.use(ColumnsResizable);
});
```

The server renders the table as usual, and the handles appear once the page is mounted in the browser.

### Grouped headers

When the header has several rows, the handles act on the lowest `<th>` of each column. This table gets two handles, around "First":

```html
<thead v-columns-resizable>
  <tr>
    <th rowspan="2">ID</th>
    <th colspan="2">Name</th>
  </tr>
  <tr>
    <th>First</th>
    <th>Last</th>
  </tr>
</thead>
```

## How it works

- The directive inserts an empty `<div class="vue3-columns-resizable">` just before the table to hold the handles.
- When the table is first displayed, each header cell gets its current width as an inline style.
- Dragging a handle moves width from one column to its neighbour, so the total width of the two stays the same.
- The handles are repositioned when the table changes size, is hidden or shown, or its columns change.
- Everything the directive inserted is removed when the table is unmounted.

## Limitations

- **Keyboard:** columns can't be resized from the keyboard.
- **Component libraries:** the directive needs direct access to a `<table>` or `<thead>`. Components that render their own header, such as Vuetify's `<v-data-table>`, don't expose one.
- **Browsers:** needs Pointer Events and `ResizeObserver`, which current versions of Chrome, Edge, Firefox and Safari all have.

## Troubleshooting

**The handles don't appear.** They have no colour by default, so [style them](#show-the-handles) first. If there are still none, check that the directive is on a native `<table>` or `<thead>`, and that the header cells are `<th>` rather than `<td>`.

**"Failed to resolve directive: columns-resizable".** The plugin isn't registered on this app. Call `app.use(ColumnsResizable)` before `app.mount()`.

**A column won't get any narrower.** It has reached the width of its content. Add `table-layout: fixed` to the table to let it shrink further.

**My handle styles are ignored.** They are probably in a `<style scoped>` block. Move them to an unscoped one.

## Upgrading from 1.0.x

Version 1.1.0 needs no changes in most apps. Worth knowing:

- Vue is now a peer dependency, so the duplicate copy that 1.0.4 to 1.0.6 installed is gone.
- You can remove any `:key` you added to force the handles to appear.
- Dragging uses pointer events. Tests that simulate `mousedown` and `mousemove` need `pointerdown` and `pointermove` instead.

See the [changelog](https://github.com/riz007/vue3-columns-resizable/blob/main/CHANGELOG.md) for the full list.

## Development

Needs Node.js 24.15 or later in the 24.x line. [Corepack](https://github.com/nodejs/corepack) picks the right Yarn version.

```bash
corepack enable
yarn install
```

| Command          | What it does                       |
| ---------------- | ---------------------------------- |
| `yarn dev`       | Run the demo app                   |
| `yarn test`      | Run the tests                      |
| `yarn typecheck` | Check types in the source and demo |
| `yarn build`     | Build the package into `dist/`     |

Bug reports and pull requests are welcome on [GitHub](https://github.com/riz007/vue3-columns-resizable/issues).

To release, update `version` in `package.json`, add an entry to `CHANGELOG.md`, and merge to `main`. GitHub Actions publishes any version that isn't on npm yet.

## Credits and license

A Vue 3 rewrite of [vue-columns-resizable](https://github.com/Fuxy526/vue-columns-resizable) by [Fuxy526](https://github.com/Fuxy526), maintained by [riz007](https://github.com/riz007).

[MIT](https://github.com/riz007/vue3-columns-resizable/blob/main/LICENSE)
