import { useState } from "react";
import { useApp } from "../../context/AppContext";
import { Badge } from "../ui/Badge";
import { fmt } from "../../utils/format";
import { getFloorShortLabel, groupUnitsByFloor, getFloorLabel } from "../../utils/floors";
import { NewUnitDrawer } from "../units/NewUnitDrawer";
import { EditUnitDrawer } from "../units/EditUnitDrawer";

export function UnitsTab({ property, dark }) {
  const { units, role, properties } = useApp();
  const [addUnitFor, setAddUnitFor] = useState(null);
  const [editUnit, setEditUnit] = useState(null);

  const propUnits = units.filter((u) => u.propId === property.id);
  const unitsByFloor = groupUnitsByFloor(propUnits);
  const hasMultipleFloors = Object.keys(unitsByFloor).length > 1;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx3)", textTransform: "uppercase", letterSpacing: ".06em" }}>
          Units ({propUnits.length})
        </div>
        {role === "admin" && !["Farm", "Petrol Station", "School"].includes(property.type) && (
          <button className="btn btn-p" style={{ fontSize: 11 }} onClick={() => setAddUnitFor(property)}>
            + Add Unit
          </button>
        )}
      </div>

      {/* Show floors as sub-headers when multiple floors exist */}
      {hasMultipleFloors ? (
        <div style={{ display: "grid", gap: 12 }}>
          {Object.entries(unitsByFloor).map(([floor, floorUnits]) => (
            <div key={floor}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: "var(--ac)",
                  marginBottom: 6,
                  padding: "4px 8px",
                  background: "var(--acb)",
                  borderRadius: 4,
                  display: "inline-block",
                }}
              >
                {getFloorLabel(floor)}
                <span style={{ color: "var(--tx2)", marginLeft: 8, fontWeight: 500 }}>({floorUnits.length} units)</span>
              </div>
              <div style={{ display: "grid", gap: 5 }}>
                {floorUnits.map((u) => (
                  <UnitRow key={u.id} unit={u} property={property} role={role} onEdit={() => setEditUnit(u)} />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ display: "grid", gap: 5 }}>
          {propUnits.map((u) => (
            <UnitRow key={u.id} unit={u} property={property} role={role} onEdit={() => setEditUnit(u)} />
          ))}
        </div>
      )}

      {propUnits.length === 0 && (
        <div style={{ color: "var(--tx3)", fontSize: 12, padding: "20px 0", textAlign: "center", fontStyle: "italic" }}>
          No units added to this property yet.
        </div>
      )}

      {/* Drawers */}
      {addUnitFor && <NewUnitDrawer property={addUnitFor} onClose={() => setAddUnitFor(null)} />}
      {editUnit && <EditUnitDrawer unit={editUnit} property={property} onClose={() => setEditUnit(null)} />}
    </div>
  );
}

/**
 * UnitRow - Reusable unit row component
 */
function UnitRow({ unit, property, role, onEdit }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "8px 10px",
        borderRadius: 8,
        background: unit.status === "Vacant" ? "var(--sf2)" : "var(--sf)",
        border: "1px solid var(--bd)",
      }}
    >
      <div style={{ minWidth: 80, fontWeight: 700, fontSize: 12, color: "var(--tx)" }}>{unit.no}</div>
      <div style={{ fontSize: 11, color: "var(--tx3)", minWidth: 70 }}>{unit.type}</div>
      {unit.floor && (
        <div
          style={{
            fontSize: 10,
            color: "var(--ac)",
            minWidth: 30,
            background: "var(--acb)",
            padding: "2px 6px",
            borderRadius: 10,
            textAlign: "center",
            fontWeight: 600,
          }}
          title={getFloorLabel(unit.floor)}
        >
          {getFloorShortLabel(unit.floor)}
        </div>
      )}
      <div style={{ fontSize: 11, color: "var(--tx3)", minWidth: 60 }}>{unit.size} sqft</div>
      <div style={{ flex: 1, fontSize: 12, color: "var(--tx)" }}>
        {unit.status === "Occupied" ? (
          unit.tenant
        ) : (
          <span style={{ color: "var(--tx3)" }}>— Vacant —</span>
        )}
      </div>
      <div style={{ fontSize: 11, fontWeight: 700, color: "var(--tx)", minWidth: 80, textAlign: "right" }}>
        {fmt(unit.status === "Occupied" ? unit.actualRent || unit.expectedRent || 0 : unit.expectedRent || 0)}/yr
      </div>
      <Badge s={unit.status === "Occupied" ? "Active" : "Vacant"} />
      {(role === "admin" || role === "manager") && (
        <button
          className="btn"
          style={{ fontSize: 10, padding: "2px 8px" }}
          onClick={(e) => {
            e.stopPropagation();
            onEdit();
          }}
          title="Edit unit"
        >
          ✎ Edit
        </button>
      )}
    </div>
  );
}
