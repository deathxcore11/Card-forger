// The line work on a sealed card and the cut-paper foreground of each
// land window. The palette, light and clouds come from the live map.
// No hidden character model or portrait is loaded to draw the reverse.
const ray = (n, a, b, w = .8) => Array.from({length:n},(_,i) =>
  '<path transform="rotate('+(i*360/n)+')" d="M0 -'+a+'V-'+(b+(i%2 ? 0 : 3))+'" stroke-width="'+w+'"/>').join('');
const star = '<path d="M0-9 2-2 7 0 2 2 0 10-2 2-7 0-2-2Z" fill="currentColor" stroke="none"/>';
const side = '<path d="M23 37h25l8-8h14l10 10 10-10h14l8 8h25M20 43h12v8h6V40M45 40l14-6m6 6 15 16 15-16m6-6 14 6M140 43h-12v8h-6V40"/><path d="M20 26h8v8h-8zm112 0h8v8h-8zM55 65l25 8 25-8M80 41V25"/><g transform="translate(80 28) scale(.64)">'+star+'</g>';
export const sealedCard =
  '<div class="reverse78" aria-hidden="true"><div></div><svg viewBox="0 0 160 240" fill="none" stroke="currentColor" stroke-width="1.3">' +
  '<path fill="#201a34" d="M15 5H145L156 16V224L145 235H15L4 224V16Z"/>' +
  '<path d="M20 13H140L148 21V219L140 227H20L12 219V21ZM20 90V62m0 88v28m120-88V62m0 88v28M16 94V58m128 36V58m0 88v36M16 146v36" opacity=".55"/>' +
  side+'<g transform="rotate(180 80 120)">'+side+'</g>'+
  '<g transform="translate(80 120)"><path d="M-64 0 -39-8 0-55 39-8 64 0 39 8 0 55-39 8Z" stroke-width=".85" fill="#483056"/>' +
  '<circle r="37" fill="#231939"/><circle r="34" stroke-width=".65"/>'+ray(32,39,41)+
  '<path d="M0-28 7-7 28 0 7 7 0 28-7 7-28 0-7-7Z" fill="#aa6256"/><path d="M0-14 12 0 0 14-12 0Z" fill="#201a34"/>'+star+'</g></svg></div>';

const lands = {
  'open-desert':
    '<path d="M0 66H6V52H9V46H27V50H31V66H36V74H40L66 82 88 77 90 71H94V65H98V49H102V43H115V52H120V104H0Z"/>' +
    '<path fill="#de8754" d="M0 81 29 76 57 84 86 79 120 76V105H0ZM9 46H26V50H19V60H15V64H9ZM102 43H113V47H108V59H102Z"/>' +
    '<path fill="#814053" d="M20 77H26V58H29V75H38V82H25ZM87 75H97V69H105V77H110V85H84Z"/>' +
    '<path fill="#ffce79" d="M29 101 59 93H73L64 90 68 87 50 83 74 87 69 90 88 94H66L53 101ZM10 69H22V71H10ZM98 64H116V66H98Z"/>' +
    '<path d="M0 84 34 89 46 93 25 95 18 101H0ZM77 101 97 92 120 88V104Z"/>',
  'ashen-orchard':
    '<path d="M0 0H9L11 36 29 20 39 19 29 26 24 38 18 43 22 69 42 80 71 79 97 70 102 50 86 43 80 27 77 20 85 25 90 38 101 41 102 0H120V105H0Z"/>' +
    '<path d="M0 0H57L45 11H39V20H22V29H0ZM120 0H70L77 10H89V16H98V24H120Z"/>'+
    '<path fill="#fcac67" d="M39 89 57 85 74 87 52 90ZM35 55H37V59H35ZM90 65H94V68H90ZM28 22H32V25H28ZM81 26H84V29H81Z"/>',
  'frostbound-archive':
    '<path d="M0 0H13V67H25V24H35V70H44V76H76V70H85V24H95V67H107V0H120V104H0Z"/>'+
    '<path fill="#bbd5fb" d="M16 100H104L88 94H32ZM36 91H84L78 87H42ZM47 84H73L69 81H51ZM22 22H38V30H22ZM82 22H98V30H82Z"/>'
};
export function landCut(id, ink) {
  if (!lands[id]) return '';
  return '<svg class="land-cut" aria-hidden="true" viewBox="0 0 120 100" preserveAspectRatio="none" fill="'+ink+'">'+lands[id]+'</svg>';
}
const phases = [
  '<circle cx="16" cy="16" r="6.5"/><g transform="translate(16 16)">'+ray(12,9,11,1.6)+'</g>',
  '<path d="M5 21H27M9 25H23M13 29H19M8 18a8 8 0 0116 0M3 14l-2-1m7-5L5 5m11 1V2m8 6 3-3m2 9 2-1"/>',
  '<path d="M20 3A13 13 0 1029 20 11 11 0 0120 3Z"/><g transform="translate(23 10) scale(.52)">'+star+'</g>',
  '<path d="M10 14V9a6 6 0 0112 0v5M6 14h20v14H6Zm10 5v5"/>'
];
export function phase(i) {
  return '<svg class="phase78" aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.7">'+(phases[i]||'')+'</svg>';
}
