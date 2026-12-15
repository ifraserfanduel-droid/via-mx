import type { ReactNode } from "react";

import type { IconName } from "@/lib/icons/catalog";

import { C, P, type Paint } from "@/components/icons/paint";

/** Cloth of every flag. Bands use the Talavera palette, not literal flag hex. */
const FX = 2.2;
const FY = 4.2;
const FW = 19.6;
const FH = 15.6;

function box(x: number, y: number, w: number, h: number) {
  const r = (n: number) => Math.round(n * 100) / 100;
  return `M${r(x)} ${r(y)}h${r(w)}v${r(h)}h${r(-w)}Z`;
}

function starPath(cx: number, cy: number, r: number) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? r : r * 0.4;
    const angle = -Math.PI / 2 + i * (Math.PI / 5);
    pts.push(`${(cx + Math.cos(angle) * radius).toFixed(2)} ${(cy + Math.sin(angle) * radius).toFixed(2)}`);
  }
  return `M${pts.join("L")}Z`;
}

function sparklePath(cx: number, cy: number, r: number) {
  const inner = r * 0.18;
  return `M${cx} ${cy - r}L${cx + inner} ${cy - inner}L${cx + r} ${cy}L${cx + inner} ${cy + inner}L${cx} ${cy + r}L${cx - inner} ${cy + inner}L${cx - r} ${cy}L${cx - inner} ${cy - inner}Z`;
}

function flagBands(dir: "v" | "h", stops: { paint: Paint; share: number }[]) {
  const total = stops.reduce((sum, stop) => sum + stop.share, 0);
  const span = dir === "v" ? FW : FH;
  let at = dir === "v" ? FX : FY;
  return stops.map((stop) => {
    const size = (span * stop.share) / total;
    const d = dir === "v" ? box(at, FY, size + 0.35, FH) : box(FX, at, FW, size + 0.35);
    at += size;
    return { d, paint: stop.paint };
  });
}

function Flag({
  dir,
  stops,
  children,
}: {
  dir: "v" | "h";
  stops: { paint: Paint; share: number }[];
  children?: ReactNode;
}) {
  return (
    <>
      {flagBands(dir, stops).map((band, index) => (
        <P key={index} d={band.d} fill={band.paint} />
      ))}
      {children}
      <P d={box(FX, FY, FW, FH)} stroke="outline" sw={1.45} />
    </>
  );
}

function sparkles(single: boolean) {
  return (
    <>
      <P d={sparklePath(single ? 12 : 10.5, single ? 12 : 13, single ? 8.2 : 6.6)} fill="ochre" stroke="outline" sw={1.15} />
      {single ? null : <P d={sparklePath(18.2, 6.2, 2.6)} fill="terracotta" stroke="outline" sw={0.8} />}
    </>
  );
}

function tacos() {
  return (
    <>
      <P d="M3.6 9.4C3.6 16.2 7 21.2 12 21.2s8.4-5 8.4-11.8C16.6 14 7.4 14 3.6 9.4Z" fill="ochre" stroke="outline" sw={1.3} />
      <P d="M6.4 9.6c.4-3 2-4.6 3.2-3.6.2 1.6 0 2.8-.8 3.8 1-2.6 2.6-3.8 3.8-3 .2 1.6-.2 3-1.2 4 1.2-2 3-2.8 4.2-2 .4 1.2-.2 2.4-1.2 3.2-1.8 1.2-4.2 1.6-8 1Z" fill="green" stroke="outline" sw={1.05} />
      <C cx={9} cy={11.6} r={1.2} fill="terracotta" stroke="outline" sw={0.7} />
      <C cx={12.2} cy={12.6} r={1.25} fill="cream" stroke="outline" sw={0.7} />
      <C cx={15.2} cy={11.4} r={1.15} fill="terracotta" stroke="outline" sw={0.7} />
    </>
  );
}

function cocktailBar() {
  return (
    <>
      <P d="M3.6 4.2h16.8L12 13.2Z" fill="blue" stroke="outline" sw={1.3} />
      <P d="M6.8 6.6h10.4L12 11.4Z" fill="ochre" />
      <P d="M12 13.2v5.2" stroke="outline" sw={1.7} />
      <P d="M7.4 19.2h9.2" stroke="terracotta" sw={1.9} />
      <P d="M14.2 4.6 17.6 8.2" stroke="outline" sw={1.15} />
      <C cx={17.8} cy={8.6} r={1.55} fill="green" stroke="outline" sw={0.9} />
      <C cx={17.8} cy={8.6} r={0.55} fill="terracotta" />
    </>
  );
}

function vegan() {
  return (
    <>
      <P d="M12 20.8V11.6" stroke="green" sw={2.15} />
      <P d="M12 15.8C6.8 15 4.2 10.6 5.6 6.6 9.4 7.8 11.2 11.6 12 15.8Z" fill="green" stroke="outline" sw={1.3} />
      <P d="M12 12.8C17.2 11.4 21.2 7.2 19.4 3.6 15.4 5 13 8.8 12 12.8Z" fill="green" stroke="outline" sw={1.3} />
      <P d="M8 12.2c1.8-1.4 3.2-1.2 4 .4M14.4 8.6c1.6-1.4 3-.9 3.6.6" stroke="cream" sw={1.2} />
    </>
  );
}

