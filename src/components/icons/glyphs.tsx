import type { ReactNode } from "react";

import type { IconName } from "@/lib/icons/catalog";

import { C, P } from "@/components/icons/paint";

function tacos() {
  return (
    <g transform="translate(-0.61 -1.92) scale(1.051)">
      <P d="M2.5 18A9.5 9.5 0 0 1 21.5 18Z" fill="ochre" stroke="outline" sw={1.4} />
      <P d="M5.5 17.8A6.6 6.6 0 0 1 18.5 17.8" stroke="terracotta" sw={1.3} />
      <C cx={9} cy={15.6} r={1.2} fill="green" />
      <C cx={12.2} cy={14} r={1.2} fill="terracotta" />
      <C cx={15.2} cy={15.6} r={1.2} fill="green" />
    </g>
  );
}

function cocktailBar() {
  return (
    <g transform="translate(-1.80 -1.72) scale(1.150)">
      <P d="M3.5 4.5h17L12 13Z" fill="blue" stroke="outline" sw={1.3} />
      <P d="M6.8 7h10.4L12 11.3Z" fill="ochre" />
      <P d="M12 13v6" stroke="outline" sw={1.6} />
      <P d="M7.5 19.5h9" stroke="terracotta" sw={1.8} />
      <C cx={16} cy={5.6} r={1.8} fill="terracotta" stroke="outline" sw={0.8} />
    </g>
  );
}

function vegan() {
  return (
    <g transform="translate(-2.12 -1.48) scale(1.150)">
      <P d="M4.5 19.5C4.5 11 9.8 5 20 4c.6 9.8-5 15.5-15.5 15.5Z" fill="green" stroke="outline" sw={1.3} />
      <P d="M6.5 17.5c3.5-4.3 7.5-7.6 11.3-9.8" stroke="cream" sw={1.4} />
      <C cx={12.5} cy={12.8} r={1.3} fill="ochre" />
    </g>
  );
}

function coffee() {
  return (
    <g transform="translate(-2.27 -1.16) scale(1.150)">
      <P d="M4 9h12.5v5.5a5 5 0 0 1-5 5h-2.5a5 5 0 0 1-5-5Z" fill="cream" stroke="outline" sw={1.4} />
      <P d="M16.5 10.8H18a2.8 2.8 0 0 1 0 5.6h-1.6" stroke="outline" sw={1.4} />
      <P d="M4.3 11.2h11.9v1.8H4.3Z" fill="terracotta" />
      <C cx={10.2} cy={16} r={1.4} fill="ochre" stroke="outline" sw={0.7} />
      <P d="M8.3 3.4c-1 1.1-1 2.3 0 3.4M12.3 3.4c-1 1.1-1 2.3 0 3.4" stroke="blue" sw={1.4} />
    </g>
  );
}

function seafood() {
  return (
    <g transform="translate(1.00 0.04) scale(0.997)">
      <P d="M2.5 12c3.2-4.6 7.2-6.8 11.3-6.8 3.2 0 5.8 2.6 7.4 6.8-1.6 4.2-4.2 6.8-7.4 6.8-4.1 0-8.1-2.2-11.3-6.8Z" fill="blue" stroke="outline" sw={1.3} />
      <P d="M3 12 .8 7.8v8.4Z" fill="ochre" stroke="outline" sw={1} />
      <P d="M8 9.5c1.2 1.5 1.2 3.5 0 5M11 8c1.4 2.4 1.4 5.6 0 8" stroke="cream" sw={1} />
      <C cx={16.8} cy={10.4} r={1.3} fill="cream" stroke="outline" sw={0.7} />
      <C cx={16.8} cy={10.4} r={0.6} fill="outline" />
    </g>
  );
}

function beach() {
  return (
    <g transform="translate(-0.28 -0.14) scale(1.023)">
      <P d="M2.5 11.5a9.5 9.5 0 0 1 19 0c-3.2-1.8-6.3-1.8-9.5 0-3.2-1.8-6.3-1.8-9.5 0Z" fill="terracotta" stroke="outline" sw={1.2} />
      <P d="M12 2a9.5 9.5 0 0 1 4.8 9.5H12Z" fill="ochre" />
      <P d="M12 11.5 10.6 21" stroke="outline" sw={1.7} />
      <P d="M3 21c2-.9 4-.9 6 0s4 .9 6 0 4-.9 6 0" stroke="blue" sw={1.5} />
    </g>
  );
}

function restaurant() {
  return (
    <>
      <P d="M5 15.2c.4 2.6 3.2 4.4 7 4.4s6.6-1.8 7-4.4c-2.1 1-4.5 1-7 0-2.5 1-4.9 1-7 0Z" fill="cream" stroke="outline" sw={1.3} />
      <P d="M8.2 15.6c1.2.5 2.4.5 3.8 0 1.4.5 2.6.5 3.8 0" stroke="ochre" sw={1.3} />
      <C cx={12} cy={15.2} r={1.15} fill="terracotta" />
      <P d="M8.2 4.2v5.2M6.6 4.2v2.8M9.8 4.2v2.8M8.2 7.2v2.2" stroke="outline" sw={1.35} />
      <P d="M15.2 4.2c1.5 1.2 1.6 3.2.2 4.6l-.2 3.2" stroke="blue" sw={1.35} />
    </>
  );
}

function fineDining() {
  return (
    <>
      <P d="M5.2 16.4h13.6" stroke="terracotta" sw={1.7} />
      <P d="M6 16.2c0-5.2 2.6-8.6 6-9.2 3.4.6 6 4 6 9.2Z" fill="cream" stroke="outline" sw={1.3} />
      <C cx={12} cy={6.2} r={1.35} fill="ochre" stroke="outline" sw={0.8} />
      <P d="M9.2 12.4c.8.7 1.8.7 2.8 0 1 .7 2 .7 2.8 0" stroke="blue" sw={1.15} />
    </>
  );
}

