'use strict';
// (1.7.2, the user: "say under each setting whether it stays or shows only for a moment") when each HUD feature or alert shows,
// in one line, for the settings of the car and of the phone app: S stays while it lasts, B goes by itself after a moment.
// [feature or setting, the setting's value it holds for ('' any), S / B, text]; the first that fits.
const LIST = [
    ['LaneLines', '', 'S', 'While driving with lane lines in sight'],
    ['Headway', '', 'S', 'While there is a car ahead'],
    ['Light', '', 'S', 'While there is a traffic light ahead'],
    ['CarAlert', '', 'S', 'While speeding, in a school zone or near a speed camera'],
    ['Msg', '', 'B', 'When a call or a message comes'],
    ['Kakao', '', 'B', 'When a KakaoTalk message comes'],
    ['Sms', '', 'B', 'When a text message comes'],
    ['Tel', '', 'B', 'While a call rings'],
    ['Weather', 'hudWeather=always', 'S', 'Always shown'],
    ['Weather', 'hudWeather=change', 'B', 'A few seconds when it turns to rain, snow or fog'],
    ['Music', 'hudMusic=on', 'S', 'While a song plays'],
    ['Music', 'hudMusic=change', 'B', '3 s when a new song starts'],
    ['Turn', '', 'S', 'While a turn signal or the hazards flash'],
    ['Blind', '', 'S', 'While a car is beside or behind in the next lane'],
    ['Guide', '', 'S', 'During route guidance; the traffic light also without'],
    ['Direction', '', 'S', 'During route guidance'],
    ['Text', '', 'S', 'During route guidance'],
    ['Dest', '', 'S', 'During route guidance'],
    ['Lanes', '', 'S', 'When the guidance tells the lanes'],
    ['ZoomMap', 'hudZoomMapAt=1000', 'S', 'From 1000 m before a turn of the phone\'s guidance'],
    ['ZoomMap', 'hudZoomMapAt=500', 'S', 'From 500 m before a turn of the phone\'s guidance'],
    ['ZoomMap', '', 'S', 'From 300 m before a turn of the phone\'s guidance'],
    ['Pdc', '', 'S', 'From R until you have parked'],
    ['Door', '', 'S', 'While a door, the hood or the trunk is open'],
    ['Launch', '', 'S', 'Always while switched on'],
    ['Hour', '', 'B', 'On the hour, 1 min, with a clock shown'],   // (1.7.58)
    ['Danger', '', 'B', 'Only when there is a danger'],
    ['hudCutin', '', 'B', 'Up to 2 s when a car cuts in'],
    ['hudVru', '', 'B', 'Up to 2 s with a pedestrian or cyclist ahead'],
    ['hudTpms', 'hudTpmsShow=10s', 'B', '10 s at each start with a tyre low'],
    ['hudTpms', '', 'S', 'While a tyre is low'],
    ['hudIce', 'hudIceShow=10s', 'B', '10 s at each start when it is cold outside'],
    ['hudIce', '', 'S', 'While it is cold outside'],
    ['hudIceCold', 'hudIceShow=10s', 'B', '10 s at each start with cold tyres'],
    ['hudIceCold', '', 'S', 'While the tyres are cold'],
    ['hudRest', '', 'B', '10 s after driving long'],
    ['hudBattery', '', 'B', '10 s after the start with the battery low'],
    ['hudDpf', 'hudDpfShow=10s', 'B', '10 s as a DPF regeneration starts, and as it ends'],
    ['hudDpf', '', 'S', 'While the DPF is being regenerated'],
    ['hudWarm', 'hudWarmShow=10s', 'B', '10 s at each start with the engine cold'],
    ['hudWarm', '', 'S', 'Until the engine oil is warm'],
];
const KEYS = { hudLaneLines: 'LaneLines', hudHeadway: 'Headway', hudTrafficLight: 'Light', hudCarAlerts: 'CarAlert', hudMsg: 'Msg', hudWeather: 'Weather', hourAlert: 'Hour', hudMusic: 'Music', turn: 'Turn', navDisplayMode: 'Direction', hudPdc: 'Pdc', hudZoomMap: 'ZoomMap', hudDoorAlert: 'Door', hudLaunch: 'Launch', hudDanger: 'Danger', Warm: 'hudWarm' };
/** '' where there is nothing to say. key: a feature (arrange-boxes.js) or its settings row. */
function when(key, cfg) {
    const k = KEYS[key] || key, l = LIST.filter((x) => x[0] === k), r = l.find((x) => { const [s, v] = x[1].split('='); return !s || String(cfg[s]) === v; }) || l[0], { tr } = require('./strings');
    return r ? tr(r[2] === 'S' ? 'Stays' : 'A moment') + ' · ' + tr(r[3]) : '';
}
module.exports = { when, LIST };
