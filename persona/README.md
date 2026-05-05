# Phase 2 — EvoKG Temporal Knowledge Graph

Node.js implementation of the Phase 2 workers defined in the TIPB v0.2 handoff doc.

## What's in here

```
phase2/
├── docker-compose.yml          # Kafka + Zookeeper + Neo4j + both workers
├── Dockerfile                  # Node 20 Alpine image for workers
├── package.json
├── config/
│   └── .env                    # All config lives here
├── src/
│   ├── kafka/client.js         # Kafka singleton + topic constants
│   ├── neo4j/client.js         # Neo4j driver singleton
│   ├── utils/
│   │   ├── validator.js        # Guard clauses (quarantine, schema, GDPR)
│   │   └── audit.js            # Audit event emitter → audit.events topic
│   ├── ingestion/
│   │   ├── graph-writer.js     # All Neo4j MERGE/CREATE operations
│   │   └── graph-context-emitter.js  # Emits identity.graph_context for Phase 3
│   └── consumer/
│       ├── evokg-ingestor.js       # Main worker: identity.resolved consumer
│       └── contradiction-resolver.js # Conflict worker: identity.conflicts consumer
└── scripts/
    ├── init-neo4j-schema.js    # One-time: creates Neo4j indexes + constraints
    └── seed-fixtures.js        # Publishes v0.2 mock fixtures to Kafka for testing
```

## First-time setup

### 1. Install dependencies
```bash
npm install
```

### 2. Start infrastructure
```bash
docker-compose up -d zookeeper kafka kafka-init neo4j
```

Wait ~30s for Kafka and Neo4j to be healthy:
```bash
docker-compose ps   # all should show "healthy"
```

### 3. Initialize Neo4j schema (run once)
```bash
npm run init-schema
```

### 4. Start the workers (local dev)
```bash
# Terminal 1 — EvoKG ingestor
npm run ingestor

# Terminal 2 — Contradiction resolver
npm run resolver
```

Or run everything in Docker:
```bash
docker-compose up --build
```

### 5. Seed mock fixtures and verify
```bash
npm run seed
```

**Expected output in the ingestor log:**
```
[evokg-ingestor] ✓ Ingested mock-high-001 (tier: HIGH)
[evokg-ingestor] Routed mock-conflict-001 to conflicts topic for HITL
[evokg-ingestor] ✓ Ingested mock-conflict-001 (tier: MEDIUM)
[evokg-ingestor] Rejected mock-quarantine-001: Record quarantined: confidence=0.31
```

## What each worker does

### evokg-ingestor (cg.phase2.evokg.ingestor)
Consumes `identity.resolved`. For every message:
1. Parses the Kafka envelope
2. Runs guard clauses: schema version → quarantine flag → erasure → legal_basis enum → rectification
3. Routes invalid records to the appropriate DLQ topic
4. Routes `needs_review` / `conflicting_data` records to `identity.conflicts`
5. Writes valid records to Neo4j (Person, Alias, Location, Organization, Skill, CoAuthor nodes)
6. Emits a `graph_context` snapshot to `identity.graph_context` for Phase 3

### contradiction-resolver (cg.phase2.contradiction.resolver)
Consumes `identity.conflicts`. For every conflict:
- Implements the 0.15 delta algorithm from the spec
- `incoming_score > existing_score + 0.15` → replace, flag old edge with `conflict_flag=true`
- `|delta| <= 0.15` → route to HITL via `identity.quarantine`
- `incoming_score < existing_score - 0.15` → discard incoming, keep existing
- All decisions are emitted to `audit.events`

## Configuration

All config is in `config/.env`. Key values:

| Variable | Default | Notes |
|---|---|---|
| `KAFKA_BROKERS` | `localhost:9092` | Comma-separated |
| `NEO4J_URI` | `bolt://localhost:7687` | |
| `NEO4J_PASSWORD` | `phase2secret` | Change in prod |
| `CONFLICT_DELTA_THRESHOLD` | `0.15` | Revisit after Phase 1 calibration |
| `SUPPORTED_SCHEMA_VERSIONS` | `1.0` | Comma-separated for multi-version support |

## Neo4j browser
http://localhost:7474  
Login: `neo4j` / `phase2secret`

Quick check after seeding:
```cypher
MATCH (p:Person) RETURN p.entity_id, p.confidence_score, p.needs_review
```

## Known Phase 1 gaps (from v0.2 spec)

These affect live integration but NOT mock fixture development:

- All Phase 1 records are provisional — HTTP verification not yet wired
- `osint.raw.maigret.v1` may contain test event pollution — do not build consumers for raw topics
- `CONFLICT_DELTA_THRESHOLD=0.15` is a heuristic — recalibrate once Phase 1 runs at volume
- `flatten_claims()` has no Pydantic validator yet — treat incoming data as potentially malformed

## Adding Phase 3
Phase 3 consumes `identity.graph_context`. The schema for that topic is in
`src/ingestion/graph-context-emitter.js`. No changes needed in Phase 2 for Phase 3 to start.
