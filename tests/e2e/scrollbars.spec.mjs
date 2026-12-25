// The same footer check as a visitor with visible scrollbars sees it. Test browsers hide them by default.
import { footerEdges } from './edges.mjs';
import { once, test } from './fixtures.mjs';

once();
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] }, contextOptions: { reducedMotion: 'reduce' } });
footerEdges();
