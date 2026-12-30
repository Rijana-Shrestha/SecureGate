import Link from "next/link";
import type { ReactNode } from "react";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { EVENTS, eventLabel } from "@/lib/security/events";
import { dateFormatter, describeDevice, location, maskIp, type EventDetails } from "@/lib/dashboard";

export function PageHeader({ title, subtitle, children }: { title: string; subtitle: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

export function Card({ title, note, children, className = "" }: { title?: string; note?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>
      {title && <h2 className="font-sans text-base font-semibold text-slate-900">{title}</h2>}
      {note && <p className="text-xs text-slate-500">{note}</p>}
      <div className={title ? "mt-4" : ""}>{children}</div>
    </section>
  );
}

const TONES = {
  success: "bg-green-50 text-green-700",
  failed: "bg-red-50 text-red-700",
  blocked: "bg-amber-50 text-amber-700",
};

export function Badge({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${TONES[tone]}`}>{children}</span>;
}

export function Rows({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-slate-100 text-sm">
      {items.map(([label, value]) => (
        <div key={label} className="flex flex-wrap justify-between gap-2 py-3">
          <dt className="text-slate-500">{label}</dt>
          <dd className="break-all font-medium text-slate-900">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const PAGE_SIZE = 10;

// Shared by Overview, Login History, Audit Logs and Notifications.
export async function EventTable({
  where, page, query = {}, emptyMessage = "No events to show.",
}: {
  where: Prisma.AuditLogWhereInput;
  /** Omit to show only the latest five, without pagination. */
  page?: number;
  query?: Record<string, string>;
  emptyMessage?: string;
}) {
  const [events, total, format] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: page ? PAGE_SIZE : 5,
      skip: page ? (page - 1) * PAGE_SIZE : 0,
      select: {
        id: true,
        eventType: true,
        details: true,
        ipAddress: true,
        createdAt: true,
      },
    }),
    page ? prisma.auditLog.count({ where }) : Promise.resolve(0),
    dateFormatter(),
  ]);

  if (!events.length) return <p className="py-6 text-center text-sm text-slate-500">{emptyMessage}</p>;

  const pages = Math.ceil(total / PAGE_SIZE);
  const href = (p: number) => `?${new URLSearchParams({ ...query, page: String(p) })}`;

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="text-xs uppercase text-slate-500">
            <tr>
              {["Event", "Device", "Location", "IP address", "Date and time", "Result"].map((h) => (
                <th key={h} className="py-2 pr-4 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {events.map((event) => {
              const details = event.details as EventDetails | null;
              const device = describeDevice(details?.userAgent);
              const [, category, outcome] = EVENTS[event.eventType] ?? ["", "Other", "success"];
              return (
                <tr key={event.id}>
                  <td className="py-3 pr-4">
                    <span className="font-medium text-slate-900">{eventLabel(event.eventType)}</span>
                    <span className="block text-xs text-slate-500">{details?.method ?? category}</span>
                  </td>
                  <td className="pr-4">{details?.userAgent ? `${device.browser} on ${device.os}` : "Unknown"}</td>
                  <td className="pr-4">{location(details)}</td>
                  <td className="pr-4 font-mono text-xs">{maskIp(event.ipAddress)}</td>
                  <td className="pr-4 whitespace-nowrap">{format(event.createdAt)}</td>
                  <td><Badge tone={outcome}>{outcome[0].toUpperCase() + outcome.slice(1)}</Badge></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {page && pages > 1 && (
        <nav className="mt-4 flex items-center justify-between text-sm">
          {page > 1 ? <Link className="font-semibold text-blue-700" href={href(page - 1)}>← Newer</Link> : <span />}
          <span className="text-slate-500">Page {page} of {pages}</span>
          {page < pages ? <Link className="font-semibold text-blue-700" href={href(page + 1)}>Older →</Link> : <span />}
        </nav>
      )}
    </>
  );
}

export const pageNumber = (value?: string) => Math.max(1, Number.parseInt(value ?? "1", 10) || 1);
