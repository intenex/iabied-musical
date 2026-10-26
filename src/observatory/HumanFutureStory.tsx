import { useCallback, useEffect, useId, useReducer, useRef, useState } from 'react';
import { HUMAN_FUTURE_CHAPTERS as CHAPTERS, INITIAL_HUMAN_FUTURE_STATE, humanFutureTransition } from './human-future-story-model.ts';
import { observeHumanFuturePictureVisibility } from './human-future-visibility.ts';
import './human-future-story.css';
import { HumanFutureCinema } from './HumanFutureCinema.tsx';
import { canCompleteChapter, createFallbackTourTimer, type ChapterCompletion, type ChapterProgress, type CinemaReadiness, type TourPlayback } from './human-future-tour-clock.ts';

function KitchenScene({ chapter, id }: { chapter: number; id: string }) {
  return <svg className="hfs-scene" viewBox="0 0 680 410" role="img" aria-labelledby={`${id}-scene-title ${id}-scene-description`}>
    <title id={`${id}-scene-title`}>{CHAPTERS[chapter].title}</title>
    <desc id={`${id}-scene-description`}>{CHAPTERS[chapter].description}</desc>
    <defs>
      <linearGradient id={`${id}-wall`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#253b42"/><stop offset="1" stopColor="#13242e"/></linearGradient>
      <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#9bbaad"/><stop offset="1" stopColor="#e2c89d"/></linearGradient>
      <linearGradient id={`${id}-table`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#b8835b"/><stop offset="1" stopColor="#714d3f"/></linearGradient>
      <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#d6e3c3" stopOpacity=".1"/><stop offset="1" stopColor="#d6e3c3" stopOpacity="0"/></linearGradient>
      <linearGradient id={`${id}-machine`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#486472"/><stop offset="1" stopColor="#253e4c"/></linearGradient>
      <linearGradient id={`${id}-floor-light`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#f1cf95" stopOpacity=".23"/><stop offset="1" stopColor="#f1cf95" stopOpacity=".08"/></linearGradient>
      <radialGradient id={`${id}-light`}><stop stopColor="#ebbb79" stopOpacity=".19"/><stop offset="1" stopColor="#ebbb79" stopOpacity="0"/></radialGradient>
      <clipPath id={`${id}-frame`}><rect x="8" y="8" width="664" height="394" rx="12"/></clipPath>
      <clipPath id={`${id}-window`}><path d="M278 44 Q278 28 294 28 H620 Q636 28 636 44 V257 H278Z"/></clipPath>
      <pattern id={`${id}-rack`} width="30" height="38" patternUnits="userSpaceOnUse"><rect x="3" y="4" width="24" height="30" rx="2" fill="#182e3a"/><path d="M8 12H21M8 19H21M8 26H16" stroke="#7b9ca4" strokeWidth="2" opacity=".6"/><circle cx="21" cy="27" r="1.3" fill="#c7d4b0"/></pattern>
    </defs>
    <g clipPath={`url(#${id}-frame)`}>
      <rect x="8" y="8" width="664" height="394" fill={`url(#${id}-wall)`}/>
      <path d="M8 293H672V402H8Z" fill="#14242b"/>
      <path d="M8 293H672M45 402L253 293M285 402L386 293M530 402L512 293" fill="none" stroke="#486064" strokeWidth="1" opacity=".35"/>
      <g className="hfs-window-light" fill={`url(#${id}-floor-light)`}><path d="M280 263H447L277 402H50Z"/><path d="M462 263H634L503 402H300Z"/><path d="M280 263L143 293H602L634 263Z" opacity=".5"/></g>
      <g className="hfs-window" clipPath={`url(#${id}-window)`}>
        <rect x="278" y="28" width="358" height="234" fill={`url(#${id}-sky)`}/>
        <circle cx="572" cy="78" r="26" fill="#eddbad" opacity=".72"/>
        <path d="M268 159Q344 95 413 147T655 130V271H268Z" fill="#829c8a"/>
        <path d="M268 185Q352 138 429 172T649 160V271H268Z" fill="#5c8079"/>
        <path className="hfs-river" d="M500 156C461 182 541 190 489 217" stroke="#aed4cb" strokeWidth="20" fill="none"/>
        <path className="hfs-river-current" d="M500 156C461 182 541 190 489 217" stroke="#d7e9d3" strokeWidth="3" strokeDasharray="4 14" fill="none"/>
        <g className="hfs-human-land">
          <path d="M280 220Q371 169 433 208T641 199V274H280Z" fill="#628379"/>
          <path className="hfs-home-water" d="M489 217C463 231 445 247 470 275" stroke="#aed4cb" strokeWidth="19" fill="none"/>
          <path d="M489 218C465 232 447 249 468 271" stroke="#d7e9d3" strokeWidth="2" strokeDasharray="5 13" fill="none" className="hfs-river-current"/>
          <path d="M283 247C373 214 453 224 484 253" fill="none" stroke="#d2c19d" strokeWidth="9"/>
          <g transform="translate(315 173)"><path d="M0 19L27 0L54 19V61H0Z" fill="#dfc6a5"/><path d="M-6 22L27 -2L60 22" stroke="#516b69" strokeWidth="7" fill="none"/><rect x="10" y="29" width="11" height="14" fill="#65848a"/><rect x="33" y="29" width="11" height="14" fill="#65848a"/><rect x="24" y="44" width="12" height="17" fill="#94775f"/></g>
          <g transform="translate(543 171) scale(.7)"><path d="M0 19L27 0L54 19V61H0Z" fill="#b9c9b1"/><path d="M-6 22L27 -2L60 22" stroke="#506867" strokeWidth="7" fill="none"/><rect x="10" y="29" width="11" height="14" fill="#66858a"/><rect x="33" y="29" width="11" height="14" fill="#66858a"/><rect x="24" y="44" width="12" height="17" fill="#94775f"/></g>
          <g fill="#365d58"><path d="M398 216V162" stroke="#466963" strokeWidth="6"/><circle cx="398" cy="158" r="25"/><circle cx="380" cy="172" r="18"/><circle cx="416" cy="175" r="19"/><path d="M600 232V194" stroke="#466963" strokeWidth="5"/><circle cx="599" cy="187" r="20"/><circle cx="615" cy="200" r="15"/></g>
          <g className="hfs-helpful-buildings">
            <path d="M401 242L437 218L472 242V269H401Z" fill="#d9ceb0"/><path d="M399 242L437 215L475 242" stroke="#314e56" strokeWidth="5" fill="none"/><path d="M417 246H427V258H417ZM449 246H459V258H449Z" fill="#688e92"/><path d="M432 251H443V269H432Z" fill="#9b8769"/>
            <path d="M305 252L351 240M311 263L357 251" stroke="#c6c49a" strokeWidth="6"/><path d="M313 249L314 245M325 246L326 242M339 243L340 239M319 261L320 257M332 258L333 254M346 255L347 251" stroke="#acc993" strokeWidth="4"/>
            <g className="hfs-solar-panel"><path d="M414 225L439 222L455 234L430 237Z" fill="#3b6c80" stroke="#a8c7c0" strokeWidth="1.5"/><path d="M422 224L438 236M431 223L447 235M422 232L447 229" stroke="#87afb7" strokeWidth=".8"/></g>
          </g>
          <g className="hfs-tiny-people" fill="#e6c59f"><circle cx="380" cy="225" r="3"/><path d="M380 229V240M380 233L374 237M380 233L385 229M380 240L376 247M380 240L384 247" stroke="#e6c59f" strokeWidth="2"/><circle cx="390" cy="233" r="2.5"/><path d="M390 236V244M390 239L385 238M390 244L387 249M390 244L393 249" stroke="#e6c59f" strokeWidth="2"/></g>
        </g>
        <g className="hfs-helping-arm"><path d="M522 218L491 183L449 209L436 220" fill="none" stroke="#c5b98f" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/><path d="M522 218L491 183L449 209" fill="none" stroke="#e5d2a2" strokeWidth="2"/><circle cx="491" cy="183" r="5" fill="#375660" stroke="#d2c39a" strokeWidth="2"/><path d="M431 218L435 225L442 221" fill="none" stroke="#c5b98f" strokeWidth="3" strokeLinecap="round"/></g>
        <g className="hfs-expansion">
          <path d="M278 225L369 172L460 203L544 161L636 190V277H278Z" fill="#39545e"/>
          <g className="hfs-tower hfs-tower-a"><path d="M301 197L362 173V261H301Z" fill={`url(#${id}-machine)`}/><path d="M362 173L397 184V268L362 261Z" fill="#243e49"/></g>
          <g className="hfs-tower hfs-tower-b"><path d="M402 137L466 114L502 125V269H402Z" fill={`url(#${id}-machine)`}/><path d="M466 114L502 125V269L466 260Z" fill="#263f4c"/></g>
          <g className="hfs-tower hfs-tower-c"><path d="M510 159L577 136L618 149V276H510Z" fill={`url(#${id}-machine)`}/><path d="M577 136L618 149V276L577 267Z" fill="#253e4b"/></g>
          <path d="M313 202V246M326 196V241M339 190V237M414 147V250M427 142V246M440 138V242M453 133V238M523 170V260M536 166V256M549 161V251M562 157V246" stroke="#9bb4af" strokeWidth="4" opacity=".48"/>
          <g className="hfs-machine-signal" stroke="#c3cea5" strokeWidth="3"><path d="M313 224L339 214M414 197L453 184M523 220L562 206"/></g>
          <path d="M282 266H396V254H459V263H635" fill="none" stroke="#adc6bc" strokeWidth="7"/><path d="M300 268H396V254H460V263H635" fill="none" stroke="#5a868f" strokeWidth="3" strokeDasharray="8 12" className="hfs-resource-flow"/>
          <g className="hfs-late-tower"><path d="M280 79L329 62L371 74V266H280Z" fill="#486371"/><path d="M329 62L371 74V266L329 256Z" fill="#29434f"/><path d="M290 94V245M302 90V242M314 86V238" stroke="#aac0b4" strokeWidth="4" opacity=".5"/></g>
          <g className="hfs-crane"><path d="M388 249V72M344 83H472L388 61L344 83M388 84L410 73M388 102L400 84" fill="none" stroke="#b5ac86" strokeWidth="3"/><g className="hfs-crane-lift"><path d="M455 84V126" fill="none" stroke="#d1c89f" strokeWidth="1.5"/><path d="M445 127H465V139H445Z" fill="#b4b89a" stroke="#e0d1a7" strokeWidth="1"/></g></g>
        </g>
        <g className="hfs-first-machine">
          <path d="M508 184L548 168L590 179V246L550 260L508 247Z" fill="#496c74"/>
          <path d="M508 184L550 196L590 179M550 196V260" fill="none" stroke="#8da8a7" strokeWidth="1"/>
          <path d="M518 200L541 207M518 212L541 219M518 224L541 231" stroke="#afc4ba" strokeWidth="3"/><path d="M561 203L579 197M561 215L579 209M561 227L579 221" stroke="#9eb7b2" strokeWidth="3"/>
          <path className="hfs-machine-signal" d="M521 238L539 243" stroke="#d0d6a2" strokeWidth="3"/>
        </g>
        <g className="hfs-water-intake"><path d="M495 178Q506 193 489 216V232H580" fill="none" stroke="#152f3d" strokeWidth="16" strokeLinejoin="round"/><path d="M495 178Q506 193 489 216V232H580" fill="none" stroke="#89afb1" strokeWidth="9" strokeLinejoin="round"/><path className="hfs-intake-current" d="M495 178Q506 193 489 216V232H580" fill="none" stroke="#d7e6c9" strokeWidth="3" strokeDasharray="5 11"/><path d="M477 219H502M477 225H502" stroke="#b6c5ae" strokeWidth="3"/><circle cx="534" cy="232" r="12" fill="#2a4856" stroke="#b1c5ba" strokeWidth="2"/><g className="hfs-pump-wheel"><path d="M534 224V240M526 232H542M528 226L540 238M528 238L540 226" stroke="#b1c5ba" strokeWidth="2"/><circle cx="534" cy="232" r="3" fill="#d9cca1"/></g></g>
        <g className="hfs-total-machine">
          <rect x="278" y="29" width="358" height="240" fill="#263d4b"/>
          <path d="M288 49L369 29H418V271H288Z" fill="#3e5967"/><path d="M426 29H520V271H426Z" fill="#304c5b"/><path d="M528 29H638V271H528Z" fill="#3d5865"/>
          <path d="M300 58H406V263H300ZM438 39H507V263H438ZM540 39H626V263H540Z" fill={`url(#${id}-rack)`}/>
          <rect className="hfs-rack-scan" x="298" y="40" width="330" height="7" fill="#b0c9b5" opacity=".2"/>
        </g>
        <g className="hfs-conveyor"><path d="M276 248H641" fill="none" stroke="#142f3b" strokeWidth="15"/><path d="M276 256H641" fill="none" stroke="#72908e" strokeWidth="2"/><path className="hfs-resource-flow" d="M276 249H641" fill="none" stroke="#b0c4b1" strokeWidth="2" strokeDasharray="3 14"/><g className="hfs-cargo hfs-cargo-a"><path d="M278 235H295V247H278Z" fill="#b9c6b0"/><path d="M281 239H292M281 242H292" stroke="#657e79" strokeWidth="1.5"/></g><g className="hfs-cargo hfs-cargo-b"><path d="M278 235H295V247H278Z" fill="#b9c6b0"/><path d="M281 239H292M281 242H292" stroke="#657e79" strokeWidth="1.5"/></g></g>
        <rect x="278" y="28" width="358" height="234" fill={`url(#${id}-glass)`}/>
      </g>
      <path d="M271 258V43Q271 21 294 21H620Q643 21 643 43V258ZM456 25V258M276 147H638" fill="none" stroke="#1a3037" strokeWidth="12"/>
      <path d="M274 260H642" stroke="#b5b6a0" strokeWidth="8"/><path d="M269 265H647" stroke="#526865" strokeWidth="8"/>
      <ellipse className="hfs-sunlight" cx="343" cy="243" rx="327" ry="217" fill={`url(#${id}-light)`}/>
      <g className="hfs-kitchen-details">
        <path d="M38 104H205" stroke="#a3a58c" strokeWidth="6"/><path d="M47 108V117M192 108V117" stroke="#819182" strokeWidth="3"/>
        <rect x="57" y="65" width="28" height="38" rx="2" fill="#9ca58b"/><path d="M63 95L70 75L78 95" stroke="#536c61" strokeWidth="2" fill="none"/>
        <path d="M101 82H123L119 102H105Z" fill="#c9a584"/><path d="M111 83V66M111 74Q93 57 101 55Q115 57 111 74M112 75Q132 58 131 69Q128 81 112 79" fill="#7e9a7a" stroke="#7e9a7a" strokeWidth="2"/>
        <path d="M143 66V102M150 71V102M157 64V102M167 78L177 102" stroke="#c0a17d" strokeWidth="5"/>
        <circle cx="222" cy="75" r="24" fill="#b2b29a"/><circle cx="222" cy="75" r="20" fill="#233e44"/><path d="M222 62V75L232 81" fill="none" stroke="#e0c7a0" strokeWidth="2" strokeLinecap="round"/><circle cx="222" cy="75" r="2" fill="#e0c7a0"/>
        <path d="M61 150V244M69 150V244M61 150H125V244H61" fill="#20383f" stroke="#648078" strokeWidth="4"/><path d="M72 165H114M72 183H114M72 201H114M72 219H114" stroke="#648078" strokeWidth="2"/>
        <path d="M539 307V247" stroke="#8fa385" strokeWidth="4"/><g className="hfs-plant-leaves"><path d="M539 281C503 278 502 251 507 250C528 252 538 271 539 281M540 265C540 241 561 230 568 235C569 250 556 262 540 265M539 293C541 272 568 265 574 271C570 287 551 292 539 293" fill="#799579"/></g><path d="M516 301H560L553 344H524Z" fill="#b99170"/>
      </g>
      <g className="hfs-chairs" fill="none" stroke="#73918a" strokeWidth="9" strokeLinecap="round"><path d="M125 264V362M198 270V363M126 279H195M128 295H194M129 313H193"/><path d="M298 287V370M364 284V368M300 298H362M300 314H361M301 331H361"/></g>
      <g className="hfs-people">
        <g className="hfs-parent">
          <path d="M137 218Q155 208 177 217Q198 236 205 282L131 290Q128 247 137 218Z" fill="#c89a68"/>
          <path d="M147 207L148 220Q161 229 173 218L171 202Z" fill="#c99273"/>
          <g className="hfs-parent-head"><path d="M139 169Q143 148 166 153Q188 155 186 181L181 203Q168 222 150 205L141 188Z" fill="#d6aa88"/>
          <path d="M138 188Q126 165 143 152Q164 135 181 153Q194 160 185 183L178 178L177 163Q151 171 141 167L144 187Z" fill="#30484a"/>
          <path className="hfs-parent-eyes" d="M157 182H160M177 181H180" stroke="#455252" strokeWidth="2.4" strokeLinecap="round"/><path d="M169 184L167 192L171 193" stroke="#a87564" strokeWidth="1.6" fill="none" strokeLinecap="round"/><path className="hfs-calm-face" d="M159 199Q167 204 173 198" stroke="#a87564" strokeWidth="1.6" fill="none" strokeLinecap="round"/><path className="hfs-worried-face" d="M155 177L162 175M175 174L182 177M161 201Q168 197 175 200" stroke="#825b51" strokeWidth="1.8" fill="none" strokeLinecap="round"/></g>
          <g className="hfs-parent-left-rest"><path d="M139 233Q122 260 142 278L205 288" stroke="#c89a68" strokeWidth="21" fill="none" strokeLinecap="round"/><path d="M188 286L213 287" stroke="#d6aa88" strokeWidth="11" strokeLinecap="round"/></g>
          <g className="hfs-parent-rest-arm"><path d="M185 229Q200 244 217 259L260 270" stroke="#c89a68" strokeWidth="18" fill="none" strokeLinecap="round"/><path d="M252 268L272 272" stroke="#d6aa88" strokeWidth="10" strokeLinecap="round"/></g>
        </g>
        <g className="hfs-child">
          <path d="M291 246Q310 235 328 247L344 303H278Z" fill="#7da7a1"/>
          <path d="M301 237V247Q309 254 319 245V233Z" fill="#c49174"/>
          <g className="hfs-child-head"><path d="M290 206Q305 190 323 204L329 224Q328 242 312 246Q293 244 290 229Z" fill="#d9ab84"/>
          <path d="M288 228Q277 209 290 199Q306 187 322 200Q334 208 328 226L322 215Q301 218 294 207L293 226Z" fill="#4f5146"/>
          <path d="M299 224H302M318 223H321" stroke="#48504b" strokeWidth="2.2" strokeLinecap="round"/><path className="hfs-calm-face" d="M307 234Q313 238 318 232" stroke="#a6715c" strokeWidth="1.6" fill="none" strokeLinecap="round"/><path className="hfs-worried-face" d="M296 219L302 217M315 216L322 219M307 235Q313 231 318 234" stroke="#91634f" strokeWidth="1.7" fill="none" strokeLinecap="round"/></g>
          <path d="M293 258Q278 270 269 288L288 299" fill="none" stroke="#7da7a1" strokeWidth="15" strokeLinecap="round"/><path d="M285 297L296 303" stroke="#d9ab84" strokeWidth="8" strokeLinecap="round"/>
        </g>
        <g className="hfs-parent-protect-arm"><path d="M185 229Q212 226 234 244L249 252" stroke="#c89a68" strokeWidth="18" fill="none" strokeLinecap="round"/><path d="M246 251Q254 249 260 255L263 260" stroke="#d6aa88" strokeWidth="9" fill="none" strokeLinecap="round"/></g>
      </g>
      <g className="hfs-table">
        <path d="M118 314L111 399M421 314L443 399M118 350H429" stroke="#665346" strokeWidth="13"/>
        <path d="M103 296Q261 256 434 291L449 320Q267 371 92 324Z" fill="#5b4339"/>
        <path d="M103 290Q261 250 434 285L449 314Q267 365 92 318Z" fill={`url(#${id}-table)`}/>
        <path d="M105 301Q274 273 435 299M103 314Q274 288 443 308M125 323Q274 300 422 316" stroke="#d6ac7a" strokeWidth="1" opacity=".3" fill="none"/>
        <ellipse cx="202" cy="294" rx="31" ry="12" fill="#d8c5a1"/><ellipse cx="202" cy="292" rx="24" ry="8" fill="#b5b99e"/><path d="M187 289L204 282L219 289L203 296Z" fill="#d6a56c"/><path d="M190 288L204 284L213 289L202 292Z" fill="#edc58b"/>
        <path d="M148 277H169V297Q160 307 149 297Z" fill="#b5c7b5"/><path d="M168 282Q184 280 179 290Q177 295 168 294" stroke="#b5c7b5" strokeWidth="5" fill="none"/><ellipse cx="158" cy="277" rx="10" ry="3" fill="#715d4b"/>
        <path className="hfs-steam" d="M153 268Q147 261 154 255M163 267Q170 258 164 251" stroke="#d7d5b7" strokeWidth="1.3" opacity=".5" fill="none" strokeLinecap="round"/>
        <path d="M346 291H363V308Q355 315 347 309Z" fill="#d0af82"/><path d="M362 296Q374 294 372 302Q370 307 363 306" stroke="#d0af82" strokeWidth="4" fill="none"/>
        <g className="hfs-drawing" transform="translate(251 306) rotate(-7)">
          <path d="M0 -9L67 -11L75 26L4 30Z" fill="#e5d6b3"/>
          <circle cx="18" cy="1" r="4" fill="none" stroke="#ae795e" strokeWidth="1.6"/><path d="M18 5V18M18 10L10 6M18 10L27 12M18 18L12 24M18 18L23 24" stroke="#ae795e" strokeWidth="1.6" fill="none"/>
          <circle cx="38" cy="9" r="3" fill="none" stroke="#568c8c" strokeWidth="1.6"/><path d="M38 12V21M38 16L28 12M38 16L47 12M38 21L34 26M38 21L42 26" stroke="#568c8c" strokeWidth="1.6" fill="none"/>
          <path className="hfs-drawn-heart" d="M52 1L59 8L67 -2M53 0Q49 -5 53 -5Q57 -6 59 -1Q62 -7 66 -5Q71 -2 67 1" stroke="#b67968" strokeWidth="1.6" fill="none"/>
          <g className="hfs-resting-pencil"><path d="M-8 21L26 -12" stroke="#c5aa70" strokeWidth="3"/><path d="M-8 21L-11 25L-5 23" fill="#454e46"/></g>
        </g>
        <g transform="translate(234 265) rotate(-6)"><g className="hfs-tablet">
          <path d="M0 0H45L49 29H-5Z" fill="#152d38" stroke="#8ba5a3" strokeWidth="2"/>
          <path d="M5 6H39L42 23H2Z" fill="#345d64"/><path className="hfs-tablet-copy" d="M10 12H32M10 17H25" stroke="#c4d0b5" strokeWidth="2"/><circle className="hfs-machine-signal" cx="37" cy="21" r="2" fill="#c4d0b5"/><path className="hfs-tablet-receipt" d="M12 15L17 20L28 9" fill="none" stroke="#e8d2a0" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
        </g></g>
      </g>
      <g className="hfs-drawing-contact"><g className="hfs-child-drawing-arm">
        <path d="M325 258Q338 279 307 289L285 298" fill="none" stroke="#7da7a1" strokeWidth="15" strokeLinecap="round"/>
        <g className="hfs-held-pencil"><path d="M271 324L281 287" stroke="#c5aa70" strokeWidth="3"/><path d="M271 324L269 328L274 326" fill="#454e46"/></g>
        <path d="M285 298L278 300Q274 300 275 304" stroke="#d9ab84" strokeWidth="8" fill="none" strokeLinecap="round"/>
      </g></g>
      <g className="hfs-parent-stop-arm"><path d="M139 233Q138 257 179 267L249 275" stroke="#c89a68" strokeWidth="18" fill="none" strokeLinecap="round"/><path d="M245 274L263 278" stroke="#d6aa88" strokeWidth="10" strokeLinecap="round"/><path className="hfs-stop-finger" d="M261 278L269 275" stroke="#d6aa88" strokeWidth="4" strokeLinecap="round"/></g>
      <g className="hfs-room-shadow"><rect x="8" y="8" width="664" height="394" fill="#07141f" opacity=".3"/></g>
      <path className="hfs-memory-line" d="M254 297L319 287L330 326L257 337Z" fill="none" stroke="#e2c893" strokeWidth="1" opacity=".3"/>
      <rect x="8.5" y="8.5" width="663" height="393" rx="12" fill="none" stroke="#d5c6a6" strokeOpacity=".2"/>
    </g>
  </svg>;
}

export function HumanFutureStory({ className = '', musicalHref }: { className?: string; musicalHref: string }) {
  const id = `human-story-${useId().replace(/:/g, '')}`;
  const root = useRef<HTMLElement>(null);
  const finalAction = useRef<HTMLAnchorElement>(null);
  const focusFinalAction = useRef(false);
  const [{ chapter, tour: autoAdvance, stopRequested, revision }, dispatch] = useReducer(humanFutureTransition, INITIAL_HUMAN_FUTURE_STATE);
  const [motionPaused, setMotionPaused] = useState(false);
  const [cinemaKind, setCinemaKind] = useState<CinemaReadiness>('loading');
  const fallbackProgress = useRef<ChapterProgress | null>(null);
  const onCinemaReady = useCallback((kind: Exclude<CinemaReadiness, 'loading'>, progress?: ChapterProgress) => {
    fallbackProgress.current = kind === 'fallback' ? progress ?? null : null;
    setCinemaKind(kind);
  }, []);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [inView, setInView] = useState(false);
  const [pageVisible, setPageVisible] = useState(() => typeof document === 'undefined' || document.visibilityState !== 'hidden');
  const refreshPictureVisibility = useRef<() => void>(() => {});
  const previousScene = useRef({ chapter, revision, stopRequested });
  const motionActive = !motionPaused && !reducedMotion && inView && pageVisible;
  const running = cinemaKind !== 'loading' && autoAdvance && motionActive && chapter < CHAPTERS.length - 1;
  const playback = useRef<TourPlayback>({ chapter, revision, tour: autoAdvance, motion: motionActive, kind: cinemaKind });
  playback.current = { chapter, revision, tour: autoAdvance, motion: motionActive, kind: cinemaKind };
  const onChapterComplete = useCallback((scene: ChapterCompletion) => {
    if (!canCompleteChapter(scene, playback.current, 'ready')) return false;
    dispatch({ type: 'tour-next', ...scene });
    return true;
  }, []);
  const fallbackTimer = useRef<ReturnType<typeof createFallbackTourTimer> | null>(null);

  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => setReducedMotion(preference.matches);
    const updateVisibility = () => {
      setPageVisible(document.visibilityState !== 'hidden');
      refreshPictureVisibility.current();
    };
    preference.addEventListener('change', updatePreference);
    document.addEventListener('visibilitychange', updateVisibility);
    updatePreference();
    updateVisibility();
    return () => {
      preference.removeEventListener('change', updatePreference);
      document.removeEventListener('visibilitychange', updateVisibility);
    };
  }, []);

  useEffect(() => {
    const element = root.current?.querySelector('.hfs-picture');
    if (!element) return;
    const visibility = observeHumanFuturePictureVisibility(element, setInView);
    refreshPictureVisibility.current = visibility.refresh;
    return () => {
      refreshPictureVisibility.current = () => {};
      visibility.disconnect();
    };
  }, []);

  useEffect(() => {
    const timer = createFallbackTourTimer({
      now: () => performance.now(),
      setTimeout: (callback, delay) => window.setTimeout(callback, delay),
      clearTimeout: handle => window.clearTimeout(handle as number),
    }, scene => {
      if (!canCompleteChapter(scene, playback.current, 'fallback')) return false;
      dispatch({ type: 'tour-next', ...scene });
      return true;
    });
    fallbackTimer.current = timer;
    return () => { timer.dispose(); if (fallbackTimer.current === timer) fallbackTimer.current = null; };
  }, []);

  useEffect(() => {
    // WebGL advances only from submitted authored endpoints. A readable CSS
    // fallback uses one pausable deadline and cannot race that render clock.
    const timer = fallbackTimer.current, scene = { chapter, revision };
    timer?.update(scene, cinemaKind === 'fallback' && running, fallbackProgress.current);
    return () => timer?.update(scene, false);
  }, [chapter, revision, cinemaKind, running]);

  useEffect(() => {
    // The final action replaces the visitor's "See what follows" button.
    // Timed transitions and chapter navigation never move keyboard focus.
    if (chapter !== CHAPTERS.length - 1 || !focusFinalAction.current) return;
    focusFinalAction.current = false;
    finalAction.current?.focus({ preventScroll: true });
  }, [chapter]);

  useEffect(() => {
    const sceneChanged = previousScene.current.chapter !== chapter || previousScene.current.revision !== revision || previousScene.current.stopRequested !== stopRequested;
    previousScene.current = { chapter, revision, stopRequested };
    // A selected chapter must remain legible as a complete still. This includes
    // finite roof/build entrances, as well as transitions. Existing motion pauses
    // in place; the machines' repeating work is never stopped by the story request.
    const animations = root.current?.getAnimations({ subtree: true }) ?? [];
    for (const animation of animations) {
      const endTime = animation.effect?.getComputedTiming().endTime;
      if (!motionActive && sceneChanged && typeof endTime === 'number' && Number.isFinite(endTime)) animation.finish();
      else if (motionActive) {
        const finished = typeof endTime === 'number' && Number.isFinite(endTime) && typeof animation.currentTime === 'number' && animation.currentTime >= endTime;
        if (!finished) animation.play();
      }
      else animation.pause();
    }
  }, [chapter, revision, motionActive, stopRequested]);

  function choose(next: number) {
    dispatch({ type: 'select', chapter: next });
  }

  function replay() {
    focusFinalAction.current = false;
    setMotionPaused(false);
    refreshVisibility();
    dispatch({ type: 'replay' });
  }

  function refreshVisibility() {
    setPageVisible(document.visibilityState !== 'hidden');
    refreshPictureVisibility.current();
  }

  function toggleMotion() {
    if (motionPaused) refreshVisibility();
    setMotionPaused(value => !value);
  }

  function finishStory() {
    focusFinalAction.current = true;
    choose(CHAPTERS.length - 1);
  }

  const current = CHAPTERS[chapter];
  return <section ref={root} className={`human-future-story ${className}`} data-chapter={chapter} data-revision={revision} data-tour={autoAdvance} data-tour-authority={cinemaKind} data-motion={motionActive ? 'playing' : 'paused'} data-stop-requested={stopRequested} aria-labelledby={`${id}-title`}>
    <header className="hfs-heading"><span>A future about us</span><span>One imagined story</span></header>
    <div className="hfs-picture">
      <HumanFutureCinema onReady={onCinemaReady} onChapterComplete={onChapterComplete} chapter={chapter} revision={revision} tour={autoAdvance} motion={motionActive} stopRequested={stopRequested} description={current.description} fallback={<KitchenScene chapter={chapter} id={id}/>}/>
    </div>
    <div className="hfs-request-strip" data-final={chapter === CHAPTERS.length - 1}>
      <div className="hfs-request-copy"><span>{chapter === 0 ? 'A morning like any other' : chapter === 1 ? 'Their request · imagined dialogue' : chapter === 2 ? 'Its goal' : chapter === 3 ? 'Their request · imagined dialogue' : 'No one left to come home'}</span><strong>{chapter === 0 ? 'A whole life in the little things.' : chapter === 1 ? '“Help us build a better world.”' : chapter === 2 ? 'More machines. Whatever the cost.' : chapter === 3 ? '“Stop. We need this world too.”' : 'The drawing is still here.'}</strong>{chapter === 3 && stopRequested ? <span className="hfs-request-reply" role="status"><b aria-hidden="true">✓</b> Request understood. It keeps building.</span> : null}{chapter === CHAPTERS.length - 1 ? <span className="hfs-future-open">This future is still unwritten.</span> : null}</div>
      {chapter === 0 ? <button type="button" className="hfs-story-action" onClick={() => dispatch({ type: 'request-help' })}>See the next scene <span aria-hidden="true">→</span></button> : chapter === 1 ? <button type="button" className="hfs-story-action" onClick={() => choose(2)}>See what changes <span aria-hidden="true">→</span></button> : chapter === 2 || (chapter === 3 && !stopRequested) ? <button type="button" className="hfs-story-action hfs-stop-action" onClick={() => dispatch({ type: 'request-stop' })}><span aria-hidden="true">■</span> Ask it to stop</button> : chapter === 3 ? <button type="button" className="hfs-story-action" onClick={finishStory}>See what follows <span aria-hidden="true">→</span></button> : <a ref={finalAction} className="hfs-story-action hfs-musical-action" href={musicalHref}>Watch the musical <span aria-hidden="true">→</span></a>}
    </div>
    <div className="hfs-caption" aria-live={running ? 'off' : 'polite'} aria-atomic="true"><h2 id={`${id}-title`}>{current.title}</h2><p>{current.text}</p></div>
    <div className="hfs-transport">
      <div className="hfs-chapters" role="group" aria-label="Story chapters">{CHAPTERS.map((item, index) => <button key={item.label} type="button" onClick={() => choose(index)} aria-current={chapter === index ? 'step' : undefined} aria-label={`Chapter ${index + 1}: ${item.label}`} title={item.label}><span>{index + 1}</span><i aria-hidden="true"/></button>)}</div>
      <div className="hfs-playback">{reducedMotion ? <span className="hfs-manual">Manual steps</span> : <button className="hfs-play" type="button" onClick={toggleMotion} aria-label="Illustration motion" aria-pressed={!motionPaused} title={motionPaused ? 'Turn illustration motion on' : 'Turn illustration motion off'}>Motion {motionPaused ? 'off' : 'on'}</button>}<button className="hfs-arrow" type="button" aria-label="Previous story chapter" onClick={() => choose(chapter - 1)} disabled={chapter === 0}>←</button>{chapter === CHAPTERS.length - 1 ? <button className="hfs-arrow hfs-replay" type="button" aria-label="Replay story" title="Replay story" onClick={replay}>↺</button> : <button className="hfs-arrow" type="button" aria-label="Next story chapter" onClick={() => choose(chapter + 1)}>→</button>}</div>
    </div>
    <p className="hfs-caveat">An illustration of the book’s concern, not a prediction.</p>
    <details className="hfs-details"><summary>What this story is saying <span aria-hidden="true">+</span></summary><div><p>The concern is about a future AI powerful enough to reshape the world, pursuing goals that do not include keeping humans alive and free. It needn’t hate us. Understanding what we want is different from acting on it.</p><p>“More machines” is an invented example of such a goal. This scene does not show that today’s AI can do this, or prove that this future will happen. Whether these systems will exist, how they would behave, and how we could keep control are contested questions.</p><p>Changing a request in this story would not establish that a real AI shares our values. The musical explores the book’s argument—and what people might choose before such a future exists.</p></div></details>
  </section>;
}