function coffee() {
  return (
    <>
      <P d="M3.8 8.2h12.6v6.6a5 5 0 0 1-5 5H8.8a5 5 0 0 1-5-5Z" fill="cream" stroke="outline" sw={1.45} />
      <P d="M5 11.4h10.2v2.6H5Z" fill="ochre" />
      <P d="M16.4 10h2a2.9 2.9 0 0 1 0 5.8h-2" stroke="outline" sw={1.65} />
      <P d="M7.6 3.6c-.1 1.6 0 2.6 1.1 3.6M12.2 3.6c-.1 1.6 0 2.6 1.1 3.6" stroke="blue" sw={1.7} />
    </>
  );
}

function seafood() {
  return (
    <>
      <P d="M13.2 8.2 10.4 3.2M15.6 7.6 19 3.6" stroke="outline" sw={1.2} />
      <P d="M1.8 6.4c3-3 7-.4 6.4 2.6-.6.6-1.6.8-2.4.4-1.8-.6-3.4-1.4-4-3Z" fill="terracotta" stroke="outline" sw={1.1} />
      <P d="M1.6 10.6c2.8 0 5.2 1.8 5.6 3.8.2.8-.8 1.4-1.6 1-2.2-.8-4-2.4-4-4.8Z" fill="terracotta" stroke="outline" sw={1.1} />
      <P d="M8.2 9.4 11 11.6" stroke="outline" sw={1.5} />
      <P d="M10.6 10.2c1.6-1.6 4.6-1.2 5.4 1 .6 1.6 0 3.4-1.2 4.4l-1.8 3.2c-.6 1.2-2.2 1.6-3.2.8-1.2-.8-1.4-2.4-.6-3.6Z" fill="terracotta" stroke="outline" sw={1.1} />
      <P d="M11.2 17.4 9 21.4h6.8l-1.8-3.6Z" fill="terracotta" stroke="outline" sw={1} />
    </>
  );
}

function beach() {
  return (
    <>
      <P d="M3.2 12.6Q12 2.2 20.8 12.6Z" fill="ochre" stroke="outline" sw={1.25} />
      <P d="M3.2 12.6Q8.2 6.4 12 4.4V12.6Z" fill="terracotta" />
      <P d="M20.8 12.6Q15.8 6.4 12 4.4V12.6Z" fill="blue" />
      <P d="M3.2 12.6Q12 2.2 20.8 12.6" stroke="outline" sw={1.3} />
      <P d="M12 12.6v7.2" stroke="outline" sw={1.7} />
      <P d="M3 21c2-.9 4-.9 6 0s4 .9 6 0 4-.9 6 0" stroke="blue" sw={1.45} />
    </>
  );
}

function restaurant() {
  return (
    <>
      <C cx={13.2} cy={13.4} r={6} fill="cream" stroke="outline" sw={1.35} />
      <C cx={13.2} cy={13.4} r={3.6} stroke="ochre" sw={1.15} />
      <P d="M4.2 3.6h2.2V7H5.6v9.2H4.6V7H3.8V3.6Z" fill="outline" />
      <P d="M3.4 3.6h3.2V6.2H3.4Z" fill="blue" stroke="outline" sw={0.8} />
      <P d="M19.2 3.6h1.5l.6 6.2h-2.6Z" fill="terracotta" stroke="outline" sw={0.9} />
      <P d="M19.6 9.8h1.1V16h-1.1Z" fill="outline" />
    </>
  );
}

function fineDining() {
  return sparkles(false);
}

function steak() {
  return (
    <>
      <C cx={5} cy={8.2} r={1.9} fill="cream" stroke="outline" sw={1} />
      <C cx={5} cy={15.4} r={1.9} fill="cream" stroke="outline" sw={1} />
      <P d="M4.1 9h2v5.6h-2Z" fill="cream" />
      <P d="M6.2 8c2.6-2.8 9-3.2 12.2.2 2.4 2.6 2.2 7.2-.6 9.6-3.6 3-9.4 2.4-12.2-.8-.8-2.4-.4-6.4.6-9Z" fill="terracotta" stroke="outline" sw={1.25} />
      <P d="M10.2 9.2c2.4-.6 5-.2 7 1.2" stroke="cream" sw={1.55} />
    </>
  );
}

function pizza() {
  return (
    <>
      <P d="M4.6 8.8Q12 2.4 19.4 8.8L12 20.4Z" fill="ochre" stroke="outline" sw={1.3} />
      <P d="M5.2 8.8Q12 3.4 18.8 8.8 12 6.6 5.2 8.8Z" fill="terracotta" />
      <C cx={10.4} cy={12} r={1.35} fill="terracotta" stroke="outline" sw={0.7} />
      <C cx={13.6} cy={14.2} r={1.2} fill="green" stroke="outline" sw={0.7} />
    </>
  );
}

