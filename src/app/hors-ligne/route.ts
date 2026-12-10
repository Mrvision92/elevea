/**
 * Page affichée par le service worker sans réseau. HTML autonome (styles intégrés,
 * aucun script) : elle doit s'afficher correctement même sans rien d'autre en cache.
 */
export const dynamic = "force-static";

const html = `<!doctype html>
<html lang="fr-BE">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#ffffff">
<title>Hors ligne · Elevea</title>
<style>
  *{box-sizing:border-box;margin:0}
  html,body{height:100%}
  body{display:grid;place-items:center;padding:max(24px,env(safe-area-inset-top)) 24px max(24px,env(safe-area-inset-bottom));
    font:17px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:#130f18;background:#fff;-webkit-font-smoothing:antialiased}
  main{max-width:340px;text-align:center}
  .logo{font-weight:800;font-size:28px;letter-spacing:-.04em;color:#6d2cdf}
  h1{margin-top:28px;font-size:28px;line-height:1.15;letter-spacing:-.03em}
  p{margin-top:10px;color:#424245}
  a{display:inline-block;margin-top:28px;padding:14px 28px;border-radius:999px;background:#6d2cdf;color:#fff;font-weight:600;text-decoration:none}
</style>
</head>
<body>
<main>
  <div class="logo">elevea</div>
  <h1>Pas de connexion</h1>
  <p>Vérifiez le Wi-Fi ou les données mobiles. Vos cours, crédits et guides vous attendent.</p>
  <a href="">Réessayer</a>
</main>
</body>
</html>`;

export function GET() {
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=0, must-revalidate" } });
}