function steak() {
  return (
    <>
      <P d="M5 13.2c.6-3.2 3.4-5.4 7.2-5.2 3.4.2 6 2.6 6.4 5.6.3 2.6-1.6 5-4.6 5.6-3.6.6-7.6-.6-9-2.4-.6-.8-.8-2-.0-3.6Z" fill="terracotta" stroke="outline" sw={1.3} />
      <P d="M8.2 12.2c1.4.2 2.2 1.2 2.2 2.4" stroke="cream" sw={1.2} />
      <C cx={14.6} cy={12.4} r={1.5} fill="ochre" />
      <C cx={16.8} cy={15.2} r={1.05} fill="cream" stroke="outline" sw={0.7} />
    </>
  );
}

function pizza() {
  return (
    <>
      <P d="M5.2 18.2 12 4.4l6.8 13.8Z" fill="ochre" stroke="outline" sw={1.3} />
      <P d="M6.4 16.6c1.8 1.5 3.6 1.8 5.6 1.2 2 .6 3.8.3 5.6-1.2" stroke="terracotta" sw={1.6} />
      <C cx={11} cy={12.2} r={1.15} fill="terracotta" />
      <C cx={13.6} cy={14.6} r={1.05} fill="green" />
      <C cx={12.2} cy={9.4} r={0.85} fill="cream" />
    </>
  );
}

function ramen() {
  return (
    <>
      <P d="M4 11.2h16v1.6c0 4-3.2 6.8-8 6.8s-8-2.8-8-6.8Z" fill="cream" stroke="outline" sw={1.3} />
      <P d="M6.2 13.4c1.2.8 2 .2 3.2.9 1.2.7 2 .1 3.2.9 1.2.8 2.2.2 3.4.8" stroke="ochre" sw={1.25} />
      <C cx={9.2} cy={15.2} r={1.15} fill="terracotta" />
      <P d="M15.4 4.2 18.6 13" stroke="outline" sw={1.35} />
      <P d="M17.6 4.6 20.2 12.6" stroke="blue" sw={1.25} />
    </>
  );
}

function brunch() {
  return (
    <>
      <P d="M6 16.8c.3 1.4 2.6 2.4 6 2.4s5.7-1 6-2.4c-1.8.7-4 .7-6 0s-4.2-.7-6 0Z" fill="ochre" stroke="outline" sw={1.2} />
      <P d="M6.6 14.2c.3 1.2 2.4 2 5.4 2s5.1-.8 5.4-2c-1.6.6-3.6.6-5.4 0s-3.8-.6-5.4 0Z" fill="cream" stroke="outline" sw={1.15} />
      <P d="M7.2 11.4c.3 1.1 2.2 1.8 4.8 1.8s4.5-.7 4.8-1.8c-1.4.5-3.2.5-4.8 0s-3.4-.5-4.8 0Z" fill="ochre" stroke="outline" sw={1.15} />
      <P d="M10.2 8.6h3.6v1.6h-3.6Z" fill="terracotta" stroke="outline" sw={0.8} />
      <C cx={12} cy={7.2} r={0.7} fill="green" />
    </>
  );
}

function bakery() {
  return (
    <>
      <P d="M5 15.2c1.2-6.2 6.4-8.4 12.2-5.2 1.2-2.6 3.2-2.2 3.4.2-2.4 1.4-4.2 3.6-4.6 6.4-3.6 1.6-7.6 1.2-11-1.4Z" fill="ochre" stroke="outline" sw={1.3} />
      <P d="M8.2 13.4c1.6-1.6 3.4-2.4 5.6-2.2" stroke="cream" sw={1.3} />
      <P d="M11.4 14.8c1.2-.8 2.4-1 3.8-.6" stroke="cream" sw={1.2} />
      <C cx={16.4} cy={8.6} r={0.9} fill="terracotta" />
    </>
  );
}

function dessert() {
  return (
    <>
      <P d="M8.4 13.2h7.2l1 6.2H7.4Z" fill="cream" stroke="outline" sw={1.25} />
      <C cx={9.6} cy={11.2} r={2.3} fill="ochre" stroke="outline" sw={1.1} />
      <C cx={14.2} cy={11.4} r={2.15} fill="blue" stroke="outline" sw={1.1} />
      <C cx={12} cy={8.6} r={1.15} fill="terracotta" stroke="outline" sw={0.7} />
      <P d="M12 7.4V5.6" stroke="green" sw={1.2} />
    </>
  );
}

function streetFood() {
  return (
    <>
      <P d="M5 18.4 18.6 5.2" stroke="outline" sw={1.5} />
      <C cx={8.2} cy={15.2} r={2.05} fill="terracotta" stroke="outline" sw={1.1} />
      <C cx={12} cy={11.6} r={2.05} fill="ochre" stroke="outline" sw={1.1} />
      <C cx={15.8} cy={8} r={2.05} fill="green" stroke="outline" sw={1.1} />
    </>
  );
}

function wineBar() {
  return (
    <>
      <P d="M7.2 4.2h9.6L12.2 13.2Z" fill="cream" stroke="outline" sw={1.3} />
      <P d="M8.4 8.2h7.2L12.2 12.4Z" fill="terracotta" />
      <P d="M12.2 13.2v4.6" stroke="outline" sw={1.45} />
      <P d="M8.2 19.6h8" stroke="ochre" sw={1.7} />
      <C cx={15.6} cy={6.2} r={0.85} fill="blue" />
    </>
  );
}