function ramen() {
  return (
    <>
      <P d="M3.6 12.2h16.8l-1.8 6.2a7.4 2.4 0 0 1-13.2 0Z" fill="cream" stroke="outline" sw={1.3} />
      <P d="M5.2 12.4h13.6l-.8 2.6H6Z" fill="terracotta" />
      <P d="M7 15.2c1.2.8 2 .2 3.2 1s2 .2 3.2 1 2 .2 3.2 1" stroke="ochre" sw={1.25} />
      <P d="M6.2 6.4 15.6 9.2M8.4 4.6 17.8 7.6" stroke="outline" sw={1.35} />
      <P d="M16.4 3.2c.2 1.2-.6 1.8-1.4 2.4" stroke="blue" sw={1.2} />
    </>
  );
}

function brunch() {
  return (
    <>
      <P d="M4.2 18c0 1.6 3.5 2.8 7.8 2.8s7.8-1.2 7.8-2.8-3.5-2.6-7.8-2.6-7.8 1-7.8 2.6Z" fill="ochre" stroke="outline" sw={1.25} />
      <P d="M4.8 14.4c0 1.45 3.2 2.5 7.2 2.5s7.2-1.05 7.2-2.5-3.2-2.3-7.2-2.3-7.2.9-7.2 2.3Z" fill="ochre" stroke="outline" sw={1.25} />
      <P d="M5.4 11c0 1.3 2.9 2.25 6.6 2.25s6.6-1 6.6-2.25-2.9-2.05-6.6-2.05S5.4 9.7 5.4 11Z" fill="ochre" stroke="outline" sw={1.25} />
      <P d="M9.6 6.6h4.8v2.8H9.6Z" fill="cream" stroke="outline" sw={1.05} />
      <P d="M17.4 12.6c1 2 .4 3.8-.4 5.2" stroke="terracotta" sw={1.7} />
      <C cx={17.6} cy={12.2} r={1.15} fill="terracotta" stroke="outline" sw={0.7} />
    </>
  );
}

function bakery() {
  return (
    <>
      <P d="M10.3 22.6C7.7 22 4.6 19.4 3.5 17C5.2 17 7.4 18 9.1 19C9.7 20.1 10.1 21.4 10.3 22.6Z" fill="ochre" stroke="outline" sw={1.35} />
      <P d="M20.8 7C22.4 9.2 23 13.1 22.3 15.7C21.3 14.9 20.4 13.9 19.7 12.8C19.7 10.8 19.9 8.5 20.8 7Z" fill="ochre" stroke="outline" sw={1.35} />
      <P d="M2.3 14.8C1 12.5 1.5 9.8 3.6 8.4C5.5 10.7 8 13.6 9.5 16.4C9.4 16.5 9.2 16.7 9.1 16.8C7.4 15.8 4 14.8 2.3 14.8Z" fill="ochre" stroke="outline" sw={1.35} />
      <P d="M13.3 2.8C15.5 1.7 18.2 2.6 19.5 4.9C18.6 6.4 17.8 9.8 17.8 11.8C17.7 11.8 17.5 11.8 17.3 11.9C15.6 9.2 14.3 5.6 13.3 2.8Z" fill="ochre" stroke="outline" sw={1.35} />
      <P d="M4.6 6.5C4.7 3.6 8.6 1.4 11.1 2.7C12.1 5.5 13.2 9.8 14.9 12.4C13.7 12.9 12.2 13.8 11.1 14.6C9.7 11.8 6.6 8.8 4.6 6.5Z" fill="ochre" stroke="outline" sw={1.35} />
    </>
  );
}

function dessert() {
  return (
    <>
      <P d="M8.2 14.2h7.6L14.2 20.6H9.8Z" fill="cream" stroke="outline" sw={1.3} />
      <P d="M8.6 14.4h6.8l-.6 2.4H9.2Z" fill="ochre" />
      <C cx={12} cy={11} r={4.2} fill="ochre" stroke="outline" sw={1.25} />
      <C cx={12} cy={5.6} r={1.7} fill="terracotta" stroke="outline" sw={0.9} />
      <P d="M12 7.2v1.6" stroke="green" sw={1.35} />
    </>
  );
}

function streetFood() {
  return (
    <>
      <P d="M4.6 19.6 19.6 4.6" stroke="outline" sw={2.1} />
      <C cx={7.8} cy={16.4} r={2.55} fill="terracotta" stroke="outline" sw={1.15} />
      <C cx={12} cy={12} r={2.55} fill="ochre" stroke="outline" sw={1.15} />
      <C cx={16.2} cy={7.6} r={2.55} fill="green" stroke="outline" sw={1.15} />
    </>
  );
}

function wineBar() {
  return (
    <>
      <P d="M7 3.4h10L14.4 11.4a2.6 2.6 0 0 1-4.8 0Z" fill="cream" stroke="outline" sw={1.3} />
      <P d="M8.4 7.6h7.2L13.8 11.2a1.9 1.9 0 0 1-3.6 0Z" fill="terracotta" />
      <P d="M12 13.6v4.4" stroke="outline" sw={1.6} />
      <P d="M8 19.2h8" stroke="outline" sw={1.8} />
    </>
  );
}

