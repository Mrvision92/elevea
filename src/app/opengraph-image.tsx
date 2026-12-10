import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { brand } from "@/config/brand";

/** Image de partage par défaut (Open Graph et carte Twitter) : logo et promesse, sur fond blanc. */
export const alt = `${brand.name} : soutien scolaire en ligne, un professeur et quatre élèves`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Le logo ne dépend pas de la requête : lu une seule fois.
const logoData = await readFile(join(process.cwd(), "public", brand.logo.color), "base64");
const logoSrc = `data:image/png;base64,${logoData}`;
const logoWidth = 640;
const logoHeight = Math.round((logoWidth * brand.logo.height) / brand.logo.width);

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#ffffff",
          padding: "0 64px",
        }}
      >
        <img src={logoSrc} width={logoWidth} height={logoHeight} alt="" />
        <div style={{ display: "flex", marginTop: 56, fontSize: 40, color: "#424245", textAlign: "center", lineHeight: 1.3 }}>
          {brand.tagline}
        </div>
      </div>
    ),
    { ...size },
  );
}
