"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { WorkspaceRole } from "@prisma/client";

interface Member {
  userId: string;
  name: string | null;
  email: string;
  avatarUrl: string | null;
  role: WorkspaceRole;
}

interface WorkspaceSettingsProps {
  workspace: { id: string; name: string; slug: string };
  members: Member[];
  currentUserId: string;
  currentUserRole: WorkspaceRole;
}

export function WorkspaceSettings({
  workspace,
  members,
  currentUserId,
  currentUserRole,
}: WorkspaceSettingsProps) {
  const router = useRouter();
  const [name, setName] = useState(workspace.name);
  const [saving, setSaving] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>(
    WorkspaceRole.MEMBER,
  );
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canManage =
    currentUserRole === WorkspaceRole.OWNER ||
    currentUserRole === WorkspaceRole.ADMIN;

  async function handleUpdateName(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const res = await fetch(`/api/workspaces/${workspace.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });

    setSaving(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Failed to update");
      return;
    }

    router.refresh();
  }

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviting(true);
    setError(null);

    const res = await fetch(`/api/workspaces/${workspace.id}/invite`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: inviteEmail, role: inviteRole }),
    });

    setInviting(false);
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Failed to invite");
      return;
    }

    setInviteEmail("");
    router.refresh();
  }

  async function handleRemoveMember(userId: string) {
    const res = await fetch(
      `/api/workspaces/${workspace.id}/members/${userId}`,
      { method: "DELETE" },
    );

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Failed to remove member");
      return;
    }

    router.refresh();
  }

  async function handleChangeRole(userId: string, role: WorkspaceRole) {
    const res = await fetch(
      `/api/workspaces/${workspace.id}/members/${userId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      },
    );

    if (!res.ok) {
      const data = await res.json();
      setError(data.error || "Failed to change role");
      return;
    }

    router.refresh();
  }

  return (
    <div className="mt-6 space-y-8">
      {error && (
        <div className="rounded-md bg-red-50 p-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Workspace Name */}
      <section>
        <h2 className="text-lg font-semibold">General</h2>
        <form onSubmit={handleUpdateName} className="mt-3 flex gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!canManage}
            className="flex-1 rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
          />
          {canManage && (
            <button
              type="submit"
              disabled={saving || name === workspace.name}
              className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          )}
        </form>
      </section>

      {/* Members */}
      <section>
        <h2 className="text-lg font-semibold">Members</h2>
        <ul className="mt-3 divide-y rounded-md border">
          {members.map((member) => (
            <li
              key={member.userId}
              className="flex items-center justify-between px-4 py-3"
            >
              <div>
                <p className="text-sm font-medium">
                  {member.name || member.email}
                  {member.userId === currentUserId && (
                    <span className="ml-2 text-xs text-gray-400">(you)</span>
                  )}
                </p>
                <p className="text-xs text-gray-500">{member.email}</p>
              </div>
              <div className="flex items-center gap-2">
                {canManage &&
                member.role !== WorkspaceRole.OWNER &&
                member.userId !== currentUserId ? (
                  <>
                    <select
                      value={member.role}
                      onChange={(e) =>
                        handleChangeRole(
                          member.userId,
                          e.target.value as WorkspaceRole,
                        )
                      }
                      className="rounded border px-2 py-1 text-xs"
                    >
                      <option value={WorkspaceRole.ADMIN}>Admin</option>
                      <option value={WorkspaceRole.MEMBER}>Member</option>
                      <option value={WorkspaceRole.GUEST}>Guest</option>
                    </select>
                    <button
                      onClick={() => handleRemoveMember(member.userId)}
                      className="rounded px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  </>
                ) : (
                  <span className="rounded bg-gray-100 px-2 py-1 text-xs font-medium text-gray-600">
                    {member.role}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Invite */}
      {canManage && (
        <section>
          <h2 className="text-lg font-semibold">Invite Member</h2>
          <form onSubmit={handleInvite} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="email"
              placeholder="email@example.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              required
              className="min-w-0 flex-1 rounded-md border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="flex gap-2">
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as WorkspaceRole)}
                className="flex-1 rounded-md border px-2 py-2 text-sm sm:flex-none"
              >
                <option value={WorkspaceRole.ADMIN}>Admin</option>
                <option value={WorkspaceRole.MEMBER}>Member</option>
                <option value={WorkspaceRole.GUEST}>Guest</option>
              </select>
              <button
                type="submit"
                disabled={inviting}
                className="whitespace-nowrap rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {inviting ? "Inviting..." : "Invite"}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
