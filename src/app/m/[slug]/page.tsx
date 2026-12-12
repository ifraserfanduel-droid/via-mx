import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";

import { Opening } from "@/components/shell/opening";
import { PublicMapView } from "@/components/public/public-map-view";
import { googleMapId, mapsBrowserKey } from "@/lib/env";
import { loadPublicMap } from "@/lib/loaders/public-map";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  await connection();
  const { slug } = await params;
  const atlas = await loadPublicMap(slug);
  if (!atlas) return { title: "Map not found · Fieldnote" };
  return {
    title: `${atlas.map.title} · Fieldnote`,
    description: atlas.map.description ?? `A shared map on Fieldnote.`,
  };
}

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<Opening label="Opening shared map" />}>
      <PublicPage params={params} />
    </Suspense>
  );
}

async function PublicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const atlas = await loadPublicMap(slug);
  if (!atlas) notFound();
  return <PublicMapView atlas={atlas} mapsKey={mapsBrowserKey()} googleMapId={googleMapId()} />;
}