function pub() {
  return (
    <>
      <P d="M4.8 10h10.8v6.2a4.6 4.6 0 0 1-4.6 4.6H9.4a4.6 4.6 0 0 1-4.6-4.6Z" fill="ochre" stroke="outline" sw={1.35} />
      <P d="M3.8 5.6h13c1 2 .2 3.6-.6 3.8H4.4C3.4 9.2 3 7.4 3.8 5.6Z" fill="cream" stroke="outline" sw={1.25} />
      <P d="M6.2 6.4c1.2-1.4 2.6-1.4 3.8 0 1.2-1.4 2.6-1.4 3.8 0" stroke="outline" sw={1.15} />
      <P d="M15.8 11.4h2.1a2.7 2.7 0 0 1 0 5.4h-2.1" stroke="outline" sw={1.6} />
    </>
  );
}

function mezcal() {
  return (
    <>
      <P d="M9.2 3.6h5.6v2.4H9.2Z" fill="cream" stroke="outline" sw={1.2} />
      <P d="M8.4 6h7.2l1.2 3.2H7.2Z" fill="cream" stroke="outline" sw={1.25} />
      <P d="M6.8 9.2h10.4l-1.2 10.4H8Z" fill="cream" stroke="outline" sw={1.4} />
      <P d="M7.6 12.4h8.8l-.8 6.4H8.4Z" fill="ochre" />
      <P d="M9.6 10.6h4.8" stroke="blue" sw={1.35} />
    </>
  );
}

function rooftop() {
  return (
    <>
      <C cx={15.2} cy={8.4} r={4.4} fill="ochre" stroke="outline" sw={1.1} />
      <P d="M2.4 20.4V12.2h4.2v8.2Z" fill="blue" stroke="outline" sw={1.1} />
      <P d="M6.6 20.4V10.2h4.6v10.2Z" fill="outline" />
      <P d="M13.2 20.4V13h6.2v7.4Z" fill="terracotta" stroke="outline" sw={1.1} />
      <P d="M8.4 11.2h1.2v1.6H8.4ZM10.4 11.2h1.2v1.6h-1.2ZM8.4 14.4h1.2v1.6H8.4ZM10.4 14.4h1.2v1.6h-1.2Z" fill="ochre" />
    </>
  );
}

function nightlife() {
  return (
    <>
      <C cx={12} cy={12} r={7.4} fill="blue" stroke="outline" sw={1.3} />
      <P d="M7.2 8.6h9.6M6 12h12M7.2 15.4h9.6" stroke="cream" sw={1.05} />
      <P d="M8.6 7v10M12 4.8v14.4M15.4 7v10" stroke="ochre" sw={1.05} />
    </>
  );
}

function park() {
  return (
    <>
      <P d="M12 21V13.2" stroke="outline" sw={2.2} />
      <P d="M7.2 14.6c0-4.2 2.2-7.4 4.8-8.6 2.6 1.2 4.8 4.4 4.8 8.6Z" fill="green" stroke="outline" sw={1.3} />
      <C cx={12} cy={9.2} r={5.4} fill="green" stroke="outline" sw={1.3} />
      <C cx={9.2} cy={10.6} r={3.2} fill="green" stroke="outline" sw={1.05} />
      <C cx={14.8} cy={10.6} r={3.2} fill="green" stroke="outline" sw={1.05} />
    </>
  );
}

function viewpoint() {
  return (
    <>
      <C cx={12} cy={13.2} r={5.4} fill="ochre" stroke="outline" sw={1.15} />
      <P d="M2 13.2h20V21H2Z" fill="blue" />
      <P d="M2 13.2h20" stroke="outline" sw={1.45} />
      <P d="M12 3.2v2.2M5.6 6.2l1.6 1.6M18.4 6.2l-1.6 1.6" stroke="terracotta" sw={1.45} />
    </>
  );
}

function museum() {
  return (
    <>
      <P d="M2.6 9.4 12 3.2l9.4 6.2Z" fill="ochre" stroke="outline" sw={1.25} />
      <P d="M4.4 9.6h2.3v7.2H4.4ZM9 9.6h2.2v7.2H9ZM12.8 9.6h2.2v7.2h-2.2ZM17.2 9.6h2.3v7.2h-2.3Z" fill="cream" stroke="outline" sw={1.05} />
      <P d="M3 17.2h18v2.2H3Z" fill="blue" stroke="outline" sw={1.1} />
    </>
  );
}

function shopping() {
  return (
    <>
      <P d="M8.4 9.2h11v10.6H8.4Z" fill="ochre" stroke="outline" sw={1.2} />
      <P d="M11.2 9.2c0-2.2 1.6-3.6 3.2-3.6s3.2 1.4 3.2 3.6" stroke="outline" sw={1.3} />
      <P d="M3.4 11.4h9.4v9.2H3.4Z" fill="terracotta" stroke="outline" sw={1.25} />
      <P d="M5.6 11.4c0-2 1.4-3.2 2.8-3.2" stroke="outline" sw={1.25} />
    </>
  );
}