function pub() {
  return (
    <>
      <P d="M4.2 8.2h11.2v7.2a4 4 0 0 1-4 4H8.2a4 4 0 0 1-4-4Z" fill="cream" stroke="outline" sw={1.3} />
      <P d="M4.5 10.4h10.6v2.4H4.5Z" fill="ochre" />
      <P d="M5.2 8.2c1.6-1.6 3.2-1.6 4.8 0 1.6-1.6 3.2-1.6 4.8 0" fill="cream" stroke="outline" sw={1.1} />
      <P d="M15.4 10.2h2.2a2.4 2.4 0 0 1 0 4.8h-2.2" stroke="outline" sw={1.35} />
    </>
  );
}

function mezcal() {
  return (
    <>
      <P d="M6.2 6.2h11.6L14.2 14.2H9.8Z" fill="cream" stroke="outline" sw={1.3} />
      <P d="M7.4 9.2h9.2l-1.6 3.6H9Z" fill="ochre" />
      <P d="M10.4 14.2h3.2l-.4 3.2h-2.4Z" fill="terracotta" stroke="outline" sw={1} />
      <P d="M8.4 19.4h7.2" stroke="outline" sw={1.6} />
    </>
  );
}

function rooftop() {
  return (
    <>
      <C cx={16.4} cy={6.4} r={2.3} fill="ochre" stroke="outline" sw={1} />
      <P d="M3.4 16.2 8.2 11.4h3.2L8.6 16.2Z" fill="blue" stroke="outline" sw={1.2} />
      <P d="M9.6 16.2 13.2 10.2h3.4L13.2 16.2Z" fill="terracotta" stroke="outline" sw={1.2} />
      <P d="M3 18.6h18" stroke="outline" sw={1.5} />
      <P d="M6.2 18.6v2.2M12 18.6v2.2M17.4 18.6v2.2" stroke="green" sw={1.3} />
    </>
  );
}

function nightlife() {
  return (
    <>
      <P d="M14.2 4.4a6.6 6.6 0 1 0 5.2 10.4 5.4 5.4 0 0 1-5.2-10.4Z" fill="blue" stroke="outline" sw={1.25} />
      <P d="M6.2 7.2 7.4 9.4 5.2 10.2 7.4 11.2 6.6 13.4 8.4 12 9.8 13.8 9.6 11.4 11.8 10.8 9.6 9.6 10.4 7.4 8.4 8.2Z" fill="ochre" stroke="outline" sw={0.7} />
      <C cx={16.8} cy={6.2} r={0.7} fill="cream" />
    </>
  );
}

function park() {
  return (
    <>
      <P d="M11.2 14.2h1.6V20h-1.6Z" fill="terracotta" stroke="outline" sw={0.9} />
      <C cx={12} cy={10.2} r={5.2} fill="green" stroke="outline" sw={1.25} />
      <P d="M9.2 10.4c1.6-2.2 3.4-3 5.4-2.6" stroke="cream" sw={1.25} />
      <C cx={14.2} cy={12.2} r={0.9} fill="ochre" />
    </>
  );
}

function viewpoint() {
  return (
    <>
      <C cx={15.6} cy={6.6} r={2.4} fill="ochre" stroke="outline" sw={1} />
      <P d="M2.4 17.4 8.2 11.2l3.2 3.2 3.4-4.2 6.8 7.2Z" fill="blue" stroke="outline" sw={1.25} />
      <P d="M2.4 19.6h19.2" stroke="green" sw={1.5} />
    </>
  );
}

function museum() {
  return (
    <>
      <P d="M3.6 9.2 12 4.2l8.4 5Z" fill="cream" stroke="outline" sw={1.25} />
      <P d="M6.2 10.2h1.8V17h-1.8ZM11.1 10.2h1.8V17h-1.8ZM16 10.2h1.8V17H16Z" fill="blue" stroke="outline" sw={0.9} />
      <P d="M3.8 17.6h16.4v1.8H3.8Z" fill="terracotta" stroke="outline" sw={1} />
    </>
  );
}

function shopping() {
  return (
    <>
      <P d="M6.2 9.2h11.6l-.8 10.2H7Z" fill="cream" stroke="outline" sw={1.3} />
      <P d="M9 9.2c0-2.4 1.2-4 3-4s3 1.6 3 4" stroke="outline" sw={1.35} />
      <P d="M8.2 12.4h7.6" stroke="ochre" sw={1.4} />
      <C cx={12} cy={15.2} r={1.05} fill="terracotta" />
    </>
  );
}

function spa() {
  return (
    <>
      <P d="M5.2 17.4c1.6-1.2 3.2-1.2 4.8 0 1.6-1.2 3.2-1.2 4.8 0 1.6-1.2 3.2-1.2 4.4 0" stroke="blue" sw={1.4} />
      <C cx={8.4} cy={13.4} r={2.15} fill="cream" stroke="outline" sw={1.1} />
      <C cx={12.6} cy={11.2} r={2.35} fill="ochre" stroke="outline" sw={1.1} />
      <C cx={16.2} cy={14} r={1.7} fill="green" stroke="outline" sw={1} />
    </>
  );
}

function activity() {
  return (
    <>
      <C cx={12} cy={12} r={7.2} fill="cream" stroke="outline" sw={1.3} />
      <C cx={12} cy={12} r={4.4} fill="ochre" stroke="outline" sw={1.1} />
      <C cx={12} cy={12} r={1.7} fill="terracotta" />
    </>
  );
}

function hiddenGem() {
  return (
    <>
      <P d="M12 3.2 20.2 12 12 20.8 3.8 12Z" fill="blue" stroke="outline" sw={1.25} />
      <P d="M12 3.2 8.4 12 12 20.8 15.6 12Z" fill="cream" />
      <P d="M3.8 12h16.4" stroke="outline" sw={1} />
      <C cx={12} cy={12} r={1.15} fill="ochre" />
    </>
  );
}

