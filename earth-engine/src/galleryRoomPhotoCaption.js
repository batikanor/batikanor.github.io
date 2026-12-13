// DM Sans advances extracted with FreeType FT_Get_Advance(FT_LOAD_NO_SCALE)
// from the shipped variable WOFF2 files at their real 500 and 600 weights.
// Captions use weight 600; credits use 500. The font artifacts use 1000 units/em.
// Keep the artifact hashes and tables together when changing the body font.
export const GALLERY_PHOTO_CAPTION_FONT_METRICS = Object.freeze({
  family: 'DM Sans', unitsPerEm: 1000, titleWeight: 600, creditWeight: 500,
  files: Object.freeze({
    'DM-Sans-Latin-wght.woff2': '9fea608a947e67020c33cad9a6fe3d60c54119dfb8cff87768a8117a15ed7543',
    'DM-Sans-LatinExt-wght.woff2': 'a5d38fe99f930275684999b462c7123faa063d9e44e73b4b241723d884aa0f49',
  }),
});

// ASCII 32–126, followed by authored and common non-ASCII caption characters.
const ADVANCES_500 = [256,269,315,820,588,822,749,171,383,383,490,559,202,552,215,403,
  690,328,576,595,621,613,630,535,616,630,219,243,559,559,559,529,1018,678,614,723,694,571,
  542,764,691,246,514,606,537,855,703,777,591,777,605,588,572,664,681,984,624,597,553,334,
  403,334,639,680,220,557,635,583,636,579,350,570,589,251,253,527,237,907,588,598,635,636,
  382,511,405,587,539,781,520,571,468,441,246,441,559];
const ADVANCES_600 = [244,292,345,841,597,868,768,186,396,396,504,571,227,565,236,417,
  698,348,577,600,638,618,632,536,625,632,239,263,571,571,571,535,1034,695,628,731,702,578,
  550,772,705,262,530,633,550,872,719,781,604,781,620,597,587,676,695,1004,651,619,567,359,
  417,359,660,706,228,573,646,597,646,592,362,585,606,264,265,556,254,926,605,605,646,646,
  398,523,421,604,554,804,549,590,481,458,262,458,571];
const UNICODE_500 = {'ß':675,'ä':557,'é':579,'ü':587,'ğ':570,'ı':237,'ş':511,
  '—':887,'–':677,'‘':224,'’':224,'“':394,'”':394,'…':604,'•':368,'·':215,
  '€':777,'™':792,'©':791,'®':506,'×':559,'−':559,'ø':596,'æ':924,'œ':978,
  'Ö':777,'Ü':664,'Ä':678,'É':571,'ç':583,'ö':598,'Ç':723,'Ğ':764,'İ':246,'Ş':588,
  'ñ':588,'Ñ':703,'á':557,'Á':678,'í':237,'Í':246,'ó':598,'Ó':777,'ú':587,'Ú':664,
  'â':557,'ê':579,'î':237,'ô':598,'û':587,'à':557,'è':579,'ì':237,'ò':598,'ù':587,
  'å':557,'Å':678,'Ø':776,'Æ':922,'Œ':1109,'\u00a0':256};
const UNICODE_600 = {'ß':695,'ä':573,'é':592,'ü':604,'ğ':585,'ı':254,'ş':523,
  '—':905,'–':688,'‘':242,'’':242,'“':428,'”':428,'…':651,'•':379,'·':236,
  '€':784,'™':818,'©':788,'®':508,'×':571,'−':571,'ø':595,'æ':936,'œ':977,
  'Ö':781,'Ü':676,'Ä':695,'É':578,'ç':597,'ö':605,'Ç':731,'Ğ':772,'İ':262,'Ş':597,
  'ñ':605,'Ñ':719,'á':573,'Á':695,'í':254,'Í':262,'ó':605,'Ó':781,'ú':604,'Ú':676,
  'â':573,'ê':592,'î':254,'ô':605,'û':604,'à':573,'è':592,'ì':254,'ò':605,'ù':604,
  'å':573,'Å':695,'Ø':777,'Æ':936,'Œ':1103,'\u00a0':244};

function glyphAdvance(character, weight) {
  if (/\p{Mark}/u.test(character)) return 0;
  const ascii = weight === 600 ? ADVANCES_600 : ADVANCES_500;
  const unicode = weight === 600 ? UNICODE_600 : UNICODE_500;
  const known = ascii[character.codePointAt(0) - 32] ?? unicode[character];
  if (known !== undefined) return known;
  const decomposed = character.normalize('NFD');
  if (decomposed !== character) {
    return [...decomposed].reduce((sum, part) => sum + glyphAdvance(part, weight), 0);
  }
  // Unknown fallback glyphs can be wider than a Latin em. Reserve two ems
  // rather than underestimate future CJK, symbol or emoji caption material.
  return 2000;
}

function wrappedLines(value, width, fontSize, weight) {
  // Normal CSS whitespace collapses; non-breaking spaces remain in their word.
  const text = String(value ?? '').replace(/[ \t\r\n\f]+/gu, ' ').trim();
  if (!text) return 0;
  // Unkerned advance sums plus .03em leave room for fractional rasterization.
  const available = Math.max(1, width / fontSize * 1000 - 30);
  const space = glyphAdvance(' ', weight);
  let lines = 1, current = 0;
  for (const word of text.split(' ')) {
    const advances = [...word].map(character => glyphAdvance(character, weight));
    const wordWidth = advances.reduce((sum, advance) => sum + advance, 0);
    if (current && current + space + wordWidth <= available) {
      current += space + wordWidth;
      continue;
    }
    if (current) { lines++; current = 0; }
    // overflow-wrap:anywhere retains every character of a long source label.
    for (const advance of advances) {
      if (current && current + advance > available) { lines++; current = 0; }
      current += advance;
    }
  }
  return lines;
}

/** Full native photo caption and credit, outside the proportional image row. */
export function galleryPhotoCaptionMetrics(media, width, {uiScale = .8, phone = false} = {}) {
  uiScale = Number.isFinite(uiScale) && uiScale > 0 ? uiScale : .8;
  const paddingX = 9 * uiScale, paddingY = 6 * uiScale;
  const contentWidth = Math.max(1, (Number.isFinite(width) ? width : 0) - paddingX * 2 - 1);
  const titleFontSize = (phone ? 12 : 16) * uiScale;
  const creditFontSize = (phone ? 11 : 13) * uiScale;
  const titleLineHeight = titleFontSize * 1.3, creditLineHeight = creditFontSize * 1.2;
  const titleLines = wrappedLines(media?.abovePhotoCaption, contentWidth, titleFontSize, 600);
  const creditLines = wrappedLines(media?.credit, contentWidth, creditFontSize, 500);
  const creditMargin = creditLines ? 3 * uiScale : 0;
  const contentHeight = titleLines * titleLineHeight + creditMargin + creditLines * creditLineHeight;
  const roundingAllowance = 1;
  return {requiredHeight: Math.ceil(paddingY * 2 + contentHeight + roundingAllowance),
    titleLines, creditLines, uiScale, phone, contentWidth, contentHeight, paddingX, paddingY,
    titleFontSize, titleLineHeight, creditFontSize, creditLineHeight, creditMargin,
    titleFontWeight: 600, creditFontWeight: 500, roundingAllowance};
}
