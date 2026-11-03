"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { accessDescription, receiptPayload, type AdminDetail, type AdminOverview, type AdminUser } from "@/lib/admin";

async function api(path: string, body?: unknown, signal?: AbortSignal) {
  const response = await fetch(`/api/admin${path}`, { method: body === undefined ? "GET" : "POST", cache: "no-store", headers: body === undefined ? undefined : { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body), signal: signal ?? AbortSignal.timeout(20000) });
  if (response.status === 401) { window.location.assign("/auth/login"); throw new Error("Tu sesión terminó."); }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "No se pudo completar la operación.");
  return data;
}

export function AdminPanel({ initial }: { initial: AdminOverview }) {
  const [users, setUsers] = useState(initial.users);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(initial.pending);
  const lock = useRef(false);
  const message = useRef<HTMLDivElement>(null);
  const searchRequest = useRef<AbortController | null>(null);
  const [searching, setSearching] = useState(false);
  useEffect(() => { if (error || notice) message.current?.focus(); }, [error, notice]);
  useEffect(() => () => searchRequest.current?.abort(), []);
  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    setLoading(true); setDetail(null); setError(""); setNotice("");
    api(`/users/${selected}`, undefined, AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]))
      .then(data => { if (!controller.signal.aborted) setDetail(data); })
      .catch(err => { if (!controller.signal.aborted) setError(err.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [selected]);

  async function search(event: React.FormEvent) {
    event.preventDefault(); searchRequest.current?.abort();
    const controller = new AbortController(); searchRequest.current = controller;
    setSearching(true); setError("");
    try { const data = await api(`/users?${new URLSearchParams({ q: query })}`, undefined, AbortSignal.any([controller.signal, AbortSignal.timeout(20000)])); if (!controller.signal.aborted) setUsers(data.users); }
    catch (err) { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "No se pudo buscar."); }
    finally { if (!controller.signal.aborted) setSearching(false); }
  }

  async function act(path: string, body: unknown) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(""); setNotice("");
    try {
      const data = await api(path, body);
      setNotice(data.message ?? "Operación guardada. El historial registra el cambio.");
      const userId = data.user?.id ?? selected;
      if (data.user) { setUsers(old => [data.user as AdminUser, ...old]); setSelected(data.user.id); }
      else if (userId) setDetail(await api(`/users/${userId}`));
      const overview = await api("/overview"); setPending(overview.pending);
    } catch (err) { setError(err instanceof Error ? err.message : "No se pudo guardar."); }
    finally { lock.current = false; setBusy(false); }
  }

  return <div className="container admin-page">
    <div className="page-header"><h1>Administración</h1><span>Usuarios y publicaciones contratadas</span></div>
    <p>Los artículos generales son gratuitos. Vehículos, inmuebles y servicios requieren autorización. Al vencer, se ocultan; se conservan siete días para renovar y después se elimina únicamente la publicación de pago.</p>
    {error && <div ref={message} tabIndex={-1} className="alert alert-error" role="alert">{error}</div>}
    {notice && <div ref={message} tabIndex={-1} className="listing-editor-notice" role="status">{notice}</div>}
    <div className="admin-layout">
      <aside className="admin-directory">
        <h2>Buscar usuario</h2>
        <form onSubmit={search}><label className="form-label" htmlFor="admin-search">Nombre o correo</label><div className="admin-inline"><input id="admin-search" className="form-input" value={query} maxLength={100} onChange={event => setQuery(event.target.value)} /><button className="btn btn-primary" disabled={searching || busy}>{searching ? "Buscando…" : "Buscar"}</button></div></form>
        <p className="form-hint">Se muestran hasta 30 coincidencias. Refina la búsqueda para encontrar una cuenta.</p>
        <div className="admin-user-list">{users.map(user => <button type="button" className={`admin-user${selected === user.id ? " selected" : ""}`} key={user.id} disabled={busy} onClick={() => setSelected(user.id)}><strong>{user.name}</strong><span>{user.email}</span>{!user.isActive && <span>Cuenta inactiva</span>}</button>)}{users.length === 0 && <p>No se encontraron usuarios.</p>}</div>
        <details className="admin-section"><summary>Registrar nueva cuenta</summary><form onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); void act("/users", { name: data.get("name"), email: data.get("email"), phone: data.get("phone") }); }}><fieldset disabled={busy}>
          <label className="form-label" htmlFor="admin-new-name">Nombre</label><input id="admin-new-name" className="form-input" name="name" minLength={2} maxLength={100} required />
          <label className="form-label" htmlFor="admin-new-email">Correo</label><input id="admin-new-email" className="form-input" name="email" type="email" maxLength={255} required />
          <label className="form-label" htmlFor="admin-new-phone">Teléfono</label><input id="admin-new-phone" className="form-input" name="phone" maxLength={20} />
          <p className="form-hint">Después de registrar, envía el enlace para que el usuario establezca su contraseña.</p><button className="btn btn-primary">Registrar cuenta</button>
        </fieldset></form></details>
        <h2>Solicitudes pendientes</h2><p className="form-hint">Hasta 50 por tipo de publicación.</p>{pending.length ? pending.map((request, index) => <button className="admin-user" type="button" key={`${request.userId}-${index}`} disabled={busy} onClick={() => setSelected(request.userId)}>{request.label}</button>) : <p>No hay solicitudes pendientes.</p>}
      </aside>
      <section className="admin-detail" aria-busy={loading || busy}>
        {loading ? <p role="status">Cargando cuenta…</p> : !detail ? <p>Selecciona una cuenta para administrar sus publicaciones y accesos.</p> : <>
          <h2>{detail.user.name}</h2><p>{detail.user.email} · {detail.user.isActive ? "Cuenta activa" : "Cuenta inactiva"}</p>
          <button className="btn btn-outline" type="button" disabled={busy || !detail.user.isActive} onClick={() => void act(`/users/${detail.user.id}/setup-link`, {})}>Enviar enlace para establecer contraseña</button>
          <p className="form-hint">El enlace se envía por correo y dura 30 minutos. No cambia la contraseña hasta que el usuario lo utiliza.</p>
          {!detail.user.isActive && <p className="alert alert-error">No se pueden otorgar ni activar accesos para una cuenta inactiva.</p>}
          <h2>Autorizar una publicación</h2>
          {detail.listings.filter(item => ["vehicles", "real-estate"].includes(item.category.slug)).map(item => <article className="admin-section" key={item.id}>
            <h3>{item.title}</h3><p>{item.category.name} · {item.status === "sold" ? "Vendido" : item.status === "draft" ? "Retirado por el propietario" : item.status === "pending" ? "Pendiente" : "Activo si tiene acceso vigente"} · ${Number(item.price).toLocaleString("es-MX")}</p><p>{item.description}</p>
            <div className="admin-images">{item.images?.map((image, index) => <Image key={image.url + index} src={image.url} alt={`${item.title}, foto ${index + 1}`} width={100} height={100} style={{ objectFit: "cover" }} />)}</div>
            <p>{accessDescription(item.publicationExpiresAt, item.approvalPaused)}</p>
            <AuthorizationForm disabled={busy || !detail.user.isActive} label={`Autorizar o renovar ${item.title}`} onSubmit={body => act(`/items/${item.id}/authorize`, body)} onPause={(paused, note) => act(`/items/${item.id}/pause`, { paused, note })} paused={item.approvalPaused} />
          </article>)}
          {!detail.listings.some(item => ["vehicles", "real-estate"].includes(item.category.slug)) && <p>No tiene anuncios de vehículos o inmuebles conservados. El usuario puede enviarlos como pendientes desde Publicar anuncio.</p>}
          <h2>Cupos por categoría</h2><p>Usa esta opción para contratos que permiten varias publicaciones simultáneas. Los anuncios autorizados individualmente no consumen estos cupos.</p>
          {initial.categories.map(category => { const access = detail.accesses.find(row => row.categoryId === category.id); return <article className="admin-section" key={category.id}><h3>{category.name}</h3><p>{access ? `${access.quantity} cupos. ${accessDescription(access.expiresAt, access.paused)}` : "Sin acceso por categoría"}</p><AuthorizationForm key={access?.expiresAt ?? category.id} quantity={access?.quantity ?? 1} disabled={busy || !detail.user.isActive} label={`Guardar acceso de ${category.name}`} onSubmit={body => act(`/users/${detail.user.id}/category-access`, { ...body, categoryId: category.id })} onPause={access ? (paused, note) => act(`/users/${detail.user.id}/category-access/pause`, { categoryId: category.id, paused, note }) : undefined} paused={access?.paused} /></article>; })}
          <h2>Servicio profesional</h2>
          {detail.profile ? <article className="admin-section"><h3>{detail.profile.businessName}</h3><p>{detail.profile.category}</p><p>El perfil del negocio se conserva aunque venza su publicación.</p>{detail.profile.publication ? <><p>{accessDescription(detail.profile.publication.expiresAt, detail.profile.publication.status === "paused")}</p>{detail.profile.publication.status === "draft" && detail.profile.publication.expiresAt && <p>Retirado por el propietario; renovar no lo vuelve a publicar.</p>}<AuthorizationForm disabled={busy || !detail.user.isActive} label="Autorizar o renovar servicio" onSubmit={body => act(`/users/${detail.user.id}/service/authorize`, body)} onPause={(paused, note) => act(`/users/${detail.user.id}/service/pause`, { paused, note })} paused={detail.profile.publication.status === "paused"} /></> : <p>No tiene publicación conservada. El proveedor debe ingresar una nueva desde Mi servicio.</p>}</article> : <form className="admin-section" onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); void act(`/users/${detail.user.id}/service-profile`, { businessName: data.get("businessName"), category: data.get("category"), note: data.get("note") }); }}><fieldset disabled={busy || !detail.user.isActive}><h3>Asignar perfil de negocio</h3><label className="form-label" htmlFor="admin-business">Nombre del negocio</label><input id="admin-business" className="form-input" name="businessName" minLength={2} maxLength={140} required /><label className="form-label" htmlFor="admin-business-category">Categoría del servicio</label><input id="admin-business-category" className="form-input" name="category" minLength={2} maxLength={120} required /><label className="form-label" htmlFor="admin-business-note">Motivo</label><input id="admin-business-note" className="form-input" name="note" minLength={3} maxLength={500} required /><button className="btn btn-primary">Asignar perfil y preparar publicación</button></fieldset></form>}
          <h2>Historial de acciones</h2><p className="form-hint">Últimas 30 acciones. Los importes y referencias se registran manualmente; el panel no procesa cobros.</p><ol className="admin-history">{detail.history.map(entry => <li key={entry.id}><strong>{actionLabel(entry.action)}</strong><p>{entry.actorName ?? "Proceso interno"} · {new Date(entry.createdAt).toLocaleString("es-MX")}</p>{typeof entry.details.note === "string" && <p>{entry.details.note}</p>}{typeof entry.details.expiresAt === "string" && <p>Vencimiento: {new Date(entry.details.expiresAt).toLocaleString("es-MX")}</p>}{typeof entry.details.amountCents === "number" && <p>Importe registrado: ${(entry.details.amountCents / 100).toLocaleString("es-MX")} MXN</p>}{typeof entry.details.paymentReference === "string" && entry.details.paymentReference && <p>Referencia: {entry.details.paymentReference}</p>}</li>)}</ol>
        </>}
      </section>
    </div>
  </div>;
}

