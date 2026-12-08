// PSA grade -> label descriptor. Half grades print with a "+" on the descriptor.
export const PSA_GRADES = [
  { grade: '10', descriptor: 'GEM MT' },
  { grade: '9', descriptor: 'MINT' },
  { grade: '8.5', descriptor: 'NM-MT+' },
  { grade: '8', descriptor: 'NM-MT' },
  { grade: '7.5', descriptor: 'NM+' },
  { grade: '7', descriptor: 'NM' },
  { grade: '6.5', descriptor: 'EX-MT+' },
  { grade: '6', descriptor: 'EX-MT' },
  { grade: '5.5', descriptor: 'EX+' },
  { grade: '5', descriptor: 'EX' },
  { grade: '4.5', descriptor: 'VG-EX+' },
  { grade: '4', descriptor: 'VG-EX' },
  { grade: '3.5', descriptor: 'VG+' },
  { grade: '3', descriptor: 'VG' },
  { grade: '2.5', descriptor: 'GOOD+' },
  { grade: '2', descriptor: 'GOOD' },
  { grade: '1.5', descriptor: 'FR' },
  { grade: '1', descriptor: 'PR' },
  { grade: '', descriptor: 'AUTHENTIC' },
];

// One slab = one record. These are the columns the spreadsheet version will read.
// Label lines are entered exactly as printed on the slab, because PSA's wording
// (abbreviations, "P.M.", variety names) does not match card-database names.
// Default: Rayquaza Gold Star, EX Deoxys 107/107. Label wording is a best guess.
export const SAMPLE = {
  grader: 'PSA',
  grade: '10',
  descriptor: 'GEM MT',
  cert: '12345678', // placeholder
  year: '2005',
  setLine: 'POKEMON EX DEOXYS',
  cardName: 'RAYQUAZA-HOLO',
  variety: 'GOLD STAR',
  cardNumber: '107',
  cardId: 'ex8-107', // TCGdex card ID (tcgdex.dev)
  imageUrl: 'https://assets.tcgdex.net/en/ex/ex8/107/high.png',
};