function spa() {
  return (
    <>
      <C cx={12} cy={8} r={3.1} fill="ochre" stroke="outline" sw={1.15} />
      <P d="M8.8 6.8h6.4v1.8H8.8Z" fill="cream" stroke="outline" sw={0.8} />
      <P d="M6.6 14.2c.4-2.6 2.4-4 5.4-4s5 1.4 5.4 4V20H6.6Z" fill="cream" stroke="outline" sw={1.2} />
      <P d="M5.2 6.4C4 4.6 4.2 3.2 5.4 2.4M18.8 6.4C20 4.6 19.8 3.2 18.6 2.4" stroke="blue" sw={1.3} />
    </>
  );
}

function activity() {
  return (
    <>
      <C cx={12} cy={12} r={8.2} fill="terracotta" stroke="outline" sw={1.25} />
      <C cx={12} cy={12} r={5.3} fill="cream" stroke="outline" sw={1.05} />
      <C cx={12} cy={12} r={2.5} fill="blue" stroke="outline" sw={0.9} />
      <C cx={12} cy={12} r={0.9} fill="ochre" />
    </>
  );
}

function hiddenGem() {
  return (
    <>
      <P d="M12 2.8 20.2 9.6 12 21.2 3.8 9.6Z" fill="blue" stroke="outline" sw={1.3} />
      <P d="M3.8 9.6h16.4" stroke="cream" sw={1.15} />
      <P d="M12 2.8 8.2 9.6 12 21.2 15.8 9.6Z" stroke="cream" sw={1.05} />
    </>
  );
}

function book() {
  return (
    <>
      <P d="M3.6 15.2h15.2v3.2H3.6Z" fill="terracotta" stroke="outline" sw={1.1} />
      <P d="M4.6 11.2h15v3.2h-15Z" fill="ochre" stroke="outline" sw={1.1} />
      <P d="M3.2 7.2h15.4v3.2H3.2Z" fill="blue" stroke="outline" sw={1.1} />
      <P d="M16.6 7.6v2.4M17.4 11.6v2.4M16.8 15.6v2.2" stroke="cream" sw={1.15} />
    </>
  );
}

function boot() {
  return (
    <>
      <P d="M6.2 3.8h6.2v8.2h6.4v4.6H5.4V8.2h.8Z" fill="ochre" stroke="outline" sw={1.3} />
      <P d="M4.6 16.6h15.2v2.4H4.6Z" fill="terracotta" stroke="outline" sw={1.05} />
      <P d="M8.2 6.2h2.4M8.2 8.4h2.4" stroke="cream" sw={1.15} />
    </>
  );
}

function hotel() {
  return (
    <>
      <P d="M4.2 20.4V7.2h15.6v13.2Z" fill="cream" stroke="outline" sw={1.3} />
      <P d="M4.2 7.2h15.6v2.4H4.2Z" fill="blue" />
      <P d="M7 11.2h2.1v2.2H7ZM11 11.2h2.1v2.2H11ZM14.9 11.2h2.1v2.2h-2.1ZM7 14.6h2.1v2.2H7ZM14.9 14.6h2.1v2.2h-2.1Z" fill="ochre" />
      <P d="M10.6 16.2h2.8v4.2h-2.8Z" fill="terracotta" stroke="outline" sw={0.9} />
    </>
  );
}

function transit() {
  return (
    <>
      <P d="M3.2 12.4h12.2l5.2-2.4v5.6l-5.2-1.6H3.2Z" fill="blue" stroke="outline" sw={1.25} />
      <P d="M6 10.6h3.2v2.6H6ZM10.4 10.4h3.2v2.8h-3.2Z" fill="cream" />
      <C cx={7.2} cy={17.2} r={1.7} fill="outline" />
      <C cx={13.4} cy={17.2} r={1.7} fill="outline" />
      <C cx={7.2} cy={17.2} r={0.7} fill="ochre" />
      <C cx={13.4} cy={17.2} r={0.7} fill="ochre" />
    </>
  );
}

function mexican() {
  return (
    <Flag dir="v" stops={[{ paint: "green", share: 1 }, { paint: "cream", share: 1 }, { paint: "terracotta", share: 1 }]}>
      <C cx={12} cy={12} r={3.4} fill="ochre" stroke="outline" sw={0.9} />
      <P d="M12 9.2 13.1 11.6h2.5l-2 1.6.8 2.6L12 14.4l-2.4 1.4.8-2.6-2-1.6h2.5Z" fill="outline" />
    </Flag>
  );
}

function italian() {
  return <Flag dir="v" stops={[{ paint: "green", share: 1 }, { paint: "cream", share: 1 }, { paint: "terracotta", share: 1 }]} />;
}

function japanese() {
  return (
    <Flag dir="h" stops={[{ paint: "cream", share: 1 }]}>
      <C cx={12} cy={12} r={4.3} fill="terracotta" stroke="outline" sw={0.9} />
    </Flag>
  );
}

function indian() {
  return (
    <Flag dir="h" stops={[{ paint: "ochre", share: 1 }, { paint: "cream", share: 1 }, { paint: "green", share: 1 }]}>
      <C cx={12} cy={12} r={2.15} stroke="blue" sw={1.15} />
      <P d="M12 9.9v4.2M9.9 12h4.2M10.4 10.4l3.2 3.2M13.6 10.4l-3.2 3.2" stroke="blue" sw={0.7} />
    </Flag>
  );
}

