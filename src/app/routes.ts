import type { Router } from 'framework7/types';
import DiscoverPage from '$lib/pages/DiscoverPage.svelte';
import SearchPage from '$lib/pages/SearchPage.svelte';
import LibraryPage from '$lib/pages/LibraryPage.svelte';
import SettingsPage from '$lib/pages/SettingsPage.svelte';
import BookDetailPage from '$lib/pages/BookDetailPage.svelte';
import CategoryPage from '$lib/pages/CategoryPage.svelte';
import LicensesPage from '$lib/pages/LicensesPage.svelte';

export const routes: Router.RouteParameters[] = [
  {
    path: '/discover/',
    component: DiscoverPage
  },
  {
    path: '/categories/',
    component: CategoryPage
  },
  {
    path: '/search/',
    component: SearchPage
  },
  {
    path: '/library/',
    component: LibraryPage
  },
  {
    path: '/settings/',
    component: SettingsPage
  },
  {
    path: '/book/:bookId/',
    component: BookDetailPage
  },
  {
    path: '/category/:slug/',
    component: CategoryPage
  },
  {
    path: '/licenses/',
    component: LicensesPage
  }
];
