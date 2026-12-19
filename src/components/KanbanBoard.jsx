import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { base44 } from "@/api/base44Client";

// Development stages shown as columns — mirrors the Project status enum.
const STAGES = [
  { key: "idea", label: "Idea", dot: "var(--brand-muted-foreground)" },
  { key: "designing", label: "Designing", dot: "var(--brand-primary)" },
  { key: "tuning", label: "Tuning", dot: "var(--brand-primary)" },
  { key: "doctor", label: "Play Doctor", dot: "var(--brand-warning)" },
  { key: "vaulted", label: "Vaulted", dot: "var(--brand-accent)" },
  { key: "promoted", label: "Promoted", dot: "var(--brand-accent)" },
  { key: "shipped", label: "Shipped", dot: "var(--brand-secondary)" },
];

function buildColumns(projects) {
  const cols = {};
  STAGES.forEach((s) => (cols[s.key] = []));
  (projects || []).forEach((p) => {
    (cols[p.status] || cols.idea).push(p);
  });
  return cols;
}

export default function KanbanBoard({ projects }) {
  const navigate = useNavigate();
  const [columns, setColumns] = useState(() => buildColumns(projects));

  useEffect(() => {
    setColumns(buildColumns(projects));
  }, [projects]);

  const onDragEnd = (result) => {
    const { source, destination, draggableId } = result;
    if (!destination) return;
    if (source.droppableId === destination.droppableId && source.index === destination.index) return;
    const prev = columns;
    const next = { ...columns };
    const from = [...next[source.droppableId]];
    const [moved] = from.splice(source.index, 1);
    if (destination.droppableId === source.droppableId) {
      from.splice(destination.index, 0, moved);
      next[source.droppableId] = from;
      setColumns(next);
      return;
    }
    const to = [...next[destination.droppableId]];
    to.splice(destination.index, 0, moved);
    next[source.droppableId] = from;
    next[destination.droppableId] = to;
    setColumns(next);
    base44.entities.Project
      .update(draggableId, { status: destination.droppableId })
      .catch(() => setColumns(prev));
  };

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <div className="mt-6 flex gap-4 overflow-x-auto bb-scrollbar pb-3">
        {STAGES.map((stage) => (
          <div key={stage.key} className="shrink-0 w-[260px] flex flex-col">
            <div className="flex items-center gap-2 px-1 pb-2">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: stage.dot }} />
              <span className="font-heading text-sm font-bold">{stage.label}</span>
              <span
                className="ml-auto text-xs font-semibold px-2 py-0.5 rounded-full"
                style={{ background: "var(--brand-muted)", color: "var(--brand-muted-foreground)" }}
              >
                {(columns[stage.key] || []).length}
              </span>
            </div>
            <Droppable droppableId={stage.key}>
              {(provided, snapshot) => (
                <div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  className="flex flex-col gap-2 rounded-xl p-2 min-h-[140px] border"
                  style={{
                    background: snapshot.isDraggingOver ? "var(--brand-muted)" : "var(--brand-surface)",
                    borderColor: snapshot.isDraggingOver ? "var(--brand-primary)" : "var(--brand-border)",
                    transition: "background-color .15s ease, border-color .15s ease",
                  }}
                >
                  {(columns[stage.key] || []).map((p, i) => (
                    <Draggable key={p.id} draggableId={p.id} index={i}>
                      {(prov, snap) => (
                        <div
                          ref={prov.innerRef}
                          {...prov.draggableProps}
                          {...prov.dragHandleProps}
                          onClick={() => navigate(`/build/${p.id}`)}
                          className="bg-card border rounded-lg p-3 flex flex-col gap-1 cursor-pointer"
                          style={{
                            borderColor: snap.isDragging ? "var(--brand-primary)" : "var(--brand-border)",
                            boxShadow: snap.isDragging ? "var(--brand-shadow-md)" : "var(--brand-shadow-sm)",
                            ...prov.draggableProps.style,
                          }}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="w-6 h-6 rounded-md flex items-center justify-center font-heading font-bold text-xs shrink-0"
                              style={{ background: "linear-gradient(135deg, var(--brand-primary), var(--brand-accent))", color: "var(--brand-on-primary)" }}
                            >
                              {(p.name || "?").charAt(0).toUpperCase()}
                            </span>
                            <span className="font-heading text-sm font-semibold truncate">{p.name}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs truncate" style={{ color: "var(--brand-muted-foreground)" }}>
                              {p.category || "Web app"}
                            </span>
                            <span className="font-mono text-xs shrink-0" style={{ color: "var(--brand-muted-foreground)" }}>
                              v{p.version_code || 1}
                            </span>
                          </div>
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                  {(columns[stage.key] || []).length === 0 && !snapshot.isDraggingOver && (
                    <span className="text-xs text-center py-3" style={{ color: "var(--brand-muted-foreground)" }}>
                      Drop a project here
                    </span>
                  )}
                </div>
              )}
            </Droppable>
          </div>
        ))}
      </div>
    </DragDropContext>
  );
}