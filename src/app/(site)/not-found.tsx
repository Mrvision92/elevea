import { NotFoundContent } from "@/components/site/NotFoundContent";

/** notFound() appelé dans une page du site : l'en-tête et le pied viennent déjà de (site)/layout. */
export default function SiteNotFound() {
  return <NotFoundContent />;
}
