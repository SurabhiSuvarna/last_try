import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, FileText, RefreshCw } from 'lucide-react';

// ─── Constants ────────────────────────────────────────────────────────────────

const TEMPORAL_BASES = [
  import.meta.env.VITE_TEMPORAL_API_URL ?? 'http://localhost:3001',
  'http://127.0.0.1:3001',
];

// ─── Types ────────────────────────────────────────────────────────────────────

type GraphMode = 'evolution' | 'current' | 'persona';

interface GraphNode {
  id: string;
  label: string;
  labels?: string[];
}

interface GraphEdge {
  from: string;
  to: string;
  type?: string;
}

interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

interface PersonaData {
  summary: string;
  orgs?: string[];
  total_people?: number;
}

// ─── Colors ───────────────────────────────────────────────────────────────────

const NODE_COLORS: Record<string, string> = {
  Person: '#5b9bd5',
  Organization: '#70ad47',
  Skill: '#ed7d31',
  Alias: '#a349a4',
  Location: '#ffc000',
  Default: '#bbbbbb',
};

const BADGE_CLASSES: Record<string, string> = {
  Person: 'bg-blue-100 text-blue-800',
  Organization: 'bg-green-100 text-green-800',
  Skill: 'bg-orange-100 text-orange-800',
  Alias: 'bg-purple-100 text-purple-800',
  Location: 'bg-yellow-100 text-yellow-800',
};

function nodeColor(labels?: string[]) {
  if (!labels) return NODE_COLORS.Default;
  for (const k of Object.keys(NODE_COLORS)) {
    if (labels.includes(k)) return NODE_COLORS[k];
  }
  return NODE_COLORS.Default;
}

function nodeBadgeClass(labels?: string[]) {
  if (!labels) return BADGE_CLASSES.Person;
  for (const k of Object.keys(BADGE_CLASSES)) {
    if (labels.includes(k)) return BADGE_CLASSES[k];
  }
  return BADGE_CLASSES.Person;
}

const EDGE_BADGE: Record<string, string> = {
  WORKED_AT: 'bg-green-100 text-green-800',
  HAS_SKILL: 'bg-orange-100 text-orange-800',
  HAS_ALIAS: 'bg-purple-100 text-purple-800',
  LOCATED_IN: 'bg-yellow-100 text-yellow-800',
};

// ─── API helper ───────────────────────────────────────────────────────────────

