import { useId } from "react";

/** Approved static artwork with optional, replayable celebration motion. */
export function CelebrationArtwork({ showInteriorLines = true, animate = false }: { showInteriorLines?: boolean; animate?: boolean } = {}) {
  const id = useId();
  const plum = `${id}-plum`;
  const gold = `${id}-gold`;
  const gem = `${id}-gem`;
  const goldenGem = `${id}-golden-gem`;
  const cleanHeart = `${id}-clean-heart`;
  const plumOrientation = "translate(325 276) rotate(-9) translate(-325 -276)";
  const goldOrientation = "translate(474 276) rotate(9) translate(-474 -276)";
  const leaf = "M0 0C-19-4-28-21-27-36C-10-28-1-16 0 0Z";
  const leafRight = "M0 0C19-4 28-21 27-36C10-28 1-16 0 0Z";
  return <svg className={`celebration-art${animate ? " celebration-art-motion" : ""}`} viewBox="0 0 800 480" fill="none" role="img" aria-label="Intertwined plum and champagne gold diamond rings inside a heart, surrounded by flowers and celebratory ornaments">
    <defs>
      <mask id={cleanHeart} maskUnits="userSpaceOnUse" x="0" y="0" width="800" height="480"><rect width="800" height="480" fill="white"/><circle cx="325" cy="276" r="80" fill="black"/><circle cx="474" cy="276" r="80" fill="black"/></mask>
      <linearGradient id={plum} x1="220" y1="150" x2="420" y2="380" gradientUnits="userSpaceOnUse"><stop stopColor="#852367"/><stop offset=".38" stopColor="#682052"/><stop offset=".8" stopColor="#541442"/><stop offset="1" stopColor="#904177"/></linearGradient>
      <linearGradient id={gold} x1="400" y1="145" x2="565" y2="375" gradientUnits="userSpaceOnUse"><stop stopColor="#ddbb7c"/><stop offset=".45" stopColor="#caa365"/><stop offset="1" stopColor="#b88b4e"/></linearGradient>
      <linearGradient id={gem} x1="284" y1="112" x2="341" y2="187" gradientUnits="userSpaceOnUse"><stop stopColor="#fffdfb"/><stop offset="1" stopColor="#c9a9bf"/></linearGradient>
      <linearGradient id={goldenGem} x1="449" y1="112" x2="500" y2="187" gradientUnits="userSpaceOnUse"><stop stopColor="#fffdf6"/><stop offset="1" stopColor="#dfc79e"/></linearGradient>
    </defs>
    <g data-layer="heart" mask={showInteriorLines ? undefined : `url(#${cleanHeart})`} stroke="#60204f" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M400 153C359 51 246 68 233 156C210 255 294 316 350 366C380 393 394 422 400 447C410 420 426 391 454 365C508 308 564 257 552 204C590 88 464 46 418 121Z"/>
      {/* Reversible visual experiment: enable showInteriorLines to restore both original strokes. */}
      {showInteriorLines && <g data-layer="optional-interior-lines">
        <path d="M252 255C270 284 295 309 323 333" stroke="#a08092" strokeWidth="4"/>
        <path d="M541 225C533 256 503 287 469 319" stroke="#b39362" strokeWidth="4"/>
      </g>}
    </g>
    <g className="motion-bouquet"><g className="ambient-bouquet"><g data-layer="bouquet" transform="translate(400 240) scale(1.13 1.02) translate(-400 -240)">
    <g data-layer="botanical-stems" stroke="#b49568" strokeWidth="2.5" strokeLinecap="round">
      <path d="M205 224C180 199 177 169 174 151M177 183 153 161M180 194 157 186M174 167 162 143M181 200 194 169"/>
      <path d="M326 393C263 378 210 341 192 276M268 368 217 356M245 350 232 311M218 319 184 307M201 287 178 262"/>
      <path d="M480 76C497 63 525 54 551 59M515 60 491 36M531 59 551 37M540 59 567 82M490 69 464 68"/>
      <path d="M577 226C593 180 604 127 605 85M593 162 634 127M600 136 577 106M588 184 632 164M581 207 561 173"/>
      <path d="M568 238C583 222 604 210 631 208M603 215 610 193M617 210 630 190M590 223 588 203M626 209 647 218"/>
      <path d="M478 404C520 384 558 352 575 308M519 378 543 380M542 355 566 353M554 338 551 315" stroke="#69254f"/>
      <path d="M416 446C423 415 437 403 453 391M432 421C454 411 472 417 479 429M447 400C456 384 455 374 451 367"/>
    </g>
    <g data-layer="gold-leaves" fill="#d3b47c" stroke="#a98a5e" strokeWidth="2" strokeLinejoin="round">
      <path d={leaf} transform="translate(207 301) rotate(-13)"/><path d={leaf} transform="translate(243 347) rotate(-48)"/>
      <path d={leafRight} transform="translate(245 348) rotate(-8)"/><path d={leafRight} transform="translate(282 378) rotate(58)"/>
      <path d="M191 282C170 263 169 237 174 222C191 239 196 261 191 282Z" stroke="#63264f"/>
      <path d="M231 321C214 303 215 281 222 264C237 280 241 304 231 321Z" stroke="#63264f"/>
      <path d="M269 368C249 354 242 332 249 310C265 326 273 346 269 368Z" fill="#f8f3e9"/>
      <path d="M517 60C496 59 481 49 476 35C496 37 508 45 517 60Z" fill="#faf6ed"/>
      <path d="M500 65C485 61 464 67 452 82C474 86 488 78 500 65Z" fill="#faf6ed"/>
      <path d="M546 61C551 48 563 37 581 34C576 49 564 60 546 61Z" fill="#faf6ed"/>
      <path d="M541 63C551 76 564 83 580 80C568 67 556 63 541 63Z" fill="#faf6ed"/>
      <path d="M602 141C586 115 593 88 611 67C620 97 617 120 602 141Z" fill="#faf6ed"/>
      <path d="M590 181C587 153 574 129 564 120C555 148 566 168 590 181Z" fill="#faf6ed"/>
      <path d="M588 183C608 159 628 151 650 153C637 172 615 182 588 183Z" fill="#faf6ed"/>
    </g>
    <g data-layer="plum-foliage" fill="#b595aa" stroke="#65254f" strokeWidth="2.4" strokeLinejoin="round">
      <path d={leaf} transform="translate(519 378) rotate(-40)"/><path d={leafRight} transform="translate(519 378) rotate(70)"/>
      <path d={leaf} transform="translate(543 354) rotate(-20)"/><path d={leafRight} transform="translate(543 354) rotate(75)"/>
      <path d={leafRight} transform="translate(561 330) rotate(40)"/>
      <path d="M567 323C563 302 570 289 584 280C585 297 579 313 567 323Z"/>
      <path d="M567 260C570 238 585 224 601 222C593 237 582 248 567 260Z"/>
      <path d="M576 246C584 242 598 244 605 253C592 258 583 254 576 246Z"/>
      <path d="M586 148C567 135 561 117 565 99C581 113 585 128 586 148Z"/>
      <path d="M578 127C561 120 555 103 557 85C571 96 577 110 578 127Z"/>
      <path d="M557 91C541 79 535 59 539 45C554 59 558 74 557 91Z"/>
      <path d="M334 395C326 389 310 392 304 404L320 402L317 420C327 417 329 405 334 395Z"/>
      <path d="M356 395C370 400 380 412 374 433C362 414 351 416 339 427C334 413 339 400 356 395Z"/>
    </g>
    <g data-layer="botanical-veins" stroke="#a48354" strokeWidth="1.4" strokeLinecap="round">
      <path d="M177 237 188 272M222 278 230 312M186 309 211 320M219 357 259 369M250 327 263 356M602 93 601 127M574 137 586 168M613 170 635 159M484 42 504 55"/>
    </g>
    <g data-layer="berries" fill="#bd9a66">
      {[ [153,161],[157,186],[162,143],[174,151],[194,169],[610,193],[630,190],[588,203],[647,218],[631,208],[480,76],[551,59] ].map(([x,y],i)=><circle key={i} cx={x} cy={y} r="3.7"/>)}
    </g>
    <g data-layer="outer-blooms" strokeLinecap="round" strokeLinejoin="round">
      <g stroke="#b49568" strokeWidth="2.2"><path d="M237 352C200 335 155 294 132 246M177 309C152 304 128 292 114 278M185 319C171 338 155 347 141 348M594 286C619 277 651 256 669 230M624 267C650 277 670 275 681 267"/></g>
      <g fill="#c9a7bb" stroke="#773956" strokeWidth="2">
        <path d="M132 246C115 245 108 235 113 227C121 221 132 232 132 246C126 230 131 216 139 219C151 223 143 239 132 246C146 231 160 233 158 242C155 253 141 252 132 246Z"/>
        <path d="M669 230C652 230 645 219 650 212C659 205 668 218 669 230C661 214 668 201 676 205C686 210 680 223 669 230C682 216 697 217 694 227C689 238 678 235 669 230Z"/>
        <path d="M141 348C127 335 115 337 118 347C121 357 131 357 141 348C127 358 126 371 137 369C146 365 146 356 141 348Z"/>
      </g>
      <g fill="#d2b179" stroke="#ac8959" strokeWidth="1.8"><path d="M114 278C97 275 91 264 94 254C109 257 115 265 114 278Z"/><path d="M177 309C155 307 145 296 143 282C161 286 171 295 177 309Z"/><path d="M681 267C693 252 706 251 715 256C707 269 694 273 681 267Z"/></g>
      <g fill="#b49568"><circle cx="132" cy="245" r="3"/><circle cx="669" cy="230" r="3"/></g>
    </g>
    <g data-layer="additional-blossoms" strokeLinecap="round" strokeLinejoin="round">
      <g stroke="#b49568" strokeWidth="1.8" fill="none"><path d="M157 234Q135 210 108 200M600 177Q646 162 667 144M276 387Q245 399 215 405M563 334Q605 327 622 307M179 282Q153 264 125 262M511 62Q489 37 464 24"/></g>
      {[{ x: 108, y: 200, turn: -22 }, { x: 667, y: 144, turn: 22 }, { x: 215, y: 405, turn: -32 }, { x: 622, y: 307, turn: 15 }, { x: 125, y: 262, turn: -10 }, { x: 464, y: 24, turn: -12 }].map(({ x, y, turn }, index) => <g key={index} transform={`translate(${x} ${y}) rotate(${turn})`}>
        <path d="M0 0C-15-2-20-12-14-16C-8-19-1-10 0 0C-6-15-1-24 5-20C12-15 7-5 0 0C10-14 21-13 19-5C16 3 8 4 0 0Z" fill={index % 2 === 0 ? "#c2a0b5" : "#dec69a"} stroke={index % 2 === 0 ? "#773956" : "#ac8959"} strokeWidth="1.6"/>
        <path d="M0-1-10-12M0-1 3-15M0-1 14-6" stroke={index % 2 === 0 ? "#94627e" : "#b49568"} strokeWidth=".9"/>
        <circle r="2.7" fill="#b49568"/>
      </g>)}
    </g>
    <g data-layer="botanical-depth" strokeLinecap="round" strokeLinejoin="round" fill="none">
      <g stroke="#825266" strokeWidth="1.15" opacity=".8">
        <path d="M132 245 119 231M132 245 138 225M132 245 150 242M669 230 656 216M669 230 675 211M669 230 687 225M141 348 123 345M141 348 136 362"/>
        <path d="M519 378 484 370M519 378 543 363M543 354 518 332M543 354 565 337M561 330 573 305M578 127 564 99M557 91 544 61M586 148 572 114"/>
      </g>
      <g stroke="#f2dfba" strokeWidth="1.3" opacity=".85">
        <path d="M114 276 100 261M177 307 151 290M681 267 707 257M191 275 179 234M231 313 223 276M245 344 235 322"/>
        <path d="M493 377 507 378M526 347 534 352M550 342 560 341M575 316 578 302"/>
      </g>
      <g stroke="#b99a6a" strokeWidth=".8" opacity=".75">
        <path d="m602 115 7-8m-7-1 6-7m-8 26-6-9M578 157l-8-7m12 16-9-5M623 167l-3-7m11 4-2-6M489 73l-7-4m18-12 0-6M259 346l-7-4m10 11-7-3"/>
      </g>
    </g>
    </g></g></g>
    <g className="motion-ring motion-ring-gold"><g data-layer="ring-gold" transform={goldOrientation}>
      <circle pathLength="1" cx="474" cy="276" r="94" stroke="#b79259" strokeWidth="25"/>
      <circle pathLength="1" cx="474" cy="276" r="94" stroke={`url(#${gold})`} strokeWidth="19"/>
      <g data-layer="gold-band-reflections" strokeLinecap="round">
        <path d="M493 186A92 92 0 0 1 562 302" stroke="#fff0c7" strokeWidth="3" opacity=".75"/>
        <path d="M542 341A94 94 0 0 1 448 366" stroke="#f1d49b" strokeWidth="2" opacity=".7"/>
        <path d="M517 186A100 100 0 0 1 572 292" stroke="#a77d43" strokeWidth="1.3" opacity=".5"/>
      </g>
    </g></g>
    <g className="motion-ring motion-ring-plum"><g data-layer="ring-plum" transform={plumOrientation}>
      <circle pathLength="1" cx="325" cy="276" r="94" stroke="#4e173e" strokeWidth="25"/>
      <circle pathLength="1" cx="325" cy="276" r="94" stroke={`url(#${plum})`} strokeWidth="19"/>
      <g data-layer="plum-band-reflections" strokeLinecap="round">
        <path d="M295 189A92 92 0 0 0 236 298" stroke="#bc7eac" strokeWidth="3" opacity=".65"/>
        <path d="M249 331A94 94 0 0 0 353 366" stroke="#9e598b" strokeWidth="2" opacity=".75"/>
        <path d="M280 187A100 100 0 0 0 225 289" stroke="#36102c" strokeWidth="1.3" opacity=".65"/>
      </g>
    </g></g>
    <g className="motion-ring motion-ring-gold"><g data-layer="ring-gold-front-segment" transform={goldOrientation}>
      <path d="M381.43 292.32A94 94 0 0 0 427 357.41" stroke="#f8f4ee" strokeWidth="33"/>
      <path d="M381.43 292.32A94 94 0 0 0 427 357.41" stroke="#b79259" strokeWidth="25"/>
      <path d="M381.43 292.32A94 94 0 0 0 427 357.41" stroke={`url(#${gold})`} strokeWidth="19"/>
      <path d="M383 301A94 94 0 0 0 419 351" stroke="#f6dca7" strokeWidth="2.5" strokeLinecap="round" opacity=".7"/>
    </g></g>
    <g className="motion-setting"><g data-layer="diamond-settings" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <g transform={plumOrientation}>
        <path d="M300 178Q307 166 325 174Q343 166 350 178L339 191Q325 198 311 191Z" fill={`url(#${plum})`} stroke="#682052"/>
        <path d="M291 190Q302 173 313 180M359 190Q348 173 337 180" stroke="#77325f"/>
        <path d="M315 190Q325 194 335 190" stroke="#b67c9e" strokeWidth="1.4"/>
      </g>
      <g transform={goldOrientation}>
        <path d="M449 178Q456 166 474 174Q492 166 499 178L488 191Q474 198 460 191Z" fill={`url(#${gold})`} stroke="#b28c52"/>
        <path d="M440 190Q451 173 462 180M508 190Q497 173 486 180" stroke="#b28c52"/>
        <path d="M464 190Q474 194 484 190" stroke="#f7dfb2" strokeWidth="1.4"/>
      </g>
    </g></g>
    <g className="motion-jewel"><g data-layer="diamond-plum" transform={plumOrientation} stroke="#693452" strokeLinejoin="round">
      <path d="M279 128 300 110 350 110 371 128 325 184Z" fill={`url(#${gem})`} strokeWidth="3"/>
      <path d="M279 128H371M300 110 309 128 325 184 341 128 350 110M300 110 325 128 350 110M309 128 325 110 341 128" strokeWidth="1.2"/>
    </g></g>
    <g className="motion-jewel"><g data-layer="diamond-gold" transform={goldOrientation} stroke="#b28f5c" strokeLinejoin="round">
      <path d="M428 128 449 110 499 110 520 128 474 184Z" fill={`url(#${goldenGem})`} strokeWidth="3"/>
      <path d="M428 128H520M449 110 458 128 474 184 490 128 499 110M449 110 474 128 499 110M458 128 474 110 490 128" strokeWidth="1.2"/>
    </g></g>
    <g className="motion-setting"><g data-layer="setting-front-prongs" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
      <path transform={plumOrientation} d="M312 184Q308 178 305 164M338 184Q342 178 345 164" stroke="#74305d"/>
      <path transform={goldOrientation} d="M461 184Q457 178 454 164M487 184Q491 178 494 164" stroke="#b58f54"/>
      <path transform={plumOrientation} d="M313 188Q325 194 337 188" stroke="#a86995" strokeWidth="1.6"/>
      <path transform={goldOrientation} d="M462 188Q474 194 486 188" stroke="#efd09a" strokeWidth="1.6"/>
      <g transform={plumOrientation} fill="#8b4977" stroke="none"><circle cx="305" cy="164" r="2.3"/><circle cx="345" cy="164" r="2.3"/></g>
      <g transform={goldOrientation} fill="#d5b77e" stroke="none"><circle cx="454" cy="164" r="2.3"/><circle cx="494" cy="164" r="2.3"/></g>
    </g></g>
    <g className="motion-setting"><g className="motion-sparkles"><g data-layer="diamond-glints" fill="#fffaf0" stroke="#6d3158" strokeWidth="1.8"><g className="diamond-twinkle"><path transform={plumOrientation} d="m276 123 4 11 10 4-10 4-4 11-4-11-10-4 10-4Z"/></g><g className="diamond-twinkle"><path transform={goldOrientation} d="m516 118 4 11 10 4-10 4-4 11-4-11-10-4 10-4Z" stroke="#b3945b"/></g></g></g></g>
    <g data-layer="static-ornaments" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <g fill="#c4a16c" stroke="#aa8959"><path d="m201 80 5 12 10 5-10 5-5 12-5-12-10-5 10-5Z"/><path d="m107 351 3 8 8 4-8 4-3 9-3-9-8-4 8-4Z"/><circle cx="151" cy="390" r="5"/><circle cx="114" cy="128" r="4"/><circle cx="614" cy="111" r="4"/></g>
      <g fill="#b38ca5" stroke="#6c3057"><path d="m140 127 3 8 7 4-7 3-3 8-3-8-7-3 7-4Z"/><path d="m673 219 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z"/><path d="M186 52q-5-17 16-21l-3 13q-9-1-13 8Z"/><path d="M649 84q-7-13 12-20q15-3 4 10Z"/><path d="m668 276 13 7 7 12-11 5-6-12Z"/><path d="M95 319q-19 1-24 17l10 3q4-12 14-20Z"/></g>
      <g stroke="#b69a72"><path d="M128 36v-7m0 29v7m-18-18h-7m43 0h7m-12-13 5-5m-31 31-5 5m30-5 5 5m-30-31-5-5M640 27v-8m0 39v8m-20-22h-8m49 0h8m-14-15 6-6m-33 34-6 6m33-6 6 6m-33-34-6-6"/><path d="m702 165 3 9 8 4-8 4-3 9-3-9-8-4 8-4Z"/></g>
      <g stroke="#743159"><path d="M89 218c-18-7 1-16-4-24s-13-1-13-1M673 129c27-8 22 20 8 11s7-22 18-6M69 157q-12-7-12-17q13 3 11 12q-8 7-16-1"/></g>
      <g stroke="#b79a6e"><path d="M60 181c-17-4 1-18-13-22s-13 9-6 12s9-3 8-6M704 320q12-10 4-19q-10 4-3 12q8 5-1 7"/></g>
      <g fill="#a97d96" stroke="#693052"><circle cx="42" cy="130" r="3"/><circle cx="667" cy="239" r="3"/><circle cx="690" cy="124" r="3"/></g>
      <g fill="#c2a479" stroke="#b59468"><circle cx="210" cy="46" r="3"/><circle cx="102" cy="280" r="2.4"/><circle cx="669" cy="344" r="3"/></g>
    </g>

  </svg>;
}