function book() {
  return (
    <>
      <P d="M5 5.2h6.2c1.6 0 2.6.8 2.6 2.2V19c-.8-.8-1.8-1-2.6-1H5Z" fill="cream" stroke="outline" sw={1.25} />
      <P d="M19 5.2h-6.2C11.2 5.2 10.2 6 10.2 7.4V19c.8-.8 1.8-1 2.6-1H19Z" fill="ochre" stroke="outline" sw={1.25} />
      <P d="M7 8.4h3.2M7 11h3.2" stroke="blue" sw={1.1} />
      <P d="M13.6 8.6H17" stroke="terracotta" sw={1.15} />
    </>
  );
}

function boot() {
  return (
    <>
      <P d="M8.2 3.6h4.4l1.2 8.2 4.4 1.6v3.2H6.4v-3.4l1.8-.8Z" fill="terracotta" stroke="outline" sw={1.25} />
      <P d="M8.6 7.2h4.2M8.8 9.6h3.6" stroke="cream" sw={1.15} />
      <P d="M6.2 16.6h12.2" stroke="ochre" sw={1.6} />
    </>
  );
}

function hotel() {
  return (
    <>
      <P d="M4 15.6V9.2h4.2v6.4" fill="blue" stroke="outline" sw={1.2} />
      <P d="M7.6 12.4h11.2v5.2H7.6Z" fill="cream" stroke="outline" sw={1.25} />
      <P d="M8.4 12.4v2.4h3.2v-2.4" fill="ochre" stroke="outline" sw={0.9} />
      <P d="M3.6 17.8h16.8" stroke="terracotta" sw={1.6} />
    </>
  );
}

function transit() {
  return (
    <>
      <P d="M6.2 4.4h11.6a2 2 0 0 1 2 2V15l-2.2 2.4H6.4L4.2 15V6.4a2 2 0 0 1 2-2Z" fill="blue" stroke="outline" sw={1.25} />
      <P d="M7.2 7.2h4v3.4h-4ZM12.6 7.2h4.2v3.4h-4.2Z" fill="cream" />
      <P d="M6.4 13.2h11.2" stroke="ochre" sw={1.3} />
      <C cx={8.2} cy={17.6} r={1.15} fill="terracotta" stroke="outline" sw={0.7} />
      <C cx={15.8} cy={17.6} r={1.15} fill="terracotta" stroke="outline" sw={0.7} />
    </>
  );
}

function mexican() {
  return (
    <>
      <P d="M8.2 14.6c.2-4.6 2.4-8.2 6.6-10.2 1.6 3.4.6 7.2-1.6 10.2 2.4.2 4.6 1.4 5.6 3.4-3.4.8-6.6.2-10.6-3.4Z" fill="terracotta" stroke="outline" sw={1.25} />
      <P d="M13.2 8.4c.8 1.6.6 3.2-.2 4.6" stroke="cream" sw={1.2} />
      <P d="M7.2 13.2c-1.6-.2-3.2.6-4 2.2 2 .2 3.4-.2 4.4-1.2" fill="green" stroke="outline" sw={1} />
    </>
  );
}

function italian() {
  return (
    <>
      <P d="M7.4 4.2v6.2c0 2.4 1.6 4 4.2 4" stroke="outline" sw={1.45} />
      <P d="M6 4.2v2.6M8.8 4.2v2.6" stroke="outline" sw={1.3} />
      <P d="M11.2 12.6c1.6 1.4 2.2 3 1.4 4.8 2.2-.4 4.2-2 5.2-4.2-1.6.2-3 .2-4.4-.2-1-.6-1.8-.8-2.2-.4Z" fill="ochre" stroke="outline" sw={1.15} />
      <C cx={16.4} cy={15.6} r={1} fill="terracotta" />
    </>
  );
}

function japanese() {
  return (
    <>
      <P d="M5.2 13.6c.4 2.4 3 4 6.8 4s6.4-1.6 6.8-4c-2 .8-4.4.8-6.8 0s-4.8-.8-6.8 0Z" fill="cream" stroke="outline" sw={1.25} />
      <P d="M6.4 12.2c.6-2.2 3-3.6 5.6-3.6s5 .4 5.6 3.6c-1.6-.6-3.6-.6-5.6 0s-4 .6-5.6 0Z" fill="terracotta" stroke="outline" sw={1.15} />
      <P d="M10.2 9.2c.6-1.6 1.4-2.4 1.8-2.4s1.2.8 1.8 2.4" stroke="green" sw={1.3} />
    </>
  );
}

function indian() {
  return (
    <>
      <P d="M4.4 12.2h15.2v1.4c0 3.6-3.2 6-7.6 6s-7.6-2.4-7.6-6Z" fill="cream" stroke="outline" sw={1.25} />
      <P d="M6.2 13.4h11.6c-.4 2.4-2.6 4-5.8 4s-5.4-1.6-5.8-4Z" fill="ochre" />
      <P d="M7.2 9.4c1.4-2.6 3.2-3.6 4.8-3.2 1.6-.4 3.4.6 4.8 3.2" fill="terracotta" stroke="outline" sw={1.05} />
      <C cx={12} cy={14.6} r={0.85} fill="green" />
    </>
  );
}

function thai() {
  return (
    <>
      <P d="M4.6 12.4h14.8v1.2c0 3.4-3 5.8-7.4 5.8s-7.4-2.4-7.4-5.8Z" fill="cream" stroke="outline" sw={1.25} />
      <P d="M6.4 13.4h11.2c-.3 2.2-2.4 3.6-5.6 3.6s-5.3-1.4-5.6-3.6Z" fill="ochre" />
      <P d="M14.6 6.2c2.2 1.2 3.2 3.2 2.4 5.2-2.2-.4-4.2-1.8-5.4-3.6 1.2-.8 2.2-1.2 3-1.6Z" fill="green" stroke="outline" sw={1} />
      <C cx={9.2} cy={14.8} r={0.8} fill="terracotta" />
    </>
  );
}

