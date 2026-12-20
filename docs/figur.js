// Das Maskottchen, nach einer eigenen Zeichnung der Lehrkraft. Bewegung steht in style.css.
// laune: "" (freundlich), "jubel" (hüpft) oder "oje" (schief und mitfühlend)
"use strict";
let anzug = ""; // der angezogene Socki: Bildadresse, Shirtfarbe (#...) oder leer für den klassischen
const figur = (laune = "", skin = anzug) => {
  const farbe = skin[0] === "#";
  if (skin && !farbe) return `<span class="figur ${laune}" aria-hidden="true"><img class="f-leib" src="${skin}" alt=""></span>`;
  const oje = laune === "oje";
  const umriss = "M47 800 C50 640 43 590 44 480 C45 390 52 330 66 275 C90 200 150 130 245 82 C330 40 420 34 480 40 C560 46 610 65 640 100 C680 150 705 215 705 270 C705 340 675 395 625 422 C600 435 585 438 570 443 C590 480 590 530 591 580 C590 650 578 700 556 800";
  const saum = "M46 562 C200 548 300 548 400 556 C470 560 510 573 590 575";
  const mund = oje
    ? "M570 443 C520 454 460 448 400 440 C360 436 325 440 298 452 M286 436 C296 446 302 456 304 470"
    : "M570 443 C520 458 460 456 400 448 C350 441 325 432 293 420 M293 402 C292 420 284 434 276 443";
  const brauen = oje
    ? "M384 112 C400 104 412 104 424 106 M512 88 C532 90 552 98 569 110"
    : "M387 127 C400 118 410 113 424 110 M512 97 C530 95 550 96 569 99";
  const auge = (cx, cy, rx, ry, rest) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" ${rest}/>`;
  const L = [453, 219, 53, 82], R = [521, 208, 43, 88];
  return `<svg class="figur ${laune}" viewBox="0 0 730 745" aria-hidden="true">
  <defs><clipPath id="augeL">${auge(...L, "")}</clipPath><clipPath id="augeR">${auge(...R, "")}</clipPath></defs>
  <g class="f-leib">
    <path d="${umriss}" transform="translate(13 5)" fill="#c3c3c3"/>
    <path d="${umriss}" fill="#fff"/>
    <path d="${saum} C590 650 578 700 556 800 L47 800 Z" fill="${farbe ? skin : "#8ae1ff"}"/>
    <g fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round">
      <path d="${umriss}"/><path d="${saum}"/><path d="${mund}"/><path class="f-brauen" d="${brauen}"/>
    </g>
    <g class="f-augen">
      ${auge(...R, 'fill="#fff"')}<g clip-path="url(#augeR)">${auge(556, 217, 14, 56, 'class="f-pupille r"')}</g>${auge(...R, 'fill="none" stroke="#000"')}
      ${auge(...L, 'fill="#fff"')}<g clip-path="url(#augeL)">${auge(494, 219, 16, 58, 'class="f-pupille"')}</g>${auge(...L, 'fill="none" stroke="#000"')}
    </g>
  </g></svg>`;
};
