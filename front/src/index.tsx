import { begin, readsSwedish } from '@/start/begin';
import { askFirst } from '@/start/questions';
import { LEAVING } from '~/areas/signin/leaving';

// Safari before 26.4 does not count how large the program is made when it says how high the window is, nor where something stands. So a page
// would end above the edge of the window, and what opens would stand beside its place. There everything has its usual size.
const tried = document.body.appendChild(document.createElement('div'));
tried.style.cssText = 'position: absolute; width: 10px; zoom: 2';
if (tried.getBoundingClientRect().width === 10)
  document.documentElement.dataset.size = 'usual';
tried.remove();

// The program takes a while to come, and what every page begins with is asked meanwhile.
const isLeaving = () => {
  try {
    return window.localStorage.getItem(LEAVING) !== null;
  } catch {
    return false;
  }
};

if (!isLeaving()) askFirst();
if (window.location.pathname.startsWith('/objects/'))
  void import('~/pages/object-record/RecordIndexPage');
void begin(async () => {
  const [{ run }] = await Promise.all([
    import('~/main'),
    readsSwedish() ? import('~/areas/swedish') : undefined,
  ]);

  return run;
});
