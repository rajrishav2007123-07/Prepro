"use client";
import { useEffect, useState } from "react";
import { db } from "@/lib/db";

export default function Files({ batch, onBack }) {
  const [items, setItems] = useState([]);
  const [folder, setFolder] = useState(null);
  const [file, setFile] = useState(null);

  async function load() {
    const all = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from("content").select("*").eq("batch_id", batch.id)
        .order("order_index").order("id").range(from, from + 999);
      if (error) return alert(error.message);
      all.push(...data);
      if (data.length < 1000) break;
    }
    setItems(all);
  }
  useEffect(() => { load(); }, []);

  const kids = (id) => items.filter((i) => i.parent_id === id);
  const run = async (query) => {
    const { error } = await query;
    if (error) alert(error.message);
    await load();
    return !error;
  };
  const add = (row) => run(db.from("content").insert({
    batch_id: batch.id, parent_id: folder,
    order_index: Math.max(-1, ...kids(folder).map((i) => i.order_index)) + 1, ...row,
  }));

  const newFolder = () => {
    const name = prompt("Folder name")?.trim();
    if (name) add({ type: "folder", name });
  };
  const rename = (i) => {
    const name = prompt("New name", i.name)?.trim();
    if (name) run(db.from("content").update({ name }).eq("id", i.id));
  };
  const remove = (i) => {
    if (confirm(`Delete "${i.name}"${i.type === "folder" ? " and everything inside it" : ""}?`))
      run(db.from("content").delete().eq("id", i.id));
  };
  async function move(index, step) {
    const list = [...kids(folder)];
    [list[index], list[index + step]] = [list[index + step], list[index]];
    const results = await Promise.all(list.map((i, n) => db.from("content").update({ order_index: n }).eq("id", i.id)));
    const failed = results.find((r) => r.error);
    if (failed) alert(failed.error.message);
    load();
  }
  async function saveFile(e) {
    e.preventDefault();
    if (!/^https?:\/\//i.test(file.url)) return alert("Link must start with https://");
    const ok = file.id
      ? await run(db.from("content").update({ name: file.name, url: file.url, file_type: file.file_type }).eq("id", file.id))
      : await add({ type: "file", ...file });
    if (ok) setFile(null);
  }

  const tree = (parent, depth) =>
    kids(parent).filter((i) => i.type === "folder").map((i) => (
      <div key={i.id} style={{ padding: 0 }}>
        <div className={folder === i.id ? "on" : ""} style={{ paddingLeft: depth * 14 + 6 }} onClick={() => setFolder(i.id)}>📁 {i.name}</div>
        {tree(i.id, depth + 1)}
      </div>
    ));
  const list = kids(folder);

  return (
    <>
      <div className="crumbs"><a onClick={onBack}>All batches</a></div>
      <h1>{batch.name}</h1>
      <div className="split">
        <aside className="tree">
          <div className={folder ? "" : "on"} onClick={() => setFolder(null)}>Root</div>
          {tree(null, 1)}
        </aside>
        <section>
          <div className="bar">
            <button onClick={newFolder}>New folder</button>
            <button className="ghost" onClick={() => setFile({ name: "", url: "", file_type: "pdf" })}>Add file</button>
          </div>
          {file && (
            <form onSubmit={saveFile}>
              <input placeholder="Name" value={file.name} required onChange={(e) => setFile({ ...file, name: e.target.value })} />
              <input placeholder="Paste link" value={file.url} required onChange={(e) => setFile({ ...file, url: e.target.value.trim() })} />
              <select value={file.file_type} onChange={(e) => setFile({ ...file, file_type: e.target.value })}>
                <option value="pdf">PDF</option><option value="video">Video</option><option value="link">Link</option>
              </select>
              <div className="bar"><button>Save file</button><button type="button" className="ghost" onClick={() => setFile(null)}>Cancel</button></div>
            </form>
          )}
          {!list.length && <p className="note">This folder is empty. Add a folder or a file.</p>}
          {list.map((i, n) => (
            <div className="row" key={i.id}>
              <span className="ico">{i.type === "folder" ? "📁" : i.file_type.toUpperCase()}</span>
              <span className="name" onClick={() => (i.type === "folder" ? setFolder(i.id) : window.open(i.url, "_blank", "noopener"))}>{i.name}</span>
              <button className="sm ghost" aria-label="Move up" disabled={!n} onClick={() => move(n, -1)}>↑</button>
              <button className="sm ghost" aria-label="Move down" disabled={n === list.length - 1} onClick={() => move(n, 1)}>↓</button>
              {i.type === "file" && <button className="sm ghost" onClick={() => setFile({ id: i.id, name: i.name, url: i.url, file_type: i.file_type })}>Edit link</button>}
              <button className="sm ghost" onClick={() => rename(i)}>Rename</button>
              <button className="sm ghost" onClick={() => remove(i)}>Delete</button>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
