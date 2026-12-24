"use client";
import { useEffect, useState } from "react";
import { db } from "@/lib/db";
import Files from "./Files";

const EMPTY = { name: "", tag: "", description: "", thumbnail_url: "", is_active: true };

export default function Admin() {
  const [session, setSession] = useState(null);
  const [batches, setBatches] = useState([]);
  const [form, setForm] = useState(null);
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    db.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = db.auth.onAuthStateChange((_, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const load = async () => {
    const { data, error } = await db.from("batches").select("*").order("created_at", { ascending: false });
    error ? alert(error.message) : setBatches(data);
  };
  useEffect(() => { if (session) load(); }, [session?.user.id]);

  async function login(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    const { error } = await db.auth.signInWithPassword({ email: f.get("email"), password: f.get("password") });
    if (error) alert(error.message);
  }

  async function upload(file) {
    if (!file) return;
    setBusy(true);
    const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[file.type];
    if (!ext || file.size > 4e6) {
      setBusy(false);
      return alert("Use a JPG, PNG or WebP under 4 MB");
    }
    const key = `${crypto.randomUUID()}.${ext}`;
    const bucket = db.storage.from("thumbnails");
    const { error } = await bucket.upload(key, file, { contentType: file.type });
    setBusy(false);
    if (error) return alert(error.message);
    setForm((f) => ({ ...f, thumbnail_url: bucket.getPublicUrl(key).data.publicUrl }));
  }

  async function save(e) {
    e.preventDefault();
    const { id, created_at, updated_at, ...row } = form;
    row.updated_at = new Date().toISOString();
    if (!id) row.slug = (row.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "batch") + "-" + Date.now().toString(36);
    const { error } = id ? await db.from("batches").update(row).eq("id", id) : await db.from("batches").insert(row);
    if (error) return alert(error.message);
    setForm(null);
    load();
  }

  async function remove(b) {
    if (!confirm(`Delete "${b.name}" and all its content?`)) return;
    const { error } = await db.from("batches").delete().eq("id", b.id);
    error ? alert(error.message) : load();
  }

  if (!session)
    return (
      <form onSubmit={login} style={{ maxWidth: 360, margin: "40px auto" }}>
        <h1>Admin login</h1>
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" placeholder="Password" required />
        <button>Log in</button>
      </form>
    );

  if (open) return <Files batch={open} onBack={() => setOpen(null)} />;

  const field = (key) => ({ value: form[key] || "", onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  if (form)
    return (
      <form onSubmit={save} style={{ maxWidth: 640 }}>
        <h1>{form.id ? "Edit batch" : "New batch"}</h1>
        <input {...field("name")} placeholder="Batch name" required />
        <input {...field("tag")} placeholder="Tag, e.g. Ongoing or ₹999" />
        <textarea {...field("description")} rows={8} placeholder="Description" />
        {form.thumbnail_url && <img className="thumb" src={form.thumbnail_url} alt="" />}
        <label>Thumbnail<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => upload(e.target.files[0])} /></label>
        <label><input type="checkbox" style={{ width: "auto", marginRight: 8 }} checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />Visible to students</label>
        <div className="bar">
          <button disabled={busy}>{busy ? "Uploading…" : "Save batch"}</button>
          <button type="button" className="ghost" onClick={() => setForm(null)}>Cancel</button>
        </div>
      </form>
    );

  return (
    <>
      <div className="bar">
        <button onClick={() => setForm(EMPTY)}>New batch</button>
        <button className="ghost" onClick={() => db.auth.signOut()}>Log out</button>
      </div>
      {batches.map((b) => (
        <div className="row" key={b.id}>
          <span className="name" onClick={() => setOpen(b)}>{b.name} {!b.is_active && <span className="tag">Hidden</span>}</span>
          <button className="sm" onClick={() => setOpen(b)}>Content</button>
          <button className="sm ghost" onClick={() => setForm(b)}>Edit</button>
          <button className="sm ghost" onClick={() => remove(b)}>Delete</button>
        </div>
      ))}
    </>
  );
}
