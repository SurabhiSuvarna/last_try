// import { useEffect, useState } from 'react';
// import { AlertTriangle, CheckCircle2, Clock, ChevronDown, ChevronUp, Inbox } from 'lucide-react';
// import { Card, CardContent } from '@/components/ui/card';
// import { Button } from '@/components/ui/button';
// import { API_BASE_URL } from '@/lib/apiConfig';
// import { getAuthTokenFromStorage } from '@/services/sessionStorage';

// // ─── Types ────────────────────────────────────────────────────────────────────

// interface RequirementResult {
//   requirement: string;
//   status: 'FULFILLED' | 'NEEDS_REVIEW' | 'NO_PROOF';
//   reasoning: string;
//   evidence?: string;
// }

// interface EscalationReport {
//   requirements: RequirementResult[];
//   documents_analyzed: number;
// }

// interface Escalation {
//   id: string;
//   candidate_email: string;
//   requirements: string;
//   escalation_reason: string;
//   report: EscalationReport;
//   status: 'PENDING' | 'RESOLVED';
//   created_at: string;
// }

// // ─── Auth ─────────────────────────────────────────────────────────────────────

// function authHeaders(): HeadersInit {
//   const token = getAuthTokenFromStorage() ?? '';
//   return {
//     'Content-Type': 'application/json',
//     ...(token ? { Authorization: `Bearer ${token}` } : {}),
//   };
// }

// // ─── Single review card ───────────────────────────────────────────────────────

// function ReviewCard({
//   item,
//   onResolved,
// }: {
//   item: Escalation;
//   onResolved: (id: string) => void;
// }) {
//   const [expanded, setExpanded] = useState(false);
//   const [note, setNote] = useState('');
//   const [resolving, setResolving] = useState(false);

//   const unmet = item.report?.requirements?.filter(
//     (r) => r.status !== 'FULFILLED',
//   ) ?? [];

//   async function resolve() {
//     setResolving(true);
//     try {
//       await fetch(
//         `${API_BASE_URL}/verification-agent/escalations/${item.id}/resolve`,
//         {
//           method: 'POST',
//           headers: authHeaders(),
//           body: JSON.stringify({ note }),
//         },
//       );
//       onResolved(item.id);
//     } catch {
//       setResolving(false);
//     }
//   }

//   return (
//     <Card className="border border-border">
//       <CardContent className="p-4 space-y-3">

//         {/* Top row */}
//         <div className="flex items-center justify-between">
//           <div className="space-y-0.5">
//             <p className="font-mono text-sm font-semibold">{item.candidate_email}</p>
//             <p className="text-xs text-muted-foreground flex items-center gap-1">
//               <Clock className="h-3 w-3" />
//               {new Date(item.created_at).toLocaleString()}
//             </p>
//           </div>
//           <span className="text-xs rounded-full px-2.5 py-1 bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
//             Pending review
//           </span>
//         </div>

//         {/* Requirement that was checked */}
//         <div className="text-xs text-muted-foreground">
//           Checked: <span className="text-foreground font-medium">"{item.requirements}"</span>
//         </div>

//         {/* Expandable unmet requirements */}
//         {unmet.length > 0 && (
//           <div>
//             <button
//               onClick={() => setExpanded(!expanded)}
//               className="flex items-center gap-1 text-xs text-primary hover:underline"
//             >
//               {expanded
//                 ? <ChevronUp className="h-3 w-3" />
//                 : <ChevronDown className="h-3 w-3" />}
//               {expanded ? 'Hide' : 'Show'} details
//             </button>

//             {expanded && (
//               <div className="mt-2 space-y-1.5">
//                 {unmet.map((r, i) => (
//                   <div
//                     key={i}
//                     className={`rounded-lg px-3 py-2 text-xs border ${
//                       r.status === 'NO_PROOF'
//                         ? 'border-red-500/20 bg-red-500/10'
//                         : 'border-amber-500/20 bg-amber-500/10'
//                     }`}
//                   >
//                     <p className={`font-medium ${
//                       r.status === 'NO_PROOF'
//                         ? 'text-red-700 dark:text-red-400'
//                         : 'text-amber-700 dark:text-amber-400'
//                     }`}>
//                       {r.requirement}
//                     </p>
//                     {r.reasoning && (
//                       <p className="text-muted-foreground mt-0.5">{r.reasoning}</p>
//                     )}
//                   </div>
//                 ))}
//               </div>
//             )}
//           </div>
//         )}

