"use client";
import { useMemo } from "react";
import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { PageHead } from "@/components/shell";
import { Busy, Empty, ErrorBox, Notice, useAsync, useNow } from "@/components/ui";
import { EvidenceProvider } from "@/components/evidence";
import { DeadlineView } from "@/components/deadline-view";
import { loadWorkspace } from "@/lib/client/workspace";
import { collectDeadlines } from "@/lib/core/deadlines";

export default function DeadlinesPage() {
  const { data, error, loading, reload } = useAsync(loadWorkspace, []);
  const now = useNow();
  const items = useMemo(() => (data ? collectDeadlines(data.docs.map((d) => ({ id: d.id, title: d.title || d.name, analysis: d.analysis })), now) : []), [data, now]);
  return (
    <EvidenceProvider>
      <div className="page">
        <PageHead title="Deadlines" sub="Dates exactly as your tenders state them, with live countdowns. TenderLens never estimates or fills in a date." />
        {loading ? <Busy /> : error ? <ErrorBox message={error} onRetry={reload} /> : !data?.docs.length ? (
          <div className="card"><Empty icon={<CalendarClock size={40} />} title="No analysed tenders" action={<Link className="btn btn-primary" href="/app/analyse/">Analyse a tender</Link>}>Deadlines appear here once a tender has been analysed.</Empty></div>
        ) : (<div className="grid gap-4"><Notice>Times are Indian Standard Time as written in the tender. A date with no time is counted to the end of that day. Check the official portal for corrigenda and extensions.</Notice><DeadlineView items={items} linkDocs /></div>)}
      </div>
    </EvidenceProvider>
  );
}
