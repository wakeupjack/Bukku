import '@fontsource-variable/inter';
import { mount } from 'svelte';
import { initFramework7 } from './app/f7-init';
import { isNativePlatform } from './platform/device';
import App from './app/App.svelte';

if (isNativePlatform()) {
  document.documentElement.classList.add('is-native-app');
}

initFramework7();

const target = document.getElementById('app');
if (target) {
  mount(App, { target });
}