//         {/* Docs analyzed */}
//         {item.report?.documents_analyzed !== undefined && (
//           <p className="text-xs text-muted-foreground">
//             {item.report.documents_analyzed} doc{item.report.documents_analyzed !== 1 ? 's' : ''} analyzed
//           </p>
//         )}

//         {/* Resolution note + button */}
//         <div className="flex gap-2 pt-1">
//           <input
//             type="text"
//             className="flex-1 rounded-lg border border-input bg-background px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
//             placeholder="Optional note — e.g. verified via LinkedIn…"
//             value={note}
//             onChange={(e) => setNote(e.target.value)}
//           />
//           <Button
//             size="sm"
//             className="h-8 gap-1.5 shrink-0"
//             onClick={resolve}
//             disabled={resolving}
//           >
//             <CheckCircle2 className="h-3.5 w-3.5" />
//             {resolving ? 'Saving…' : 'Resolve'}
//           </Button>
//         </div>

//       </CardContent>
//     </Card>
//   );
// }

// // ─── Main page ────────────────────────────────────────────────────────────────

// export default function EscalationQueuePage() {
//   const [items, setItems] = useState<Escalation[]>([]);
//   const [loading, setLoading] = useState(true);

//   useEffect(() => {
//     fetch(`${API_BASE_URL}/verification-agent/escalations`, {
//       headers: authHeaders(),
//     })
//       .then((r) => r.json())
//       .then(setItems)
//       .catch(() => {})
//       .finally(() => setLoading(false));
//   }, []);

//   function handleResolved(id: string) {
//     setItems((prev) => prev.filter((i) => i.id !== id));
//   }

//   return (
//     <div className="mx-auto max-w-2xl space-y-4 py-4">

//       {/* Header */}
//       <div className="flex items-center justify-between">
//         <div>
//           <h1 className="text-2xl font-semibold">Review Requests</h1>
//           <p className="text-sm text-muted-foreground">
//             Requirements the agent couldn't verify — needs a human decision.
//           </p>
//         </div>
//         {items.length > 0 && (
//           <span className="rounded-full bg-amber-500/15 border border-amber-500/20 px-3 py-1 text-sm font-semibold text-amber-700 dark:text-amber-400">
//             {items.length}
//           </span>
//         )}
//       </div>

//       {/* Loading */}
//       {loading && (
//         <p className="text-sm text-muted-foreground text-center py-12">Loading…</p>
//       )}

//       {/* Empty */}
//       {!loading && items.length === 0 && (
//         <div className="text-center py-16 space-y-3">
//           <Inbox className="h-10 w-10 text-muted-foreground mx-auto" />
//           <p className="text-sm font-medium">No pending reviews</p>
//           <p className="text-xs text-muted-foreground">
//             All requirements have been verified or resolved.
//           </p>
//         </div>
//       )}

//       {/* Cards */}
//       {items.map((item) => (
//         <ReviewCard key={item.id} item={item} onResolved={handleResolved} />
//       ))}

//     </div>
//   );
// }








import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Clock, ChevronDown, ChevronUp, Inbox, Search } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { API_BASE_URL } from '@/lib/apiConfig';
import { getAuthTokenFromStorage } from '@/services/sessionStorage';

// ─── Types ────────────────────────────────────────────────────────────────────

interface RequirementResult {
  requirement: string;
  status: 'FULFILLED' | 'NEEDS_REVIEW' | 'NO_PROOF';
  reasoning: string;
  evidence?: string;
}

interface EscalationReport {
  requirements: RequirementResult[];
  documents_analyzed: number;
}

