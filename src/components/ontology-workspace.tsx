"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Background, Controls, MarkerType, MiniMap, ReactFlow, type Edge, type Node } from "@xyflow/react";
import { ArrowUpRight, FileText, Network, Plus, Search, Upload, UserRound } from "lucide-react";
import { getOntologyNeighborhood, type OntologyEntity, type OntologyEntityType, type OntologyModel } from "@/lib/ontology/model";
import { officialSourcePages } from "@/lib/knowledge/official-sources";
import { demoSources } from "@/lib/demo/data";

const tabs = ["Overview", "Entities", "Relationships", "Rules", "Sources"] as const;
type Tab = (typeof tabs)[number];

const typeLabel: Record<OntologyEntityType, string> = {
  employee: "Employee", department: "Department", office: "Office", district: "District", pensioner: "Pensioner",
  pension_case: "Pension case", grievance_case: "Grievance", document: "Training document", official_reference: "Official reference", audit_event: "Audit event",
};

export function OntologyWorkspace({ model, initialEntityId }: { model: OntologyModel; initialEntityId: string }) {
  const [tab, setTab] = useState<Tab>("Overview");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(initialEntityId);

  const selected = model.entities.find((entity) => entity.id === selectedId) ?? model.entities[0];
  const matchingEntities = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return model.entities.filter((entity) => !needle || `${entity.label} ${entity.description} ${entity.type} ${entity.id}`.toLocaleLowerCase().includes(needle));
  }, [model.entities, query]);
  const matchingRelationships = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return model.relationships.filter((relation) => {
      const source = model.entities.find((entity) => entity.id === relation.source);
      const target = model.entities.find((entity) => entity.id === relation.target);
      return !needle || `${relation.label} ${source?.label ?? ""} ${target?.label ?? ""}`.toLocaleLowerCase().includes(needle);
    });
  }, [model.entities, model.relationships, query]);

  const neighborhood = useMemo(() => getOntologyNeighborhood(model, selectedId, 32), [model, selectedId]);
  const flowNodes = useMemo<Node[]>(() => neighborhood.entities.map((entity, index) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * index) / Math.max(neighborhood.entities.length - 1, 1);
    const center = entity.id === selectedId;
    const radius = center ? 0 : 280;
    return {
      id: entity.id,
      position: center ? { x: 420, y: 280 } : { x: 420 + radius * Math.cos(angle), y: 280 + radius * Math.sin(angle) },
      data: { label: <div className="ontology-flow-node"><small>{typeLabel[entity.type]}</small><b>{entity.label}</b></div> },
      style: { minWidth: 150, maxWidth: 240, padding: "10px 13px", borderRadius: 12, border: center ? "1px solid #6595e9" : "1px solid #dce3ef", background: center ? "#eaf2ff" : "#fff", color: "#182230", boxShadow: center ? "0 4px 14px #1d4ed81a" : "0 2px 8px #1018280a" },
    };
  }), [neighborhood.entities, selectedId]);
  const flowEdges = useMemo<Edge[]>(() => neighborhood.relationships.map((relationship) => ({
    id: relationship.id,
    source: relationship.source,
    target: relationship.target,
    label: relationship.label,
    type: "smoothstep",
    markerEnd: { type: MarkerType.ArrowClosed, width: 12, height: 12 },
    style: { stroke: "#b7c4d7", strokeWidth: 1.5 },
    labelStyle: { fill: "#596579", fontSize: 10 },
    labelBgStyle: { fill: "#fff", fillOpacity: 0.9 },
  })), [neighborhood.relationships]);

  function select(entity: OntologyEntity) { setSelectedId(entity.id); setTab("Overview"); }

  return <div className="ontology-workspace">
    <div className="page-heading ontology-heading">
      <div><div className="eyebrow">People · Knowledge model</div><h1>Ontology</h1><p className="mt-2 text-sm text-secondary">Explore the recorded links between officers, offices, cases and source records.</p></div>
      <div className="ontology-actions"><button className="btn" disabled title="Import is unavailable until an isolated development database is provisioned"><Upload size={16}/>Import</button><button className="btn btn-primary" disabled title="Creating entities requires the restricted development database"><Plus size={16}/>Create Entity</button></div>
    </div>
    <p className="ontology-honesty">This view uses the repository’s synthetic training records. Create and import are disabled while isolated database writes are unavailable.</p>
    <div className="ontology-toolbar"><label className="ontology-search"><Search size={18}/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find an entity, record or relationship" aria-label="Search ontology"/></label><span className="pill">{model.entities.filter((entity) => entity.classification === "synthetic_training").length} synthetic entities</span></div>
    <div className="case-panel ontology-panel">
      <div className="case-tabs" role="tablist" aria-label="Ontology sections">{tabs.map((name) => <button key={name} role="tab" aria-selected={tab === name} className={tab === name ? "selected" : ""} onClick={() => setTab(name)}>{name}</button>)}</div>
      {tab === "Overview" && <div className="ontology-overview">
        <div className="ontology-graph panel" aria-label="Interactive ontology relationship graph">
          {flowNodes.length ? <ReactFlow key={selectedId} nodes={flowNodes} edges={flowEdges} fitView fitViewOptions={{ padding: 0.2 }} nodesDraggable={false} nodesConnectable={false} onNodeClick={(_, node) => setSelectedId(node.id)} proOptions={{ hideAttribution: true }}>
            <Background color="#e4e9f1" gap={22}/><Controls/><MiniMap pannable zoomable nodeColor={(node) => node.id === selectedId ? "#78a5f3" : "#d6e4ff"}/>
          </ReactFlow> : <p className="empty-state">No relationships are available for this search.</p>}
        </div>
        <aside className="ontology-detail panel">
          {selected ? <>
            <div className="ontology-detail-icon"><Network size={21}/></div><span className="pill">{typeLabel[selected.type]}</span><h2>{selected.label}</h2><p className="text-sm text-secondary">{selected.description}</p>
            <dl>{selected.details.map((detail) => <div key={detail.label}><dt>{detail.label}</dt><dd>{detail.value}</dd></div>)}<div><dt>Record type</dt><dd>{selected.classification === "synthetic_training" ? "Synthetic training" : "Official public reference"}</dd></div></dl>
            <h3>Connected records</h3><div className="ontology-connections">{neighborhood.entities.filter((entity) => entity.id !== selected.id).map((entity) => <button key={entity.id} onClick={() => select(entity)}><span>{typeLabel[entity.type]}</span><b>{entity.label}</b></button>)}</div>
            {selected.route && (selected.route.startsWith("http")
              ? <a className="btn mt-4" href={selected.route} target="_blank" rel="noreferrer noopener">Open source <ArrowUpRight size={15}/></a>
              : <Link className="btn mt-4" href={selected.route}>Open record <ArrowUpRight size={15}/></Link>)}
          </> : <p className="empty-state">Select an entity in the graph.</p>}
        </aside>
      </div>}
      {tab === "Entities" && <div className="ontology-list">{matchingEntities.length ? matchingEntities.slice(0, 250).map((entity) => <button className="ontology-row" key={entity.id} onClick={() => select(entity)}><span className="ontology-type-icon"><UserRound size={18}/></span><span><b>{entity.label}</b><small>{typeLabel[entity.type]} · {entity.classification === "synthetic_training" ? "Synthetic training" : "Official public reference"}</small></span><ArrowUpRight size={15}/></button>) : <p className="empty-state">No entities match that search.</p>}{matchingEntities.length > 250 && <p className="text-sm text-secondary">Showing 250 of {matchingEntities.length}. Refine your search.</p>}</div>}
      {tab === "Relationships" && <div className="ontology-list">{matchingRelationships.length ? matchingRelationships.slice(0, 300).map((relationship) => {
        const source = model.entities.find((entity) => entity.id === relationship.source)!;
        const target = model.entities.find((entity) => entity.id === relationship.target)!;
        return <div className="ontology-relation-row" key={relationship.id}><button onClick={() => select(source)}><small>{typeLabel[source.type]}</small><b>{source.label}</b></button><span>{relationship.label}</span><button onClick={() => select(target)}><small>{typeLabel[target.type]}</small><b>{target.label}</b></button></div>;
      }) : <p className="empty-state">No relationships match that search.</p>}{matchingRelationships.length > 300 && <p className="text-sm text-secondary">Showing the first 300 of {matchingRelationships.length} recorded links. Refine your search.</p>}</div>}
      {tab === "Rules" && <div className="ontology-list"><div className="empty-state"><b>No verified rule or precedent records are loaded.</b><p className="mt-2">The indexed public references below describe departmental responsibilities; they are not pension eligibility rules.</p></div>{officialSourcePages.map((page) => <a className="ontology-row" key={page.id} href={page.source_url} target="_blank" rel="noreferrer noopener"><FileText size={19}/><span><b>{page.title}</b><small>{page.issuing_authority} · reviewed {page.page_reviewed_date}</small></span><ArrowUpRight size={15}/></a>)}</div>}
      {tab === "Sources" && <div className="ontology-list"><h2 className="ontology-list-title">Official public references</h2>{officialSourcePages.map((page) => <a className="ontology-row" key={page.id} href={page.source_url} target="_blank" rel="noreferrer noopener"><FileText size={19}/><span><b>{page.title}</b><small>{page.issuing_authority} · reviewed {page.page_reviewed_date}</small></span><ArrowUpRight size={15}/></a>)}<h2 className="ontology-list-title">Synthetic training documents</h2>{demoSources.map((source) => <Link className="ontology-row" key={source.id} href={`/documents/${encodeURIComponent(source.id)}`}><FileText size={19}/><span><b>{source.title}</b><small>{source.id} · {source.logical_location} · Version {source.version}</small></span><ArrowUpRight size={15}/></Link>)}</div>}
    </div>
  </div>;
}
