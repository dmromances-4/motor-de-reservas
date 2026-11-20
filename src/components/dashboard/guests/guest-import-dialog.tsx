"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { parseCsv } from "@/domain/crm/csv";
import {
  applyMapping,
  collectLookupKeys,
  guessColumnMapping,
  IMPORT_FIELD_LABELS,
  IMPORT_FIELDS,
  MAX_IMPORT_ROWS,
  planImport,
  type ColumnMapping,
  type ExistingGuestKey,
  type ImportField,
  type ImportPlan,
} from "@/domain/crm/guest-import";
import { importGuestsAction, lookupImportMatchesAction } from "@/app/actions/guests";
import type { ImportResult } from "@/domain/crm/guest-service";
import { Modal } from "./modal";

const CHUNK_SIZE = 500;

/** Decodifica como UTF-8 y, si no es válido (CSV de Excel en ANSI), como Windows-1252. */
async function readFileText(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder("windows-1252").decode(buf);
  }
}

type Step = "file" | "map" | "preview" | "done";

export function GuestImportDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("file");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<string[][]>([]);
  const [hasHeader, setHasHeader] = useState(true);
  const [mapping, setMapping] = useState<ColumnMapping>([]);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<ImportResult | null>(null);

  const headers = rows[0] ?? [];
  const records = useMemo(
    () => (rows.length ? applyMapping(rows, mapping, { hasHeader }) : []),
    [rows, mapping, hasHeader],
  );

  function reset() {
    setStep("file");
    setError("");
    setRows([]);
    setMapping([]);
    setPlan(null);
    setResult(null);
    setProgress(0);
    setFileName("");
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    if (file.size > 10 * 1024 * 1024) {
      setError("El fichero supera 10 MB");
      return;
    }
    const text = await readFileText(file);
    const parsed = parseCsv(text);
    if (parsed.rows.length < 2) {
      setError("El fichero no tiene filas de datos");
      return;
    }
    if (parsed.rows.length - 1 > MAX_IMPORT_ROWS) {
      setError(`Máximo ${MAX_IMPORT_ROWS} filas por importación`);
      return;
    }
    setFileName(file.name);
    setRows(parsed.rows);
    setMapping(guessColumnMapping(parsed.rows[0]));
    setStep("map");
  }

  function setColumn(col: number, value: string) {
    setMapping((m) => {
      const next = [...m];
      const field = (value || null) as ImportField | null;
      // Cada campo solo puede asignarse a una columna.
      if (field) next.forEach((f, i) => f === field && (next[i] = null));
      next[col] = field;
      return next;
    });
  }

  async function goPreview() {
    setError("");
    if (!mapping.some((f) => f === "firstName" || f === "email" || f === "phone")) {
      setError("Asigna al menos Nombre, Email o Teléfono");
      return;
    }
    setBusy(true);
    const res = await lookupImportMatchesAction(collectLookupKeys(records));
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setPlan(planImport(records, (res.data ?? []) as ExistingGuestKey[]));
    setStep("preview");
  }

  async function runImport() {
    setBusy(true);
    setError("");
    const total: ImportResult = { created: 0, updated: 0, mergedInFile: 0, errors: [] };
    for (let i = 0; i < records.length; i += CHUNK_SIZE) {
      const res = await importGuestsAction(records.slice(i, i + CHUNK_SIZE));
      if (!res.ok || !res.data) {
        setError(res.ok ? "Error desconocido" : res.error);
        break;
      }
      total.created += res.data.created;
      total.updated += res.data.updated;
      total.mergedInFile += res.data.mergedInFile;
      total.errors.push(...res.data.errors);
      setProgress(Math.min(records.length, i + CHUNK_SIZE));
    }
    setBusy(false);
    setResult(total);
    setStep("done");
    router.refresh();
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          reset();
          setOpen(true);
        }}
      >
        Importar
      </Button>
      <Modal open={open} title="Importar clientes (CSV)" onClose={() => !busy && setOpen(false)} wide>
        {error && <p className="mb-3 text-sm text-red-600">{error}</p>}

        {step === "file" && (
          <div className="space-y-3 text-sm">
            <p>
              Sube un CSV separado por <code>;</code> o <code>,</code> (UTF-8 o el formato de
              Excel). La primera fila debe contener las cabeceras. Se deduplica por email y
              teléfono: si el cliente ya existe se actualiza, si no se crea.
            </p>
            <input type="file" accept=".csv,text/csv,text/plain" onChange={onFile} />
          </div>
        )}

        {step === "map" && (
          <div className="space-y-4 text-sm">
            <p>
              <strong>{fileName}</strong>: {rows.length - (hasHeader ? 1 : 0)} filas. Indica qué
              campo corresponde a cada columna.
            </p>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={hasHeader}
                onChange={(e) => setHasHeader(e.target.checked)}
              />
              La primera fila es la cabecera
            </label>
            <div className="max-h-[50vh] overflow-auto rounded-xl border border-[var(--line)]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-2)]">
                  <tr>
                    <th className="p-2">Columna</th>
                    <th className="p-2">Campo</th>
                    <th className="p-2">Ejemplos</th>
                  </tr>
                </thead>
                <tbody>
                  {headers.map((h, col) => (
                    <tr key={col} className="border-t border-[var(--line)]">
                      <td className="p-2 font-medium">{hasHeader ? h || `#${col + 1}` : `#${col + 1}`}</td>
                      <td className="p-2">
                        <select
                          value={mapping[col] ?? ""}
                          onChange={(e) => setColumn(col, e.target.value)}
                          className="rounded-lg border border-[var(--line-strong)] px-2 py-1"
                        >
                          <option value="">— Ignorar —</option>
                          {IMPORT_FIELDS.map((f) => (
                            <option key={f} value={f}>
                              {IMPORT_FIELD_LABELS[f]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="max-w-[20rem] truncate p-2 text-[var(--muted)]">
                        {rows
                          .slice(hasHeader ? 1 : 0, (hasHeader ? 1 : 0) + 3)
                          .map((r) => r[col])
                          .filter(Boolean)
                          .join(" · ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={reset}>
                Atrás
              </Button>
              <Button type="button" disabled={busy} onClick={goPreview}>
                {busy ? "Comprobando…" : "Vista previa"}
              </Button>
            </div>
          </div>
        )}

        {step === "preview" && plan && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Nuevos" value={plan.summary.create} />
              <Stat label="A actualizar" value={plan.summary.update} />
              <Stat label="Duplicados fusionados" value={plan.summary.mergedInFile} />
              <Stat label="Con errores" value={plan.summary.error} danger />
            </div>
            <div className="max-h-[45vh] overflow-auto rounded-xl border border-[var(--line)]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-2)]">
                  <tr>
                    <th className="p-2">Fila</th>
                    <th className="p-2">Acción</th>
                    <th className="p-2">Nombre</th>
                    <th className="p-2">Teléfono</th>
                    <th className="p-2">Email</th>
                    <th className="p-2">Detalle</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.entries.slice(0, 200).map((e, i) => (
                    <tr key={i} className="border-t border-[var(--line)]">
                      {e.action === "error" ? (
                        <>
                          <td className="p-2">{e.line}</td>
                          <td className="p-2 text-red-600">Error</td>
                          <td className="p-2" colSpan={3} />
                          <td className="p-2 text-red-600">{e.message}</td>
                        </>
                      ) : (
                        <>
                          <td className="p-2">{e.record.line}</td>
                          <td className="p-2">{e.action === "create" ? "Crear" : "Actualizar"}</td>
                          <td className="p-2">
                            {e.record.firstName} {e.record.lastName}
                          </td>
                          <td className="p-2">{e.record.phoneNormalized}</td>
                          <td className="p-2">{e.record.emailNormalized}</td>
                          <td className="p-2 text-[var(--muted)]">
                            {[e.record.company, e.record.tags?.join(", ")].filter(Boolean).join(" · ")}
                          </td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
              {plan.entries.length > 200 && (
                <p className="p-2 text-xs text-[var(--muted)]">
                  Mostrando 200 de {plan.entries.length} filas.
                </p>
              )}
            </div>
            <div className="flex items-center justify-end gap-2">
              {busy && (
                <span className="text-xs text-[var(--muted)]">
                  Importando {progress}/{records.length}…
                </span>
              )}
              <Button type="button" variant="ghost" disabled={busy} onClick={() => setStep("map")}>
                Atrás
              </Button>
              <Button
                type="button"
                disabled={busy || plan.summary.create + plan.summary.update === 0}
                onClick={runImport}
              >
                Importar
              </Button>
            </div>
          </div>
        )}

        {step === "done" && result && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Creados" value={result.created} />
              <Stat label="Actualizados" value={result.updated} />
              <Stat label="Duplicados fusionados" value={result.mergedInFile} />
              <Stat label="Errores" value={result.errors.length} danger />
            </div>
            {result.errors.length > 0 && (
              <ul className="max-h-[30vh] overflow-auto rounded-xl border border-[var(--line)] p-2 text-xs text-red-600">
                {result.errors.map((e, i) => (
                  <li key={i}>
                    Fila {e.line}: {e.message}
                  </li>
                ))}
              </ul>
            )}
            <div className="flex justify-end">
              <Button type="button" onClick={() => setOpen(false)}>
                Cerrar
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

function Stat({ label, value, danger }: { label: string; value: number; danger?: boolean }) {
  return (
    <div className="rounded-xl border border-[var(--line)] p-3">
      <p className="text-xs text-[var(--muted)]">{label}</p>
      <p className={`text-xl font-semibold ${danger && value > 0 ? "text-red-600" : ""}`}>{value}</p>
    </div>
  );
}