interface Escalation {
  id: string;
  candidate_email: string;
  requirements: string;
  escalation_reason: string;
  report: EscalationReport;
  status: 'PENDING' | 'RESOLVED';
  created_at: string;
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

function authHeaders(): HeadersInit {
  const token = getAuthTokenFromStorage() ?? '';
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

// ─── Single review card ───────────────────────────────────────────────────────

function ReviewCard({
  item,
  onResolved,
}: {
  item: Escalation;
  onResolved: (id: string) => void;
}) {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);
  const [note, setNote] = useState('');
  const [resolving, setResolving] = useState(false);

  const unmet = item.report?.requirements?.filter(
    (r) => r.status !== 'FULFILLED',
  ) ?? [];

  async function resolve() {
    setResolving(true);
    try {
      await fetch(
        `${API_BASE_URL}/verification-agent/escalations/${item.id}/resolve`,
        {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ note }),
        },
      );
      onResolved(item.id);
    } catch {
      setResolving(false);
    }
  }

  function handleBackgroundCheck() {
    // Navigate to background check page, passing candidate info via state
    navigate('/background-check', {
      state: {
        candidateEmail: item.candidate_email,
        escalationId: item.id,
        requirements: item.requirements,
      },
    });
  }

  return (
    <Card className="border border-border">
      <CardContent className="p-4 space-y-3">

        {/* Top row */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <p className="font-mono text-sm font-semibold">{item.candidate_email}</p>
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {new Date(item.created_at).toLocaleString()}
            </p>
          </div>
          <span className="text-xs rounded-full px-2.5 py-1 bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
            Pending review
          </span>
        </div>

        {/* Requirement that was checked */}
        <div className="text-xs text-muted-foreground">
          Checked: <span className="text-foreground font-medium">"{item.requirements}"</span>
        </div>

        {/* Expandable unmet requirements */}
        {unmet.length > 0 && (
          <div>
            <button
              onClick={() => setExpanded(!expanded)}
              className="flex items-center gap-1 text-xs text-primary hover:underline"
            >
              {expanded
                ? <ChevronUp className="h-3 w-3" />
                : <ChevronDown className="h-3 w-3" />}
              {expanded ? 'Hide' : 'Show'} details
            </button>

            {expanded && (
              <div className="mt-2 space-y-1.5">
                {unmet.map((r, i) => (
                  <div
                    key={i}
                    className={`rounded-lg px-3 py-2 text-xs border ${
                      r.status === 'NO_PROOF'
                        ? 'border-red-500/20 bg-red-500/10'
                        : 'border-amber-500/20 bg-amber-500/10'
                    }`}
                  >
                    <p className={`font-medium ${
                      r.status === 'NO_PROOF'
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}>
                      {r.requirement}
                    </p>
                    {r.reasoning && (
                      <p className="text-muted-foreground mt-0.5">{r.reasoning}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Docs analyzed */}
        {item.report?.documents_analyzed !== undefined && (
          <p className="text-xs text-muted-foreground">
            {item.report.documents_analyzed} doc{item.report.documents_analyzed !== 1 ? 's' : ''} analyzed
          </p>
        )}

        {/* Resolution note + buttons */}
        <div className="flex gap-2 pt-1">
          <input
            type="text"
            className="flex-1 rounded-lg border border-input bg-background px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
            placeholder="Optional note — e.g. verified via LinkedIn…"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button
            size="sm"
            variant="outline"
            className="h-8 gap-1.5 shrink-0"
            onClick={handleBackgroundCheck}
          >
            <Search className="h-3.5 w-3.5" />
            Background Check
          </Button>
          <Button
            size="sm"
            className="h-8 gap-1.5 shrink-0"
            onClick={resolve}
            disabled={resolving}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {resolving ? 'Saving…' : 'Resolve'}
          </Button>
        </div>

      </CardContent>
    </Card>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function EscalationQueuePage() {
  const [items, setItems] = useState<Escalation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_BASE_URL}/verification-agent/escalations`, {
      headers: authHeaders(),
    })
      .then((r) => r.json())
      .then(setItems)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  function handleResolved(id: string) {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 py-4">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Review Requests</h1>
          <p className="text-sm text-muted-foreground">
            Requirements the agent couldn't verify — needs a human decision.
          </p>
        </div>
        {items.length > 0 && (
          <span className="rounded-full bg-amber-500/15 border border-amber-500/20 px-3 py-1 text-sm font-semibold text-amber-700 dark:text-amber-400">
            {items.length}
          </span>
        )}
      </div>

      {/* Loading */}
      {loading && (
        <p className="text-sm text-muted-foreground text-center py-12">Loading…</p>
      )}

      {/* Empty */}
      {!loading && items.length === 0 && (
        <div className="text-center py-16 space-y-3">
          <Inbox className="h-10 w-10 text-muted-foreground mx-auto" />
          <p className="text-sm font-medium">No pending reviews</p>
          <p className="text-xs text-muted-foreground">
            All requirements have been verified or resolved.
          </p>
        </div>
      )}

      {/* Cards */}
      {items.map((item) => (
        <ReviewCard key={item.id} item={item} onResolved={handleResolved} />
      ))}

    </div>
  );
}