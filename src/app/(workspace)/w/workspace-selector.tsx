"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";

interface Workspace {
  id: string;
  name: string;
  slug: string;
  role: string;
  projectCount: number;
}

interface WorkspaceSelectorProps {
  workspaces: Workspace[];
  userName: string;
}

export function WorkspaceSelector({ workspaces, userName }: WorkspaceSelectorProps) {
  const router = useRouter();
  const [showCreate, setShowCreate] = useState(workspaces.length === 0);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setCreating(true);

    const res = await fetch("/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });

    if (!res.ok) {
      try {
        const data = await res.json();
        setError(data.error ?? "Failed to create workspace");
      } catch {
        setError("Failed to create workspace");
      }
      setCreating(false);
      return;
    }

    const workspace = await res.json();
    router.push(`/w/${workspace.slug}`);
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Welcome, {userName}</h1>
          <p className="mt-1 text-sm text-gray-500">
            {workspaces.length > 0
              ? "Select a workspace or create a new one"
              : "Create your first workspace to get started"}
          </p>
        </div>

        {workspaces.length > 0 && (
          <div className="space-y-2">
            {workspaces.map((ws) => (
              <Link
                key={ws.id}
                href={`/w/${ws.slug}`}
                className="flex items-center justify-between rounded-lg border p-4 transition hover:border-blue-300 hover:shadow-sm"
              >
                <div>
                  <h2 className="font-semibold">{ws.name}</h2>
                  <p className="text-sm text-gray-500">
                    {ws.projectCount} project{ws.projectCount !== 1 ? "s" : ""} &middot; {ws.role.toLowerCase()}
                  </p>
                </div>
                <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            ))}
          </div>
        )}

        {showCreate ? (
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <label htmlFor="ws-name" className="text-sm font-medium">
                Workspace name
              </label>
              <input
                id="ws-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="My Workspace"
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                autoFocus
              />
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={creating || !name.trim()}
                className="flex-1 rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {creating ? "Creating..." : "Create Workspace"}
              </button>
              {workspaces.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-md border px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        ) : (
          <button
            onClick={() => setShowCreate(true)}
            className="w-full rounded-md border border-dashed border-gray-300 px-3 py-3 text-sm text-gray-600 hover:border-blue-300 hover:text-blue-600"
          >
            + Create new workspace
          </button>
        )}

        <div className="text-center">
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="text-sm text-gray-500 hover:text-gray-700"
          >
            Sign out
          </button>
        </div>
      </div>
    </main>
  );
}
