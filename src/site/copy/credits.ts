/**
 * Every word the credits page (/credits, src/site/credits/CreditsPage.tsx) shows, and the credits it lists
 * that aren't 3D models: the book, the music and voices, the type, the code, the data and the tools.
 *
 * The 3D models (and the sample libraries, once a released film uses them) come from assets/models.json: each
 * entry's `what`, `by`, `profile`, `appears`, `changes` and `basedOn` (docs/models.md › Adding a model). A model
 * shows up on the page once its `appears` lists a song.
 *
 * To add a credit here: add a row to the right list below (licences are named by their LicenseId). Then run
 * `npx tsx --test src/site/credits/credits.test.ts`, which checks every licence name, every song id, that each
 * runtime library in package.json and each font the site loads has a row, and the models' fields.
 * The audit behind these rows, and what still needs the user's word, is docs/progress/credits.md.
 *
 * Translations: lang/<id>/credits.ts (registry.ts). They give the page's own words, each row's `what` and `line`
 * (a font's `where`; the rows by their order here) and the models' `what`, `where` and `changes` (MODEL_WORDS, by
 * model id). Names, the titles of other people's works, licences and links stay as they are in every language.
 */
import { MODEL_CREDITS } from '../credits/data.ts';
import { registerCopy } from './registry.ts';

export type LicenseId = 'CC BY 4.0' | 'CC BY 3.0' | 'CC0' | 'OFL-1.1' | 'MIT' | 'Apache-2.0' | 'BSD-2-Clause';

