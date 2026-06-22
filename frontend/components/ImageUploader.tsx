"use client";
import { useState, useRef } from "react";
import { Upload, X } from "lucide-react";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic"];
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

interface Props {
  value: string[];
  onChange: (urls: string[]) => void;
  maxFiles?: number;
}

export function ImageUploader({ value, onChange, maxFiles = 10 }: Props) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const uploadFile = async (file: File): Promise<string> => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      throw new Error("Usa JPEG, PNG, WebP o HEIC.");
    }
    if (file.size > MAX_SIZE_BYTES) {
      throw new Error("Cada imagen debe pesar máximo 5 MB.");
    }
    const res = await fetch("/api/uploads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contentType: file.type, size: file.size }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(`[${res.status}] ${errData.error ?? "No se pudo obtener la URL de subida"}`);
    }
    const { uploadUrl, publicUrl } = await res.json();
    const put = await fetch(uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": file.type } });
    if (!put.ok) throw new Error(`R2 PUT falló: ${put.status} ${put.statusText}`);
    return publicUrl;
  };

  const handleFiles = async (fileList: FileList) => {
    const remaining = maxFiles - value.length;
    if (remaining <= 0) { setError(`Máximo ${maxFiles} imágenes`); return; }
    const files = Array.from(fileList).slice(0, remaining);
    setUploading(true);
    setError("");
    try {
      const urls = await Promise.all(files.map(uploadFile));
      onChange([...value, ...urls]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error desconocido";
      console.error("[ImageUploader] upload error:", msg);
      setError(`Error al subir: ${msg}`);
    } finally {
      setUploading(false);
    }
  };

  const remove = (idx: number) => onChange(value.filter((_, i) => i !== idx));

  return (
    <div>
      <div
        id="upload-zone"
        className={`upload-zone${dragging ? " drag-over" : ""}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files); }}
      >
        <Upload />
        <p>{uploading ? "Subiendo..." : "Arrastra tus fotos o haz clic para explorar"}</p>
        <span>{value.length}/{maxFiles} fotos · JPEG, PNG, WebP hasta 5 MB cada una</span>
      </div>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic" multiple className="sr-only"
        onChange={(e) => e.target.files && handleFiles(e.target.files)} />
      {error && <p className="form-error mt-1">{error}</p>}
      {value.length > 0 && (
        <div className="upload-previews">
          {value.map((url, i) => (
            <div key={url} className="upload-preview">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`Foto ${i + 1}`} />
              {i === 0 && <span className="upload-preview-primary">Portada</span>}
              <button className="upload-preview-remove" onClick={() => remove(i)} type="button" aria-label="Quitar foto">
                <X size={10} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