function spanish() {
  return (
    <>
      <P d="M3.4 13.2h17.2c-.2 2.6-4 4.6-8.6 4.6s-8.4-2-8.6-4.6Z" fill="ochre" stroke="outline" sw={1.25} />
      <P d="M2.6 12.2h18.8" stroke="outline" sw={1.5} />
      <C cx={8.4} cy={14.2} r={0.85} fill="green" />
      <C cx={12} cy={14.8} r={0.95} fill="terracotta" />
      <C cx={15.4} cy={14.2} r={0.85} fill="cream" stroke="outline" sw={0.6} />
      <P d="M4.2 12.2 3.2 14.6M19.8 12.2l1 2.4" stroke="blue" sw={1.3} />
    </>
  );
}

function french() {
  return (
    <>
      <P d="M4.2 14.6c2.2-2.4 6.4-6.6 15.2-7.4-.2 2.4-1.6 4.2-3.6 5.4-2.6 1.4-6.4 2.4-11.6 2Z" fill="ochre" stroke="outline" sw={1.25} />
      <P d="M8.2 12.2c1.4-.6 2.2-.4 3.2.2M12.4 10.6c1.2-.6 2-.2 2.8.4" stroke="cream" sw={1.15} />
      <P d="M6.4 15.8c.8 1.6 1.2 2.6.6 3.4" stroke="terracotta" sw={1.2} />
    </>
  );
}

function greek() {
  return (
    <>
      <P d="M5.2 10.2h13.6c.4 4.2-2.4 8.2-6.8 8.2S4.8 14.4 5.2 10.2Z" fill="ochre" stroke="outline" sw={1.25} />
      <P d="M8.2 10.2c.2-2.4 1.6-4.2 3.8-4.2s3.6 1.8 3.8 4.2" stroke="outline" sw={1.25} />
      <P d="M8.4 13.2h7.2" stroke="green" sw={1.4} />
      <C cx={10} cy={15.2} r={0.85} fill="terracotta" />
      <C cx={14} cy={15.2} r={0.85} fill="cream" stroke="outline" sw={0.6} />
    </>
  );
}

function korean() {
  return (
    <>
      <P d="M4.4 11.6h15.2v1.4c0 3.8-3.2 6.4-7.6 6.4s-7.6-2.6-7.6-6.4Z" fill="cream" stroke="outline" sw={1.25} />
      <P d="M6.6 13.2h4.2v2.2H6.6Z" fill="green" />
      <P d="M11.4 13.2h2.4v2.6h-2.4Z" fill="terracotta" />
      <P d="M14.4 13.2h3.2v2.2h-3.2Z" fill="ochre" />
      <C cx={12} cy={16.6} r={1.15} fill="ochre" stroke="outline" sw={0.7} />
    </>
  );
}

function chinese() {
  return (
    <>
      <P d="M5.2 11.2c1.6-3.6 4.2-5.2 7.4-4.6 2.4-2.2 5.4-1.4 6.2 1.4-1.8 1.2-4.6 2.4-8.2 2.6-2 .2-4 .4-5.4.6Z" fill="cream" stroke="outline" sw={1.25} />
      <P d="M7.4 10.4c1.2.6 2.2.6 3.4 0M11.6 10.2c1 .6 2 .5 3.2-.1" stroke="outline" sw={1} />
      <C cx={13.6} cy={13.6} r={0.9} fill="ochre" />
      <P d="M6.4 14.8c2.2 2.4 4.6 3.2 7.2 2.6" stroke="terracotta" sw={1.2} />
    </>
  );
}

function vietnamese() {
  return (
    <>
      <P d="M4.4 12h15.2v1.2c0 3.6-3.2 6.2-7.6 6.2s-7.6-2.6-7.6-6.2Z" fill="cream" stroke="outline" sw={1.25} />
      <P d="M6.4 13.4c1.4.8 2.4.2 3.8.8 1.4.6 2.4 0 3.8.8 1.2.6 2.2.2 3.2.6" stroke="ochre" sw={1.2} />
      <P d="M15.2 6.4c1.8 1.4 2.6 3.2 1.8 5" fill="green" stroke="outline" sw={1} />
      <C cx={9.2} cy={8.6} r={1.35} fill="ochre" stroke="outline" sw={0.8} />
    </>
  );
}

function middleEastern() {
  return (
    <>
      <P d="M4.6 13.4h14.8c-.2 3.4-3.2 5.6-7.4 5.6s-7.2-2.2-7.4-5.6Z" fill="cream" stroke="outline" sw={1.25} />
      <P d="M7.2 13.2c.4-2.4 2.2-4 4.8-4s4.4 1.6 4.8 4" fill="ochre" />
      <C cx={9.2} cy={10.2} r={1.55} fill="green" stroke="outline" sw={0.9} />
      <C cx={14.6} cy={10.4} r={1.45} fill="green" stroke="outline" sw={0.9} />
      <C cx={12} cy={14.6} r={0.75} fill="terracotta" />
    </>
  );
}

function turkish() {
  return (
    <>
      <P d="M9.2 5.2h5.6l1.4 8.2H7.8Z" fill="cream" stroke="outline" sw={1.25} />
      <P d="M8.8 8.4h6.4l.6 3.6H8.2Z" fill="terracotta" />
      <P d="M6.4 15.2h11.2c-.2 2.2-2.4 3.6-5.6 3.6s-5.4-1.4-5.6-3.6Z" fill="ochre" stroke="outline" sw={1.15} />
      <C cx={12} cy={6.6} r={0.7} fill="ochre" />
    </>
  );
}