/** each licence: its short label beside a credit, its name in full and its official text */
export const LICENSES: Record<LicenseId, { short: string; name: string; url: string }> = {
  'CC BY 4.0': { short: 'CC BY 4.0', name: 'Creative Commons Attribution 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
  'CC BY 3.0': { short: 'CC BY 3.0', name: 'Creative Commons Attribution 3.0', url: 'https://creativecommons.org/licenses/by/3.0/' },
  CC0: { short: 'CC0', name: 'Creative Commons Zero (public domain)', url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
  'OFL-1.1': { short: 'Open Font License', name: 'SIL Open Font License 1.1', url: 'https://openfontlicense.org/' },
  MIT: { short: 'MIT', name: 'MIT License', url: 'https://opensource.org/license/mit' },
  'Apache-2.0': { short: 'Apache 2.0', name: 'Apache License 2.0', url: 'https://www.apache.org/licenses/LICENSE-2.0' },
  'BSD-2-Clause': { short: 'BSD 2-Clause', name: 'BSD 2-Clause License', url: 'https://opensource.org/license/bsd-2-clause' },
};

/** the page's own words */
export const CREDITS = {
  kicker: 'The last page of the programme',
  title: 'Credits',
  deck: 'Nineteen films drawn and animated in code, from a book that made the case. Here is everyone else whose work is in the show, and the terms they shared it on.',
  indexLabel: 'On this page',
  /** the contents' right-hand column: how much each section holds (counted from the data) */
  count: {
    book: () => 'one book',
    films: (models: number, films: number) => `${models} models, ${films} films`,
    sound: (n: number) => `${n} credits`,
    type: (n: number) => `${n} typefaces`,
    code: (n: number) => `${n} credits`,
    tools: (n: number) => `${n} tools`,
    notices: (n: number) => `${n} licences`,
  },

  book: {
    id: 'book',
    title: 'The book',
    kicker: 'Based on',
    /** the authors' line: what comes before their names, the names joined, and what comes after */
    by: (names: string[]) => ({ before: 'by ', names: names.join(' and '), after: '' }),
    line: 'The musical takes the book’s argument one idea per song: its chapters, its parables and its story of an AI called Sable. The lyrics are the musical’s own, and any words quoted from the book are short and credited to it.',
    site: 'The book’s website',
  },

  films: {
    id: 'films',
    title: 'In the films',
    lede: 'Nearly everything on screen is drawn in code. Some films also use 3D models made by others, shared under open licences that let anyone use them, with credit. Each line says what changed for the film.',
    /** the trailer and the homepage's moving pictures are cut from the films */
    cutFrom: 'The trailer and the homepage’s moving pictures are cut from these films, so the same credits cover them.',
    by: 'by',
    basedOn: 'Built on',
    changed: 'Changed:',
    sourceGone: 'source page since removed',
    song: (n: number, title: string) => ({ n: `No. ${String(n).padStart(2, '0')}`, title }),
  },

  sound: {
    id: 'sound',
    title: 'Music and voices',
    lede: 'Made with AI tools, from words written for the musical.',
  },

  type: {
    id: 'type',
    title: 'Type',
    lede: 'Free fonts, set on this site and into the films’ words.',
    /** between two families in one row ("Noto Serif JP and Noto Sans JP") */
    and: ' and ',
  },

  code: {
    id: 'code',
    title: 'Code and data',
    lede: 'The open-source software this site runs on, and the open data it shows.',
  },

  tools: {
    id: 'tools',
    title: 'How it was made',
    lede: 'Tools used along the way. Nothing here ships with the site.',
  },

  notices: {
    id: 'notices',
    title: 'Licence notices',
    lede: 'Every licence named above, in full, and the notices some of them ask us to reproduce.',
    full: 'Read the notice',
  },

  top: 'Back to the top',
};

/** a credit for something that isn't a 3D model: `what` it is in the show, `who` made it (linked), one line on how
 * it's used, and its licence where it has one */
export type Credit = { what: string; who: string; url: string; line: string; license?: LicenseId };

/** The source: credited by its title and its authors (the one place the site names them). */
export const BOOK = {
  title: 'If Anyone Builds It, Everyone Dies',
  subtitle: 'Why Superhuman AI Would Kill Us All',
  authors: ['Eliezer Yudkowsky', 'Nate Soares'],
  publisher: 'Little, Brown and Company',
  year: 2025,
  url: 'https://ifanyonebuildsit.com',
};

/** the songs, the scenes and the trailer: what made their sound */
export const SOUND: Credit[] = [
  { what: 'The songs', who: 'Suno', url: 'https://suno.com', line: 'Music and singing generated with Suno, an AI music tool, from the musical’s lyrics.' },
  { what: 'The spoken scenes', who: 'ElevenLabs', url: 'https://elevenlabs.io', line: 'June, Felix and Mr. Okafor speak in ElevenLabs’ stock voices, over ElevenLabs sound effects and room tone. As each scene ends, the band starts the next song’s opening bars, lifted from its own recording.' },
  { what: 'The trailer’s score', who: 'Eleven Music', url: 'https://elevenlabs.io/music', line: 'Composed for the trailer with ElevenLabs’ music model, around the songs themselves.' },
  { what: 'The trailer’s narration', who: 'ElevenLabs', url: 'https://elevenlabs.io', line: 'The songs’ own narrators, cleaned up with ElevenLabs’ voice isolator. One line, “Nobody knows how the numbers make it talk,” is an ElevenLabs voice made from the narrator of No. 10.' },
];

/** a font: its family, the project that holds its copyright, where it's used */
export type Font = { family: string; by: string; url: string; where: string; license: LicenseId };
export const FONTS: Font[] = [
  { family: 'Fraunces', by: 'The Fraunces Project Authors (Undercase Type)', url: 'https://fonts.google.com/specimen/Fraunces', where: 'Titles and lyrics, here and in the films', license: 'OFL-1.1' },
  { family: 'Inter Tight', by: 'The Inter Project Authors', url: 'https://fonts.google.com/specimen/Inter+Tight', where: 'Reading text, here and in the films', license: 'OFL-1.1' },
  { family: 'Martian Mono', by: 'The Martian Mono Project Authors (Evil Martians)', url: 'https://fonts.google.com/specimen/Martian+Mono', where: 'Labels and readouts', license: 'OFL-1.1' },
  { family: 'Big Shoulders Display', by: 'The Big Shoulders Project Authors', url: 'https://fonts.google.com/specimen/Big+Shoulders', where: 'Big capitals in the films', license: 'OFL-1.1' },
  { family: 'Noto Serif JP and Noto Sans JP', by: 'Google and Adobe', url: 'https://fonts.google.com/noto/specimen/Noto+Serif+JP', where: 'Japanese lyrics and pages (from Google Fonts)', license: 'OFL-1.1' },
  { family: 'M PLUS 1 Code', by: 'The M+ FONTS Project Authors', url: 'https://fonts.google.com/specimen/M+PLUS+1+Code', where: 'Japanese labels (from Google Fonts)', license: 'OFL-1.1' },
  { family: 'Noto Serif SC and Noto Sans SC', by: 'Google and Adobe', url: 'https://fonts.google.com/noto/specimen/Noto+Serif+SC', where: 'Chinese lyrics and pages (from Google Fonts)', license: 'OFL-1.1' },
  { family: 'Besley', by: 'The Besley Project Authors (indestructible type*)', url: 'https://fonts.google.com/specimen/Besley', where: 'The painted signs’ lyrics', license: 'OFL-1.1' },
  { family: 'Jost', by: 'The Jost Project Authors (indestructible type*)', url: 'https://fonts.google.com/specimen/Jost', where: 'The quiz show’s lyric cards', license: 'OFL-1.1' },
];

/** the libraries the site ships (package.json `dependencies`), by package name */
export type Library = Credit & { packages: string[]; holder: string; license: LicenseId };
export const CODE: Library[] = [
  { what: 'The pages', who: 'React', url: 'https://react.dev', packages: ['react', 'react-dom'], holder: 'Meta Platforms, Inc. and affiliates', line: 'Builds every page of this site.', license: 'MIT' },
  { what: 'The 3D', who: 'three.js', url: 'https://threejs.org', packages: ['three'], holder: 'the three.js authors', line: 'Draws and animates every film, and Backstage’s 3D exhibits.', license: 'MIT' },
  { what: 'The streams', who: 'hls.js', url: 'https://github.com/video-dev/hls.js', packages: ['hls.js'], holder: 'Dailymotion; parts Brightcove', line: 'Plays the films at the right quality for your connection.', license: 'Apache-2.0' },
  { what: 'Words in 3D', who: 'Troika', url: 'https://github.com/protectwise/troika', packages: ['troika-three-text'], holder: 'ProtectWise and Jason Johnston', line: 'Sets the films’ 3D lettering, with bidi-js and webgl-sdf-generator.', license: 'MIT' },
];

/** open data the site or the films use */
export const DATA: Credit[] = [
  { what: 'Lip-sync', who: 'The CMU Pronouncing Dictionary', url: 'https://github.com/cmusphinx/cmudict', line: 'Carnegie Mellon University. How each word sounds, so the spoken scenes’ mouths move in time.', license: 'BSD-2-Clause' },
  { what: 'The show’s people', who: 'GNM Body, by Google', url: 'https://github.com/google/GNM', line: 'The average human body that June, Felix and everyone they meet were shaped from. Their faces, hair, hands and clothes are our own.', license: 'Apache-2.0' },
  { what: 'A protein, up close', who: 'AlphaFold Protein Structure Database', url: 'https://alphafold.ebi.ac.uk', line: 'Google DeepMind and EMBL-EBI. The predicted structure of human lysozyme in Backstage’s exhibit.', license: 'CC BY 4.0' },
];

/** tools used to make things, not shipped with the site */
export const TOOLS: Credit[] = [
  { what: 'Hearing the words', who: 'Whisper', url: 'https://github.com/openai/whisper', line: 'Listens to every take, so each lyric on screen lands on its syllable; with torchaudio’s forced aligner, and librosa for the beat.' },
  { what: 'Separating the band', who: 'Demucs', url: 'https://github.com/facebookresearch/demucs', line: 'Lifts the singers apart from the band: for the lyric timing, and for the band alone between the songs.' },
  { what: 'Rendering', who: 'Playwright', url: 'https://playwright.dev', line: 'Runs the films in a browser, frame by frame, at full quality.' },
  { what: 'Encoding', who: 'FFmpeg', url: 'https://ffmpeg.org', line: 'Turns the frames and the songs into the films you stream.' },
  { what: 'Building the site', who: 'Vite', url: 'https://vite.dev', line: 'With TypeScript and esbuild.' },
];

/**
 * The 3D models' words on the page, by model id: what each is, where it appears (one line per film it's in, as its
 * `appears` lists them) and what the film changed. The English comes from assets/models.json (docs/models.md), the
 * one place a model's credit is kept; a translation gives these words in its language.
 */
export const MODEL_WORDS: Record<string, { what?: string; where: string[]; changes?: string }> = Object.fromEntries(
  Object.entries(MODEL_CREDITS)
    .filter(([, m]) => m.appears?.length)
    .map(([id, m]) => [id, { what: m.what, where: (m.appears ?? []).map((a) => a.where), changes: m.changes }]),
);

/** notices a licence asks us to reproduce with the software (the CMU dictionary's words ship inside the films' renderer) */
export const NOTICES: { id: string; title: string; text: string }[] = [
  {
    id: 'cmudict',
    title: 'The CMU Pronouncing Dictionary',
    text: `Copyright (C) 1993-2015 Carnegie Mellon University. All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer. The contents of this file are deemed to be source code.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

This work was supported in part by funding from the Defense Advanced Research Projects Agency, the Office of Naval Research and the National Science Foundation of the United States of America, and by member companies of the Carnegie Mellon Sphinx Speech Consortium. We acknowledge the contributions of many volunteers to the expansion and improvement of this dictionary.

THIS SOFTWARE IS PROVIDED BY CARNEGIE MELLON UNIVERSITY \`\`AS IS'' AND ANY EXPRESSED OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL CARNEGIE MELLON UNIVERSITY NOR ITS EMPLOYEES BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.`,
  },
];

/** the tables above, translatable (src/site/copy/registry.ts; translations: lang/<id>/credits.ts). The licences, the
 * book's own credit and the notices stay as they are. */
export const COPY = registerCopy('credits', { CREDITS, SOUND, FONTS, CODE, DATA, TOOLS, MODEL_WORDS });
