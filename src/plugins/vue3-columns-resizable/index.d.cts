import type { App } from 'vue';

declare const plugin: {
  install(app: App): void;
};
export = plugin;