function thai() {
  return (
    <Flag
      dir="h"
      stops={[
        { paint: "terracotta", share: 1 },
        { paint: "cream", share: 1 },
        { paint: "blue", share: 2 },
        { paint: "cream", share: 1 },
        { paint: "terracotta", share: 1 },
      ]}
    />
  );
}

function spanish() {
  return (
    <Flag dir="h" stops={[{ paint: "terracotta", share: 1 }, { paint: "ochre", share: 2 }, { paint: "terracotta", share: 1 }]} />
  );
}

function french() {
  return <Flag dir="v" stops={[{ paint: "blue", share: 1 }, { paint: "cream", share: 1 }, { paint: "terracotta", share: 1 }]} />;
}

function greek() {
  return (
    <Flag
      dir="h"
      stops={[
        { paint: "blue", share: 1 },
        { paint: "cream", share: 1 },
        { paint: "blue", share: 1 },
        { paint: "cream", share: 1 },
        { paint: "blue", share: 1 },
      ]}
    >
      <P d={box(FX, FY, 8.2, 9.2)} fill="blue" />
      <P d="M6.3 4.6v8.6M2.4 8.8h7.8" stroke="cream" sw={2.1} />
    </Flag>
  );
}

function korean() {
  return (
    <Flag dir="h" stops={[{ paint: "cream", share: 1 }]}>
      <C cx={12} cy={12} r={4.5} fill="terracotta" stroke="outline" sw={0.8} />
      <P d="M12 7.5a4.5 4.5 0 0 1 0 9 2.25 2.25 0 0 1 0-4.5 2.25 2.25 0 0 0 0-4.5Z" fill="blue" />
    </Flag>
  );
}

function chinese() {
  return (
    <Flag dir="h" stops={[{ paint: "terracotta", share: 1 }]}>
      <P d={starPath(8.2, 8.6, 2.7)} fill="ochre" />
      <P d={starPath(13.4, 6.6, 1.35)} fill="ochre" />
      <P d={starPath(15.2, 8.8, 1.35)} fill="ochre" />
      <P d={starPath(14.6, 11.4, 1.35)} fill="ochre" />
      <P d={starPath(12.4, 13.2, 1.35)} fill="ochre" />
    </Flag>
  );
}

function vietnamese() {
  return (
    <Flag dir="h" stops={[{ paint: "terracotta", share: 1 }]}>
      <P d={starPath(12, 12, 4.4)} fill="ochre" />
    </Flag>
  );
}

function middleEastern() {
  return (
    <Flag dir="h" stops={[{ paint: "terracotta", share: 1 }, { paint: "cream", share: 2 }, { paint: "terracotta", share: 1 }]}>
      <P d="M12 8.2 9.4 15.6h5.2Z" fill="green" stroke="outline" sw={0.8} />
      <P d="M12 10.2 10.4 14.6h3.2Z" fill="green" />
      <P d="M12 14.8v1.6" stroke="outline" sw={0.9} />
    </Flag>
  );
}

function turkish() {
  return (
    <Flag dir="h" stops={[{ paint: "terracotta", share: 1 }]}>
      <C cx={10} cy={12} r={4.8} fill="cream" />
      <C cx={11.5} cy={11.3} r={3.9} fill="terracotta" />
      <P d={starPath(16.2, 12, 2.15)} fill="cream" />
    </Flag>
  );
}

function scottish() {
  const x0 = FX + 1.7;
  const y0 = FY + 1.7;
  const x1 = FX + FW - 1.7;
  const y1 = FY + FH - 1.7;
  return (
    <Flag dir="h" stops={[{ paint: "blue", share: 1 }]}>
      <P d={`M${x0} ${y0}L${x1} ${y1}M${x1} ${y0}L${x0} ${y1}`} stroke="cream" sw={2.8} />
    </Flag>
  );
}

function british() {
  const x0 = FX + 1.5;
  const y0 = FY + 1.5;
  const x1 = FX + FW - 1.5;
  const y1 = FY + FH - 1.5;
  const cx = FX + FW / 2;
  const cy = FY + FH / 2;
  return (
    <Flag dir="h" stops={[{ paint: "blue", share: 1 }]}>
      <P d={`M${x0} ${y0}L${x1} ${y1}M${x1} ${y0}L${x0} ${y1}`} stroke="cream" sw={2.4} />
      <P d={box(cx - 1.85, y0, 3.7, y1 - y0)} fill="cream" />
      <P d={box(x0, cy - 1.85, x1 - x0, 3.7)} fill="cream" />
      <P d={box(cx - 0.9, y0, 1.8, y1 - y0)} fill="terracotta" />
      <P d={box(x0, cy - 0.9, x1 - x0, 1.8)} fill="terracotta" />
    </Flag>
  );
}

function american() {
  return (
    <Flag
      dir="h"
      stops={[
        { paint: "terracotta", share: 1 },
        { paint: "cream", share: 1 },
        { paint: "terracotta", share: 1 },
        { paint: "cream", share: 1 },
        { paint: "terracotta", share: 1 },
        { paint: "cream", share: 1 },
        { paint: "terracotta", share: 1 },
      ]}
    >
      <P d={box(FX, FY, 8.6, 8.4)} fill="blue" />
      <P d={starPath(6.5, 8.2, 1.7)} fill="cream" />
    </Flag>
  );
}