function scottish() {
  return (
    <>
      <P d="M11.2 12.2h1.6V20h-1.6Z" fill="green" stroke="outline" sw={0.8} />
      <P d="M8.4 16.2c-2.4.2-3.6 1.6-3.2 3.2 2-.6 3.4-1.6 4.6-3.2Z" fill="green" stroke="outline" sw={0.9} />
      <C cx={12} cy={8.4} r={3.3} fill="blue" stroke="outline" sw={1.2} />
      <P d="M12 4.6v2.2M8.6 6.4l1.6 1.6M15.4 6.4 13.8 8M7.6 9.6l1.8.4M16.4 9.6l-1.8.4" stroke="outline" sw={1.05} />
      <C cx={12} cy={8.4} r={1.05} fill="ochre" />
    </>
  );
}

function british() {
  return (
    <>
      <P d="M6.2 9.2h8.4v5.2a3.4 3.4 0 0 1-3.4 3.4H9.6a3.4 3.4 0 0 1-3.4-3.4Z" fill="cream" stroke="outline" sw={1.25} />
      <P d="M6.5 11.2h7.8v1.6H6.5Z" fill="ochre" />
      <P d="M14.6 10.6h1.6a2.2 2.2 0 0 1 0 4.4h-1.6" stroke="outline" sw={1.25} />
      <P d="M4.4 19.2h15.2" stroke="blue" sw={1.5} />
      <P d="M9.2 5.6c-.8.9-.8 1.8 0 2.6" stroke="blue" sw={1.15} />
    </>
  );
}

function american() {
  return (
    <>
      <P d="M4.4 9.2c1.2-2.4 3.6-3.4 7.6-3.2 4 .2 6.4 1.2 7.6 3.2-2.2.8-4.8.8-7.6 0s-5.4-.8-7.6 0Z" fill="ochre" stroke="outline" sw={1.2} />
      <P d="M5.2 11.2h13.6v1.6H5.2Z" fill="green" stroke="outline" sw={0.8} />
      <P d="M5 13.2h14v2.2c0 .4-3 1.2-7 1.2s-7-.8-7-1.2Z" fill="terracotta" stroke="outline" sw={1.05} />
      <P d="M4.6 16.2c1.4 2.2 4 3.2 7.4 3.2s6-1 7.4-3.2c-2.2.8-4.8.8-7.4 0s-5.2-.8-7.4 0Z" fill="cream" stroke="outline" sw={1.15} />
    </>
  );
}

function peruvian() {
  return (
    <>
      <P d="M7.2 7.2h9.6l1.2 8.4H6Z" fill="cream" stroke="outline" sw={1.25} />
      <P d="M7.4 10.4h9.2l.4 3.2H7Z" fill="blue" />
      <C cx={10} cy={12.2} r={0.85} fill="cream" />
      <C cx={13.6} cy={12.6} r={0.85} fill="cream" />
      <C cx={15.8} cy={8.2} r={1.45} fill="ochre" stroke="outline" sw={0.8} />
      <P d="M8.4 6.2c1.6-1.6 2.8-1.6 4.2 0" stroke="green" sw={1.25} />
    </>
  );
}

function portuguese() {
  return (
    <>
      <P d="M6.2 12.4h11.6l-1.2 5.2c-.4 1.4-2.2 2.4-4.6 2.4s-4.2-1-4.6-2.4Z" fill="ochre" stroke="outline" sw={1.25} />
      <P d="M7.4 10.2c.6-2.6 2.4-4 4.6-4s4 .4 4.6 4c-1.4-.6-3-.6-4.6 0s-3.2.6-4.6 0Z" fill="terracotta" stroke="outline" sw={1.15} />
      <P d="M9.4 13.6c.8.8 1.6 1 2.6.6 1 .4 1.8.2 2.6-.6" stroke="cream" sw={1.15} />
    </>
  );
}

function ai() {
  return (
    <>
      <P d="M12 2.8 13.6 8.4 19.4 10 13.6 11.6 12 17.2 10.4 11.6 4.6 10 10.4 8.4Z" fill="ochre" stroke="outline" sw={1.15} />
      <C cx={17.4} cy={16.2} r={1.35} fill="terracotta" stroke="outline" sw={0.7} />
      <C cx={6.4} cy={5.4} r={0.85} fill="blue" />
    </>
  );
}

function plane() {
  return (
    <>
      <P d="M3.4 13.2 20.4 6.4l-6.2 12.2-2.2-4.2-4.6 2.2Z" fill="blue" stroke="outline" sw={1.2} />
      <P d="M11.8 14.2 10.2 19.2l2.8-2.4" fill="ochre" stroke="outline" sw={0.9} />
      <C cx={15.2} cy={9.6} r={0.75} fill="cream" />
    </>
  );
}

function home() {
  return (
    <>
      <P d="M4 11.2 12 4.2l8 7" fill="terracotta" stroke="outline" sw={1.25} />
      <P d="M6.4 10.6V19h11.2v-8.4" fill="cream" stroke="outline" sw={1.25} />
      <P d="M10.4 19v-4.2h3.2V19" fill="blue" stroke="outline" sw={1} />
    </>
  );
}

function pin() {
  return (
    <>
      <P d="M12 21.2s-6.2-6.2-6.2-10.2a6.2 6.2 0 0 1 12.4 0c0 4-6.2 10.2-6.2 10.2Z" fill="blue" stroke="outline" sw={1.25} />
      <C cx={12} cy={10.8} r={2.1} fill="cream" />
    </>
  );
}

function check() {
  return <P d="M5 12.4 9.6 17.2 19 6.8" stroke="outline" sw={2.2} />;
}

