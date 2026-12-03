"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";

const US = "#c8941f";
const THEM = "#6f8fd8";
const AXIS = { stroke: "#7486a6", fontSize: 11 };
const GRID = "rgba(255,255,255,0.06)";

export interface GoalsPoint {
  label: string;
  rival: string;
  gf: number;
  ga: number;
}

function Box({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-white/10 bg-navy-900/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      {children}
    </div>
  );
}

function Swatch({ color }: { color: string }) {
  return <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: color }} />;
}

function GoalsTooltip({ active, payload }: TooltipContentProps<ValueType, NameType>) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as GoalsPoint;
  return (
    <Box>
      <p className="mb-1 font-semibold text-ink">
        {p.label} · vs {p.rival}
      </p>
      <p className="flex items-center gap-2 text-ink-2">
        <Swatch color={US} /> A favor <b className="ml-auto pl-3 text-ink">{p.gf}</b>
      </p>
      <p className="flex items-center gap-2 text-ink-2">
        <Swatch color={THEM} /> En contra <b className="ml-auto pl-3 text-ink">{p.ga}</b>
      </p>
    </Box>
  );
}

export function GoalsChart({ data }: { data: GoalsPoint[] }) {
  return (
    <div>
      <div className="mb-3 flex gap-4 text-xs text-ink-2" aria-hidden>
        <span className="flex items-center gap-1.5">
          <Swatch color={US} /> Goles a favor
        </span>
        <span className="flex items-center gap-1.5">
          <Swatch color={THEM} /> Goles en contra
        </span>
      </div>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={2} barCategoryGap="28%" margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} />
            <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} />
            <Tooltip content={GoalsTooltip} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
            <Bar dataKey="gf" name="A favor" fill={US} radius={[4, 4, 0, 0]} maxBarSize={18} />
            <Bar dataKey="ga" name="En contra" fill={THEM} radius={[4, 4, 0, 0]} maxBarSize={18} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export interface TrendPoint {
  label: string;
  rival?: string;
  value: number | null;
}

export function TrendChart({
  data,
  unit = "",
  digits = 1,
  domain,
}: {
  data: TrendPoint[];
  unit?: string;
  digits?: number;
  domain?: [number | "auto", number | "auto"];
}) {
  const TrendTooltip = ({ active, payload }: TooltipContentProps<ValueType, NameType>) => {
    if (!active || !payload?.length) return null;
    const p = payload[0].payload as TrendPoint;
    return (
      <Box>
        <p className="font-semibold text-ink">
          {p.label}
          {p.rival ? ` · vs ${p.rival}` : ""}
        </p>
        <p className="text-ink-2">
          <b className="text-ink">{p.value === null ? "–" : p.value.toFixed(digits) + unit}</b>
        </p>
      </Box>
    );
  };
  return (
    <div className="h-60">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} domain={domain ?? ["auto", "auto"]} />
          <Tooltip content={TrendTooltip} cursor={{ stroke: "rgba(255,255,255,0.25)", strokeDasharray: "3 3" }} />
          <Line
            type="monotone"
            dataKey="value"
            stroke={US}
            strokeWidth={2}
            dot={{ r: 4, fill: US, stroke: "#0f1d33", strokeWidth: 2 }}
            activeDot={{ r: 6, stroke: "#0f1d33", strokeWidth: 2 }}
            connectNulls
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