function peruvian() {
  return <Flag dir="v" stops={[{ paint: "terracotta", share: 1 }, { paint: "cream", share: 1 }, { paint: "terracotta", share: 1 }]} />;
}

function portuguese() {
  return (
    <Flag dir="v" stops={[{ paint: "green", share: 2 }, { paint: "terracotta", share: 3 }]}>
      <C cx={10} cy={12} r={3.1} fill="ochre" stroke="outline" sw={1} />
      <C cx={10} cy={12} r={1.5} fill="cream" />
    </Flag>
  );
}

function ai() {
  return sparkles(true);
}

function plane() {
  return (
    <>
      <P d="M2.6 13.2 20.8 6.2l-1.6 2.4 2.4.6-6.6 2.6 3.6 3.2-2.2 1.2-3.6-3.2-4.2 4.2-1.8-2.2 3.2-2.6Z" fill="blue" stroke="outline" sw={1.15} />
      <P d="M9.2 12.2 14.6 9.6" stroke="cream" sw={1.15} />
    </>
  );
}

function home() {
  return (
    <>
      <P d="M3.2 11.4 12 3.6 20.8 11.4V20.4H3.2Z" fill="cream" stroke="outline" sw={1.3} />
      <P d="M3.2 11.4 12 3.6 20.8 11.4Z" fill="terracotta" stroke="outline" sw={1.2} />
      <P d="M10 14.2h4v6.2h-4Z" fill="ochre" stroke="outline" sw={1} />
      <P d="M6.4 12.6h2.6v2.4H6.4Z" fill="blue" />
    </>
  );
}

function pin() {
  return (
    <>
      <P d="M12 2.4C7.6 2.4 4.4 5.8 4.4 10.2 4.4 15.4 12 21.6 12 21.6s7.6-6.2 7.6-11.4C19.6 5.8 16.4 2.4 12 2.4Z" fill="terracotta" stroke="outline" sw={1.25} />
      <C cx={12} cy={10} r={2.5} fill="cream" stroke="outline" sw={0.9} />
    </>
  );
}

function check() {
  return <P d="M4.6 12.4 9.6 17.4 19.6 6.4" stroke="green" sw={2.6} />;
}

function city() {
  return (
    <>
      <P d="M2.6 20.4V10.2h4.4v10.2Z" fill="blue" stroke="outline" sw={1.1} />
      <P d="M7.6 20.4V5.2h6.2v15.2Z" fill="ochre" stroke="outline" sw={1.15} />
      <P d="M14.4 20.4V12.2h6.8v8.2Z" fill="terracotta" stroke="outline" sw={1.1} />
      <P d="M9 8h1.4v1.8H9ZM11.6 8H13v1.8h-1.4ZM9 12h1.4v1.8H9ZM11.6 12H13v1.8h-1.4Z" fill="cream" />
    </>
  );
}

function foldedMap(withRoute: boolean) {
  return (
    <>
      <P d="M3.2 5.6h7.2l1.6 1.6 1.6-1.6h7.2V18l-1.6 1.4-1.6-1.2H10.4L8.8 19.6 7.2 18.2H3.2Z" fill="cream" stroke="outline" sw={1.25} />
      <P d="M3.4 5.8H10v12.2H3.4Z" fill="blue" />
      <P d="M14.2 5.8h6.4V18h-6.4Z" fill="ochre" />
      <P d="M12 7.2v11" stroke="outline" sw={1.15} />
      {withRoute ? <P d="M5.2 14.2c2.2-2.6 4.2.4 6.4-2.2 1.6-1.8 3.2-.6 5.2-2.4" stroke="terracotta" sw={1.45} /> : null}
    </>
  );
}

function route() {
  return foldedMap(true);
}

function luggage() {
  return (
    <>
      <P d="M6.2 8.2h11.6v11H6.2Z" fill="ochre" stroke="outline" sw={1.3} />
      <P d="M9.4 8.2V5.4h5.2v2.8" stroke="outline" sw={1.45} />
      <P d="M6.2 12.4h11.6" stroke="terracotta" sw={1.8} />
      <P d="M9.2 14.6h1.4v2H9.2ZM13.4 14.6h1.4v2h-1.4Z" fill="cream" />
    </>
  );
}

function family() {
  return (
    <>
      <C cx={7.4} cy={6.6} r={2.2} fill="ochre" stroke="outline" sw={1} />
      <C cx={16.6} cy={6.6} r={2.2} fill="ochre" stroke="outline" sw={1} />
      <C cx={12} cy={9.4} r={4.3} fill="ochre" stroke="outline" sw={1.2} />
      <C cx={12} cy={10.6} r={1.7} fill="cream" />
      <P d="M7.4 14.2h9.2v4.2a4.6 3.2 0 0 1-9.2 0Z" fill="ochre" stroke="outline" sw={1.15} />
      <C cx={10.6} cy={9} r={0.45} fill="outline" />
      <C cx={13.4} cy={9} r={0.45} fill="outline" />
    </>
  );
}