function city() {
  return (
    <>
      <P d="M3.4 19.4V9.2h4.4v10.2" fill="blue" stroke="outline" sw={1.15} />
      <P d="M8.2 19.4V5.2h5.2v14.2" fill="cream" stroke="outline" sw={1.2} />
      <P d="M13.8 19.4V11.2h6.4v8.2" fill="terracotta" stroke="outline" sw={1.15} />
      <P d="M9.4 8h1.2M11.6 8h1.2M9.4 11h1.2M11.6 11h1.2M15.2 13.6h1.2M17.4 13.6h1.2" stroke="ochre" sw={1.15} />
    </>
  );
}

function route() {
  return (
    <>
      <P d="M6.2 16.6c2.4-1.2 3.2-4 5-5.2 1.8-1.2 3.4-1 6.2-3.2" stroke="outline" sw={1.45} />
      <C cx={6} cy={17} r={2.1} fill="terracotta" stroke="outline" sw={1} />
      <C cx={17.6} cy={7.2} r={2.1} fill="ochre" stroke="outline" sw={1} />
      <C cx={12.2} cy={12.2} r={1.15} fill="blue" />
    </>
  );
}

function luggage() {
  return (
    <>
      <P d="M7 8.2h10v10.2H7Z" fill="cream" stroke="outline" sw={1.3} />
      <P d="M7 11.4h10" stroke="terracotta" sw={1.5} />
      <P d="M10 8.2V5.6h4V8.2" stroke="outline" sw={1.3} />
      <C cx={9.2} cy={14.6} r={0.7} fill="ochre" />
      <C cx={14.8} cy={14.6} r={0.7} fill="blue" />
    </>
  );
}

function family() {
  return (
    <>
      <C cx={12} cy={12.2} r={5.2} fill="ochre" stroke="outline" sw={1.25} />
      <C cx={7.2} cy={8.4} r={2.05} fill="cream" stroke="outline" sw={1} />
      <C cx={16.8} cy={8.4} r={2.05} fill="cream" stroke="outline" sw={1} />
      <C cx={10.2} cy={11.6} r={0.7} fill="outline" />
      <C cx={13.8} cy={11.6} r={0.7} fill="outline" />
      <P d="M10.4 14.4c.6.8 1.4 1 1.6 1s1-.2 1.6-1" stroke="terracotta" sw={1.15} />
    </>
  );
}

function mountain() {
  return (
    <>
      <P d="M2.6 18.6 9.2 8.2l3.2 4.4 2.2-3.2L21.4 18.6Z" fill="blue" stroke="outline" sw={1.25} />
      <P d="M9.2 8.2 11.2 11.6 13.4 9.4 12.4 8.2Z" fill="cream" />
      <C cx={17.2} cy={6.2} r={1.7} fill="ochre" stroke="outline" sw={0.8} />
    </>
  );
}

function weekend() {
  return (
    <>
      <C cx={12} cy={11} r={4.2} fill="ochre" stroke="outline" sw={1.2} />
      <P d="M12 4.2v1.6M12 16.2v1.6M5.2 11H6.8M17.2 11h1.6M7.2 6.2l1.1 1.1M15.7 14.7l1.1 1.1M16.8 6.2l-1.1 1.1M8.3 14.7 7.2 15.8" stroke="terracotta" sw={1.25} />
      <P d="M4 19.4h16" stroke="blue" sw={1.5} />
    </>
  );
}

function wave() {
  return (
    <>
      <P d="M2.4 9.2c2 .9 3.4.9 5.2 0s3.4-.9 5.2 0 3.4.9 5.2 0 3.2-.9 3.6 0" stroke="blue" sw={1.6} />
      <P d="M2.4 14.2c2 .9 3.4.9 5.2 0s3.4-.9 5.2 0 3.4.9 5.2 0 3.2-.9 3.6 0" stroke="ochre" sw={1.6} />
      <P d="M3.2 18.6c2.2.6 3.6.2 5.4-.4" stroke="terracotta" sw={1.4} />
    </>
  );
}

function neighborhood() {
  return (
    <>
      <P d="M2.6 11.2 7.2 7.2l4.4 4" fill="terracotta" stroke="outline" sw={1.1} />
      <P d="M4 11v6.4h6.2V11" fill="cream" stroke="outline" sw={1.15} />
      <P d="M11.2 12.4 16 8.2l5.2 4.2" fill="ochre" stroke="outline" sw={1.1} />
      <P d="M12.8 12.2V18h6.6v-5.8" fill="blue" stroke="outline" sw={1.15} />
      <P d="M15.2 18v-2.4h2.2V18" fill="cream" />
    </>
  );
}

function map() {
  return (
    <>
      <P d="M4.2 6.2 9 4.4l6 2.2 4.8-1.8V17.6L15 19.4 9 17.2 4.2 19Z" fill="cream" stroke="outline" sw={1.25} />
      <P d="M9 4.4v12.8M15 6.6v12.8" stroke="outline" sw={1.05} />
      <P d="M6.2 9.2c1.6 1.2 2.4 1 3.6-.2" stroke="ochre" sw={1.25} />
      <C cx={16.6} cy={11.2} r={1} fill="terracotta" />
    </>
  );
}

function calendar() {
  return (
    <>
      <P d="M4.4 7.2h15.2V19H4.4Z" fill="cream" stroke="outline" sw={1.25} />
      <P d="M4.4 7.2h15.2v3.2H4.4Z" fill="terracotta" />
      <P d="M8 4.6v3.2M16 4.6v3.2" stroke="outline" sw={1.4} />
      <C cx={8.4} cy={13.6} r={0.8} fill="ochre" />
      <C cx={12} cy={13.6} r={0.8} fill="blue" />
      <C cx={15.6} cy={13.6} r={0.8} fill="green" />
    </>
  );
}

