// Tanks of the Horiwila (Palugaswewa) cascade, from Table 4 and section 2.4 of the
// GIAHS proposal (Ministry of Agriculture, Sri Lanka, 2017). See sources.html.
// east and north are seconds of arc, measured from E 80°41'53.7" and N 8°00'00".
// size and level only shape the drawing: they are not survey values.
export const TANKS = [
  { id: 'koteyaka', name: 'Koteyaka wewa', kind: 'forest', to: 'thimbirigas', east: 55.6, north: 283.6, size: .3, level: 1.5,
    note: 'Dense forest covers the whole area. It holds back soil that would silt up the tanks below.' },
  { id: 'thimbirigas', name: 'Thimbirigas wewa', kind: 'field', to: 'palugaswewa', east: 31.8, north: 269.4, size: .36, level: 1.2,
    note: 'Its paddy field is abandoned. The survey says the tank could be repaired and could lend water to Palugaswewa.' },
  { id: 'palugaswewa', name: 'Palugaswewa mahawewa', kind: 'village', to: 'udakadawala', east: 37.5, north: 241.9, size: .56, level: .88, capacity: 48.1, paddy: 31, farmers: 35,
    note: 'An old working tank with a village beside it. Its bed is full of silt and needs to be cleared.' },
  { id: 'alapath', name: 'Alapath wewa', kind: 'field', to: 'udakadawala', east: 47.8, north: 224.4, size: .38, level: .95, capacity: 18.5, paddy: 8, farmers: 35,
    note: 'Small, still working, and shared by as many farmers as the Palugaswewa tank.' },
  { id: 'yakandagas', name: 'Yakandagas wewa', kind: 'field', to: 'udakadawala', east: 68.1, north: 194.1, size: .54, level: 1.06, capacity: 42.6, paddy: 36, farmers: 60,
    note: 'Sixty farmers use it, yet no trace of an old village has been found close by.' },
  { id: 'david', name: 'David wewa', kind: 'storage', to: 'diyamalan', east: 84.4, north: 167.5, size: .4, level: 1.28, capacity: 11.8, paddy: 9, farmers: 11,
    note: 'Water runs into it even in dry periods, so it may once have been the reserve for the whole chain. Its old name is lost.' },
  { id: 'diyamalan', name: 'Diyamalan wewa', kind: 'silt', to: 'udakadawala', east: 54.9, north: 181.2, size: .24, level: .98,
    note: 'Also called Ulpath-ela wewa. A small hollow whose job is to catch soil before it reaches Udakadawala.' },
  { id: 'mahaborupan', name: 'Maha Borupan wewa', kind: 'forest', to: 'kudaborupan', east: 58.3, north: 123.5, size: .3, level: 1.5,
    note: 'Wild animals drink here, away from the fields. Cattle and buffalo graze around it.' },
  { id: 'kudaborupan', name: 'Kuda Borupan wewa', kind: 'forest', to: 'kudalugas', east: 44, north: 131.2, size: .26, level: 1.24,
    note: 'The second forest tank in this line. It catches soil and keeps the ground damp for the trees.' },
  { id: 'kudalugas', name: 'Kudalugas wewa', kind: 'field', to: 'udakadawala', east: 41.5, north: 169.7, size: .48, level: .86, capacity: 43.2, paddy: 21, farmers: 22,
    note: 'A working tank with good storage. It has fields but no village, and belongs to Udakadawala.' },
  { id: 'udakadawala', name: 'Udakadawala wewa', kind: 'village', to: 'horiwila', east: 0, north: 200.8, size: .74, level: .46, capacity: 77.1, paddy: 51, farmers: 81,
    note: 'The last and largest of the eleven. Five tanks drain into it, and a village lives around it.' },
];

// Horiwila is the village tank that takes what leaves the eleven. It has no row in Table 4,
// so it is drawn closer than it really is.
export const OUTLET = { id: 'horiwila', name: 'Horiwila wewa', east: -56, north: 200, size: 1.25, level: 0 };

export const KINDS = {
  forest: ['Forest tank', 'kulu wewa'],
  field: ['Field tank without a village', 'olagama'],
  village: ['Village tank', 'gam wewa'],
  storage: ['Storage tank', 'gabada wewa'],
  silt: ['Silt trap', 'godawala'],
};

export const GUARDS = {
  trees: {
    on: 'The tree belt breaks the wind, keeps the water cooler and slows evaporation. Fish breed among the flooded roots.',
    off: 'Without the tree belt, wind crosses the open water. The tank warms and loses more of itself to the air.' },
  reeds: {
    on: 'The meadow at the water’s edge filters out fine soil washed down from the upland plots.',
    off: 'Without the meadow, fine soil goes straight in. The bed rises and the tank holds less each year.' },
  ridge: {
    on: 'A low earth ridge turns eroded soil away. A pit on the stream catches the rest, and villagers dug it out together when it filled.',
    off: 'Without the ridge and the pit, every heavy rain carries soil into the tank bed.' },
  interceptor: {
    on: 'This strip of wet ground below the bund stops salt and iron from reaching the rice. It also gives medicine, reeds and timber.',
    off: 'Without the strip, salts and iron seep into the first fields. The bund also loses plants that help to hold it.' },
};

export const YEAR = [
  { label: 'Dry months', months: 'May to September', title: 'The tank shrinks and the village repairs it',
    text: 'Little rain falls for five months. Cattle graze on the dry tank bed. Each farmer repairs a share of the bund and canals, larger or smaller with the land they own.',
    extra: 'When the tank dried up, the headman shared out the fish by the same rule.', water: .22, dry: 1, crop: 0 },
  { label: 'First signs', months: 'September', title: 'A wet September is a warning',
    text: 'Farmers here learned that heavy rain in September means too little later to fill the tank. So they sow early, in dry soil, and let the first rains feed the crop.',
    extra: 'Sowing early like this is called kekulama.', water: .3, dry: .7, crop: .12 },
  { label: 'Main season', months: 'October to January', title: 'The tank fills, then the paddy begins',
    text: 'In the old practice nobody started the irrigated fields until enough water was stored. With the tank full, elders went to a tree by the water, told the god of the area, and promised a ceremony after the harvest.',
    extra: 'The main season is called maha.', water: 1, dry: 0, crop: .75 },
  { label: 'Harvest', months: 'After maha', title: 'Milk rice is cooked on the bund',
    text: 'The village cooks milk rice together on the tank bund to give thanks for the crop and the cattle. The first portion is offered. Everyone who came eats the rest.',
    extra: 'This is kiri ithirima. The Horiwila villagers hold it every year near their tank.', water: .72, dry: .25, crop: 1 },
  { label: 'Small season', months: 'March to April', title: 'One more month of rain',
    text: 'Yala, the second season, gets about a month of useful rain. Well-drained paddy fields grow onion, chilli, corn and pulses, which need less water than rice.',
    extra: 'After this, the long dry period starts again.', water: .5, dry: .4, crop: .4 },
];
