import { ImageResponse } from "next/og";
import { formatUSD } from "@/lib/engine";
import { getReport } from "@/lib/store";

export const runtime = "nodejs";
export const alt = "TokenTrim LLM cost audit savings";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const stored = await getReport(id).catch(() => null);
  const annual = stored ? formatUSD(stored.report.annualSavings) : "$0";
  const current = stored ? formatUSD(stored.report.currentMonthly) : "$0";
  const optimized = stored ? formatUSD(stored.report.optimizedMonthly) : "$0";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "72px",
          background: "linear-gradient(135deg, #0b1020 0%, #1e2a5a 100%)",
          color: "#eef1ff",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 34, color: "#5eead4", fontWeight: 700 }}>
          TokenTrim by Meterline
        </div>
        <div style={{ fontSize: 92, fontWeight: 800, lineHeight: 1.05, marginTop: 24 }}>
          {`${annual}/year of LLM savings found`}
        </div>
        <div style={{ fontSize: 40, color: "#a7b0d6", marginTop: 28 }}>
          {`${current}/mo → ${optimized}/mo, from published list prices`}
        </div>
      </div>
    ),
    size,
  );
}