function AuthorizationForm({ disabled, quantity, label, onSubmit, onPause, paused = false }: { disabled: boolean; quantity?: number; label: string; onSubmit: (body: ReturnType<typeof receiptPayload> & { quantity?: number }) => Promise<void>; onPause?: (paused: boolean, note: string) => Promise<void>; paused?: boolean }) {
  const form = useRef<HTMLFormElement>(null);
  const [error, setError] = useState("");
  return <form ref={form} onSubmit={event => { event.preventDefault(); try { const body = receiptPayload(event.currentTarget); const data = new FormData(event.currentTarget); setError(""); void onSubmit({ ...body, ...(quantity === undefined ? {} : { quantity: Number(data.get("quantity")) }) }); } catch (err) { setError(err instanceof Error ? err.message : "Datos inválidos."); } }}><fieldset disabled={disabled}>
    <div className="admin-form-grid">
      {quantity !== undefined && <label className="form-label">Cupos simultáneos<input className="form-input" name="quantity" type="number" min={1} max={1000} defaultValue={quantity} required /></label>}
      <label className="form-label">Vencimiento (hora local)<input className="form-input" name="expiresAt" type="datetime-local" required /></label>
      <label className="form-label">Importe recibido (MXN)<input className="form-input" name="amount" type="number" min={0} max={1000000} step="0.01" defaultValue={0} /></label>
      <label className="form-label">Referencia del pago<input className="form-input" name="reference" maxLength={120} /></label>
      <label className="form-label">Motivo o nota<input className="form-input" name="note" minLength={3} maxLength={500} required /></label>
    </div>
    {error && <p role="alert">{error}</p>}
    <div className="admin-inline"><button className="btn btn-primary" type="submit">{disabled ? "Espera…" : label}</button>{onPause && <button className="btn btn-outline" type="button" onClick={() => { const note = String(new FormData(form.current!).get("note") || ""); if (note.trim().length < 3) { setError("Indica el motivo de la pausa o reanudación."); return; } setError(""); void onPause(!paused, note); }}>{paused ? "Reanudar" : "Pausar"}</button>}</div>
  </fieldset></form>;
}

function actionLabel(action: string) {
  const labels: Record<string, string> = { "user.create": "Cuenta registrada", "user.password_link": "Enlace de contraseña solicitado", "item.authorize": "Publicación autorizada o renovada", "item.pause": "Pausa de publicación actualizada", "category.authorize": "Cupos autorizados o renovados", "category.pause": "Pausa de cupos actualizada", "service.profile_create": "Perfil de negocio asignado", "service.authorize": "Servicio autorizado o renovado", "service.pause": "Pausa de servicio actualizada", "publication.purge": "Publicación eliminada al terminar la gracia", "admin.bootstrap": "Acceso administrativo asignado" };
  return labels[action] ?? "Cambio administrativo";
}
