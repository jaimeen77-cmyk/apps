'use strict';
// Seats 0.8.0: the seat check with its own root helper (seats-helper); no Comfort.
require('./kit/mgu').run({ settingsUI: 'custom', background: require('./seats').start, start: require('./screen').start });