async function callTemporal(path: string): Promise<any> {
  let lastErr: Error | null = null;
  for (const base of TEMPORAL_BASES) {
    try {
      const res = await fetch(`${base}${path}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e: any) {
      lastErr = e instanceof Error ? e : new Error(String(e));
    }
  }
  throw lastErr || new Error('Unable to reach Temporal server');
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function EvoKGPage() {
  const navigate = useNavigate();
  const graphRef = useRef<HTMLDivElement>(null);
  const networkRef = useRef<any>(null);

  const [mode, setMode] = useState<GraphMode | null>(null);
  const [status, setStatus] = useState('Click a button to load the graph.');
  const [loading, setLoading] = useState(false);

  const [graphData, setGraphData] = useState<GraphData | null>(null);
  const [personaData, setPersonaData] = useState<PersonaData | null>(null);
  const [showTable, setShowTable] = useState(false);

  // ── Load vis-network dynamically ────────────────────────────────────────────

  const loadVisNetwork = useCallback((): Promise<any> => {
    return new Promise((resolve, reject) => {
      if ((window as any).vis) { resolve((window as any).vis); return; }
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/vis-network/standalone/umd/vis-network.min.js';
      script.onload = () => resolve((window as any).vis);
      script.onerror = () => reject(new Error('Failed to load vis-network'));
      document.head.appendChild(script);
    });
  }, []);

  // ── Render graph using vis-network ──────────────────────────────────────────

  const renderGraph = useCallback(async (nodes: GraphNode[], edges: GraphEdge[]) => {
    if (!graphRef.current) return;
    try {
      const vis = await loadVisNetwork();

      const visNodes = new vis.DataSet(
        nodes.map((n: GraphNode) => ({
          id: n.id,
          label: n.label,
          color: {
            background: nodeColor(n.labels),
            border: 'rgba(0,0,0,0.15)',
            highlight: { background: nodeColor(n.labels), border: '#333' },
          },
          font: { color: '#fff', size: 14, face: 'Arial' },
          shape: 'box',
          margin: { top: 8, bottom: 8, left: 12, right: 12 },
          widthConstraint: { minimum: 100, maximum: 180 },
        }))
      );

      const visEdges = new vis.DataSet(
        edges.map((e: GraphEdge) => ({
          from: e.from,
          to: e.to,
          label: e.type || '',
          arrows: { to: { enabled: true, scaleFactor: 0.7 } },
          font: { size: 11, color: '#555', align: 'middle', background: 'white' },
          color: { color: '#999', highlight: '#4a90d9' },
          smooth: { type: 'curvedCW', roundness: 0.1 },
        }))
      );

      if (networkRef.current) networkRef.current.destroy();

      networkRef.current = new vis.Network(
        graphRef.current,
        { nodes: visNodes, edges: visEdges },
        {
          physics: {
            enabled: true,
            solver: 'forceAtlas2Based',
            forceAtlas2Based: {
              gravitationalConstant: -80,
              centralGravity: 0.01,
              springLength: 160,
              springConstant: 0.08,
              damping: 0.9,
            },
            stabilization: { enabled: true, iterations: 300, fit: true },
          },
          interaction: { hover: true, zoomView: true, dragNodes: true, tooltipDelay: 200 },
          layout: { improvedLayout: true },
        }
      );

      networkRef.current.on('stabilizationIterationsDone', () => {
        networkRef.current.setOptions({ physics: { enabled: false } });
        networkRef.current.fit({ animation: { duration: 500, easingFunction: 'easeInOutQuad' } });
        setStatus(`✅ Graph ready — ${nodes.length} nodes, ${edges.length} relationships. Drag to explore.`);
      });
    } catch (err: any) {
      setStatus(`❌ Failed to render graph: ${err.message}`);
    }
  }, [loadVisNetwork]);

  // ── Load graph (evolution / current) ────────────────────────────────────────

  const loadGraph = useCallback(async (m: 'evolution' | 'current') => {
    setMode(m);
    setLoading(true);
    setStatus('Loading…');
    setPersonaData(null);
    setShowTable(false);
    try {
      const data: GraphData = await callTemporal(`/graph?mode=${m}`);
      if (!data.nodes || data.nodes.length === 0) {
        setStatus('⚠️ No data found. Run the oSHInT pipeline first — bridge-transformer will populate the graph automatically.');
        setGraphData(null);
        return;
      }
      setStatus(`Showing ${data.nodes.length} nodes, ${data.edges.length} relationships.`);
      setGraphData(data);
      setShowTable(true);
      await renderGraph(data.nodes, data.edges);
    } catch (err: any) {
      setStatus(`❌ ${err.message} — is the Temporal server running? (docker compose up -d)`);
    } finally {
      setLoading(false);
    }
  }, [renderGraph]);

  // ── Load persona ─────────────────────────────────────────────────────────────

  const loadPersona = useCallback(async () => {
    setMode('persona');
    setLoading(true);
    setStatus('Loading persona…');
    setGraphData(null);
    setShowTable(false);
    try {
      const data: PersonaData = await callTemporal('/persona');
      setPersonaData(data);
      setShowTable(true);
      setStatus('Persona loaded.');
    } catch (err: any) {
      setStatus(`❌ ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => { if (networkRef.current) networkRef.current.destroy(); };
  }, []);

  // ── Table: graph nodes & connections ─────────────────────────────────────────

  function renderTableRows() {
    if (!graphData) return null;
    const { nodes, edges } = graphData;
    const nodeMap: Record<string, GraphNode> = {};
    nodes.forEach(n => { nodeMap[n.id] = n; });

    const edgeMap: Record<string, Map<string, { toLabel: string; type: string }>> = {};
    edges.forEach(e => {
      if (!edgeMap[e.from]) edgeMap[e.from] = new Map();
      const toLabel = (nodeMap[e.to]?.label || e.to).replace('Person\n', '');
      const key = `${toLabel}__${e.type}`;
      if (!edgeMap[e.from].has(key)) edgeMap[e.from].set(key, { toLabel, type: e.type || '' });
    });

    const personNodes = nodes.filter(n => n.labels?.includes('Person'));

    return personNodes.map((n, i) => {
      const connections = edgeMap[n.id] ? Array.from(edgeMap[n.id].values()) : [];
      const grouped: Record<string, string[]> = {};
      connections.forEach(e => { if (!grouped[e.type]) grouped[e.type] = []; grouped[e.type].push(e.toLabel); });

      const personName = n.label.replace('Person\n', '');

      return (
        <tr key={n.id} className="border-b border-border/50 last:border-0 hover:bg-muted/20 transition-colors">
          <td className="px-3 py-2 text-xs text-muted-foreground">{i + 1}</td>
          <td className="px-3 py-2 text-sm font-semibold">{personName}</td>
          <td className="px-3 py-2">
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${nodeBadgeClass(n.labels)}`}>
              {n.labels?.[0] || 'Node'}
            </span>
          </td>
          <td className="px-3 py-2">
            {Object.keys(grouped).length > 0
              ? Object.entries(grouped).map(([type, labels]) =>
                  labels.map(label => (
                    <span
                      key={`${type}-${label}`}
                      className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold mr-1 mb-1 ${EDGE_BADGE[type] || 'bg-muted text-foreground'}`}
                    >
                      {label}
                    </span>
                  ))
                )
              : <span className="text-muted-foreground text-xs">—</span>
            }
          </td>
          <td className="px-3 py-2 text-xs text-muted-foreground">
            {Object.keys(grouped).join(', ') || '—'}
          </td>
        </tr>
      );
    });
  }

  // ─── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="mx-auto max-w-7xl space-y-4 py-4 px-4">

      {/* Back + nav */}
      <div className="flex items-center gap-3 flex-wrap p-3 rounded-xl border border-border bg-card">
        <button
          onClick={() => navigate('/background-check')}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Background Intelligence
        </button>
        <span className="text-border">|</span>
        <button
          onClick={() => navigate('/background-check/reports')}
          className="flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors"
        >
          <FileText className="h-4 w-4" /> Persona Reports
        </button>
        <span className="text-border">|</span>
        <span className="text-xs text-muted-foreground">Identity graph — powered by real oSHInT data via bridge-transformer</span>
      </div>

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">EvoKG Visualization</h1>
      </div>

      {/* Mode buttons */}
      <div className="flex gap-2 flex-wrap">
        {(['evolution', 'current'] as const).map(m => (
          <button
            key={m}
            onClick={() => loadGraph(m)}
            disabled={loading}
            className={`px-4 py-2 rounded-lg text-sm font-semibold border transition-colors disabled:opacity-50 ${
              mode === m
                ? 'bg-blue-500 text-white border-blue-500'
                : 'bg-background border-border text-foreground hover:bg-muted'
            }`}
          >
            {m === 'evolution' ? 'Show Evolution' : 'Show Current State'}
          </button>
        ))}
        <button
          onClick={loadPersona}
          disabled={loading}
          className={`px-4 py-2 rounded-lg text-sm font-semibold border transition-colors disabled:opacity-50 ${
            mode === 'persona'
              ? 'bg-blue-500 text-white border-blue-500'
              : 'bg-background border-border text-foreground hover:bg-muted'
          }`}
        >
          Show Persona
        </button>
        <button
          onClick={() => navigate('/background-check/reports')}
          className="px-4 py-2 rounded-lg text-sm font-semibold bg-blue-500 text-white border border-blue-500 hover:bg-blue-600 transition-colors"
        >
          📋 View Reports
        </button>
      </div>

      {/* Legend */}
      <div className="flex gap-4 flex-wrap text-xs">
        {Object.entries(NODE_COLORS).filter(([k]) => k !== 'Default').map(([label, color]) => (
          <div key={label} className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: color }} />
            <span className="text-muted-foreground">{label}</span>
          </div>
        ))}
      </div>

      {/* Status */}
      <div className="text-sm text-muted-foreground flex items-center gap-2">
        {loading && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
        {status}
      </div>

      {/* Graph canvas — always mounted so vis-network has a DOM node */}
      <div
        ref={graphRef}
        className="w-full rounded-xl border border-border bg-white dark:bg-zinc-900"
        style={{
          height: 520,
          display: mode === 'persona' ? 'none' : 'block',
        }}
      />

      {/* Persona view */}
      {mode === 'persona' && personaData && (
        <div className="rounded-xl border border-border bg-card p-5 space-y-3">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Persona Summary</h3>
          <p className="text-sm leading-relaxed">{personaData.summary}</p>
          {personaData.orgs && personaData.orgs.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {personaData.orgs.map(org => (
                <span key={org} className="rounded-full bg-green-100 text-green-800 px-2.5 py-0.5 text-xs font-semibold">{org}</span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Table: graph nodes */}
      {showTable && graphData && (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="px-4 py-3 border-b border-border bg-muted/40">
            <h3 className="text-sm font-semibold">
              {mode === 'current' ? 'Current Employments' : 'All Graph Nodes'}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  {['#', 'Person', 'Type', 'Connected To', 'Relationship'].map(h => (
                    <th key={h} className="text-left px-3 py-2 text-[10px] uppercase tracking-wide text-muted-foreground font-semibold whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>{renderTableRows()}</tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
}
