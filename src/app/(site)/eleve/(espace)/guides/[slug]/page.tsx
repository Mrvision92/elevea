import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getOwnedProduct, signedProductUrl } from "@/lib/shop";
import { GuideViewer } from "@/components/shop/GuideViewer";

export const metadata: Metadata = { title: "Guide" };

export default async function StudentGuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await requireUser(["student"], `/eleve/guides/${slug}`);
  const product = await getOwnedProduct(user, slug);
  if (!product) notFound();
  const videoUrl = product.kind === "video" ? await signedProductUrl(user, slug) : null;
  return <GuideViewer product={product} back="/eleve/guides" videoUrl={videoUrl} />;
}
