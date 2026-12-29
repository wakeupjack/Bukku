import Framework7 from 'framework7/lite';
import Framework7Svelte from 'framework7-svelte';

import Dialog from 'framework7/components/dialog';
import Popup from 'framework7/components/popup';
import Sheet from 'framework7/components/sheet';
import Toast from 'framework7/components/toast';
import Preloader from 'framework7/components/preloader';
import Progressbar from 'framework7/components/progressbar';
import Tabs from 'framework7/components/tabs';
import Card from 'framework7/components/card';
import Chip from 'framework7/components/chip';
import Input from 'framework7/components/input';
import Toggle from 'framework7/components/toggle';
import Range from 'framework7/components/range';
import Searchbar from 'framework7/components/searchbar';
import PullToRefresh from 'framework7/components/pull-to-refresh';
import InfiniteScroll from 'framework7/components/infinite-scroll';
import Skeleton from 'framework7/components/skeleton';

import 'framework7/css';
import 'framework7/components/dialog/css';
import 'framework7/components/popup/css';
import 'framework7/components/sheet/css';
import 'framework7/components/toast/css';
import 'framework7/components/preloader/css';
import 'framework7/components/progressbar/css';
import 'framework7/components/tabs/css';
import 'framework7/components/card/css';
import 'framework7/components/chip/css';
import 'framework7/components/input/css';
import 'framework7/components/toggle/css';
import 'framework7/components/range/css';
import 'framework7/components/searchbar/css';
import 'framework7/components/pull-to-refresh/css';
import 'framework7/components/infinite-scroll/css';
import 'framework7/components/skeleton/css';
import 'framework7-icons/css/framework7-icons.css';

import '$lib/styles/tokens.css';
import '$lib/styles/app.css';

let initialized = false;

export function initFramework7(): void {
  if (initialized) return;
  Framework7.use([
    Dialog,
    Popup,
    Sheet,
    Toast,
    Preloader,
    Progressbar,
    Tabs,
    Card,
    Chip,
    Input,
    Toggle,
    Range,
    Searchbar,
    PullToRefresh,
    InfiniteScroll,
    Skeleton,
    Framework7Svelte
  ]);
  initialized = true;
}
