import { askFirst } from '@/start/questions';
import { LEAVING } from '~/areas/signin/leaving';

// The program takes a while to come, and what every page begins with is asked meanwhile.
const isLeaving = () => {
  try {
    return window.localStorage.getItem(LEAVING) !== null;
  } catch {
    return false;
  }
};

if (!isLeaving()) askFirst();
if (navigator.language.startsWith('sv')) void import('~/areas/swedish');
if (window.location.pathname.startsWith('/objects/'))
  void import('~/pages/object-record/RecordIndexPage');
void import('~/main');