function mountain() {
  return (
    <>
      <P d="M1.8 19.6 9.2 6.2 13.2 12.4 16.6 7.4 22.2 19.6Z" fill="blue" stroke="outline" sw={1.25} />
      <P d="M7.2 9.6 9.2 6.2 11.2 9.8 9.4 9.2Z" fill="cream" />
      <P d="M15.2 10.2 16.6 7.4 18.4 11.2Z" fill="cream" />
    </>
  );
}

function weekend() {
  return (
    <>
      <C cx={12} cy={11.2} r={4.6} fill="ochre" stroke="outline" sw={1.3} />
      <P d="M12 3.2v2.2M12 17v2.2M3.2 11.2h2.2M18.6 11.2h2.2M5.6 5.6l1.6 1.6M16.8 15.2l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 15.2l-1.6 1.6" stroke="terracotta" sw={1.55} />
    </>
  );
}

function wave() {
  return (
    <>
      <P d="M1.6 16.2C4.2 11.6 7.2 11.6 9.8 15.4c2.6 3.8 5.6 3.8 8.2 0 2-2.8 3.6-3.2 4.6-2.2V21H1.6Z" fill="blue" stroke="outline" sw={1.15} />
      <P d="M1.6 11.4C4.2 7.6 7 7.6 9.6 11.2c2.6 3.6 5.4 3.6 8 0 1.8-2.4 3.2-2.8 4.4-2" stroke="ochre" sw={1.7} />
      <P d="M4 16.8c1.6-1.6 3.2-1.2 4.4.2" stroke="cream" sw={1.2} />
    </>
  );
}

function neighborhood() {
  return (
    <>
      <P d="M8.6 11.2 13.4 7.2 18.2 11.2V19.6H8.6Z" fill="cream" stroke="outline" sw={1.15} />
      <P d="M8.6 11.2 13.4 7.2 18.2 11.2Z" fill="blue" stroke="outline" sw={1} />
      <P d="M2.6 13.2 7.2 9.4 11.6 13V20.4H2.6Z" fill="ochre" stroke="outline" sw={1.2} />
      <P d="M2.6 13.2 7.2 9.4 11.6 13Z" fill="terracotta" stroke="outline" sw={1} />
      <P d="M5.6 16.2h2.2v4.2H5.6Z" fill="cream" stroke="outline" sw={0.8} />
    </>
  );
}

function map() {
  return foldedMap(false);
}

function calendar() {
  return (
    <>
      <P d="M4.2 6.4h15.6V20H4.2Z" fill="cream" stroke="outline" sw={1.3} />
      <P d="M4.2 6.4h15.6v3.6H4.2Z" fill="terracotta" />
      <P d="M8 3.6v4.2M16 3.6v4.2" stroke="outline" sw={1.6} />
      <P d="M7.2 13.2h2v2h-2ZM11 13.2h2v2h-2ZM14.8 13.2h2v2h-2Z" fill="blue" />
    </>
  );
}

function rain() {
  return (
    <>
      <P d="M6.4 14.2a4.2 4.2 0 0 1 .6-7.2 4.6 4.6 0 0 1 8.2-1.2 3.8 3.8 0 0 1 2.2 6.6Z" fill="blue" stroke="outline" sw={1.2} />
      <P d="M8 16.4v3.2M12 17.2v3.2M16 16.4v3.2" stroke="blue" sw={1.7} />
    </>
  );
}

function compass() {
  return (
    <>
      <C cx={12} cy={12} r={8.2} fill="cream" stroke="outline" sw={1.35} />
      <P d="M12 5.2 14.4 12 12 18.8 9.6 12Z" fill="blue" stroke="outline" sw={0.9} />
      <P d="M12 5.2 14.4 12 12 12Z" fill="terracotta" />
      <C cx={12} cy={12} r={1.1} fill="ochre" stroke="outline" sw={0.7} />
    </>
  );
}

function candle() {
  return (
    <>
      <P d="M10 10.2h4V18H10Z" fill="cream" stroke="outline" sw={1.25} />
      <P d="M12 3.4c1.8 1.8 1.2 3.6 0 4.8-1.2-1.2-1.8-3 0-4.8Z" fill="ochre" stroke="terracotta" sw={0.9} />
      <P d="M7.4 18h9.2v2H7.4Z" fill="blue" stroke="outline" sw={1} />
    </>
  );
}

function search() {
  return (
    <>
      <C cx={10.2} cy={10.2} r={5.6} fill="cream" stroke="outline" sw={1.8} />
      <P d="M14.4 14.4 20.2 20.2" stroke="terracotta" sw={2.4} />
    </>
  );
}

function walk() {
  return (
    <>
      <C cx={14.2} cy={4.4} r={2.05} fill="ochre" stroke="outline" sw={1.05} />
      <P d="M13.4 6.6 12.2 12.4" stroke="outline" sw={2.2} />
      <P d="M12.4 8.6 7.6 11.2" stroke="blue" sw={2} />
      <P d="M12.6 9.2 17.4 11.6" stroke="terracotta" sw={2} />
      <P d="M12.2 12.4 8.2 19.6" stroke="outline" sw={2.2} />
      <P d="M12.4 12.6 16.6 19.4" stroke="green" sw={2.15} />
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