function rain() {
  return (
    <>
      <P d="M7.2 14.2a4 4 0 0 1-.4-7.6 5 5 0 0 1 9.4-1.2 3.6 3.6 0 0 1 1.2 7" fill="cream" stroke="outline" sw={1.25} />
      <P d="M8.2 16.2v2.4M12 16.6v2.6M15.6 16.2v2.4" stroke="blue" sw={1.45} />
      <C cx={15.2} cy={8.4} r={0.75} fill="ochre" />
    </>
  );
}

function compass() {
  return (
    <>
      <C cx={12} cy={12} r={7.4} fill="cream" stroke="outline" sw={1.3} />
      <P d="M12 5.6 13.6 12 12 18.4 10.4 12Z" fill="blue" stroke="outline" sw={0.9} />
      <P d="M14.8 9.2 12 12 9.2 14.8 12 12Z" fill="terracotta" />
      <C cx={12} cy={12} r={1} fill="ochre" />
    </>
  );
}

function candle() {
  return (
    <>
      <P d="M9 11.2h6V20H9Z" fill="cream" stroke="outline" sw={1.25} />
      <P d="M9.4 14.2h5.2" stroke="ochre" sw={1.2} />
      <P d="M12 11.2c.2-2.2 1.6-3.2 1.6-4.8 0-1.4-1.2-2.2-1.6-2.6-.4.4-1.6 1.2-1.6 2.6 0 1.6 1.4 2.6 1.6 4.8Z" fill="ochre" stroke="outline" sw={1} />
      <P d="M12 6.2c.4.6.4 1.2 0 1.8" stroke="terracotta" sw={1} />
    </>
  );
}

function search() {
  return (
    <>
      <C cx={10.6} cy={10.6} r={5.2} fill="cream" stroke="outline" sw={1.45} />
      <P d="M14.4 14.4 19.2 19.2" stroke="terracotta" sw={1.8} />
      <P d="M8.4 9.2c.8-1.2 2-1.8 3.2-1.6" stroke="blue" sw={1.15} />
    </>
  );
}

function walk() {
  return (
    <>
      <C cx={13.2} cy={4.8} r={1.7} fill="ochre" stroke="outline" sw={1} />
      <P d="M8.4 10.2 12 9.2l1.6 3.2 2.6-1.4" stroke="outline" sw={1.45} />
      <P d="M12.4 12.2 10.2 19.4" stroke="blue" sw={1.45} />
      <P d="M13.2 13.4 16.4 19.2" stroke="terracotta" sw={1.45} />
      <P d="M8.2 10.2 6.4 13.6" stroke="green" sw={1.35} />
    </>
  );
}

function camera() {
  return (
    <>
      <P d="M4 8.2h3.2l1.2-2h7.2l1.2 2H20v10.2H4Z" fill="cream" stroke="outline" sw={1.35} />
      <C cx={12} cy={13.2} r={3.1} fill="blue" stroke="outline" sw={1.2} />
      <C cx={12} cy={13.2} r={1.2} fill="ochre" />
    </>
  );
}

function note() {
  return (
    <>
      <P d="M9 4.2v15.2" stroke="outline" sw={1.5} />
      <P d="M9 6.2c3.2-2 6.2-1 8.2.4v8.4c-2-1.4-5-2.4-8.2-.4" fill="terracotta" stroke="outline" sw={1.2} />
      <P d="M15.2 5.2c.4 1.6.2 3.2-.6 4.4" stroke="ochre" sw={1.2} />
    </>
  );
}

function play() {
  return (
    <>
      <C cx={12} cy={12} r={8} fill="cream" stroke="outline" sw={1.35} />
      <P d="M10.2 8.4 16.4 12 10.2 15.6Z" fill="terracotta" stroke="outline" sw={1.1} />
    </>
  );
}

function bird() {
  return (
    <>
      <P d="M4.2 14.2c2.2-4.6 5.4-7 9.4-7.4 1.6 1.8 2.2 3.6 1.8 5.4-2 .2-3.8-.2-5.4-1.2-1.6 2.2-2.2 4-1.6 5.6-2.4-.6-4.2-1.6-5.4-3" fill="blue" stroke="outline" sw={1.2} />
      <P d="M14.2 7.2c1.6-.8 3.2-.8 4.8 0" stroke="ochre" sw={1.2} />
    </>
  );
}

function chat() {
  return (
    <>
      <P d="M5 6.2h14v9.2H9.2L5 18.2Z" fill="cream" stroke="outline" sw={1.35} />
      <C cx={9} cy={10.6} r={1} fill="terracotta" />
      <C cx={12} cy={10.6} r={1} fill="ochre" />
      <C cx={15} cy={10.6} r={1} fill="green" />
    </>
  );
}

export const GLYPHS: Record<IconName, () => ReactNode> = {
  tacos,
  "cocktail-bar": cocktailBar,
  vegan,
  coffee,
  seafood,
  beach,
  restaurant,
  "fine-dining": fineDining,
  steak,
  pizza,
  ramen,
  brunch,
  bakery,
  dessert,
  "street-food": streetFood,
  "wine-bar": wineBar,
  pub,
  mezcal,
  rooftop,
  nightlife,
  park,
  viewpoint,
  museum,
  shopping,
  spa,
  activity,
  "hidden-gem": hiddenGem,
  book,
  boot,
  hotel,
  transit,
  mexican,
  italian,
  japanese,
  indian,
  thai,
  spanish,
  french,
  greek,
  korean,
  chinese,
  vietnamese,
  "middle-eastern": middleEastern,
  turkish,
  scottish,
  british,
  american,
  peruvian,
  portuguese,
  ai,
  plane,
  home,
  pin,
  check,
  city,
  route,
  luggage,
  family,
  mountain,
  weekend,
  wave,
  neighborhood,
  map,
  calendar,
  rain,
  compass,
  candle,
  search,
  walk,
  camera,
  note,
  play,
  bird,
  chat,
};
