"use client";

import { useCallback, useEffect, useState } from "react";

interface CommentItem {
  id: string;
  content: unknown;
  author: {
    id: string;
    name: string | null;
    email: string;
    avatarUrl: string | null;
  };
  createdAt: string;
  updatedAt: string;
  edited: boolean;
}

interface CommentSectionProps {
  taskId: string;
  currentUserId: string;
  isAdmin: boolean;
}

export function CommentSection({
  taskId,
  currentUserId,
  isAdmin,
}: CommentSectionProps) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [newComment, setNewComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");

  const fetchComments = useCallback(async () => {
    const res = await fetch(`/api/tasks/${taskId}/comments`);
    if (res.ok) {
      setComments(await res.json());
    }
    setLoading(false);
  }, [taskId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/tasks/${taskId}/comments`);
      if (cancelled || !res.ok) return;
      setComments(await res.json());
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [taskId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!newComment.trim()) return;
    setSubmitting(true);

    const res = await fetch(`/api/tasks/${taskId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: newComment.trim() }),
    });

    if (res.ok) {
      setNewComment("");
      await fetchComments();
    }
    setSubmitting(false);
  }

  async function handleEdit(commentId: string) {
    if (!editContent.trim()) return;

    const res = await fetch(`/api/comments/${commentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: editContent.trim() }),
    });

    if (res.ok) {
      setEditingId(null);
      setEditContent("");
      await fetchComments();
    }
  }

  async function handleDelete(commentId: string) {
    const res = await fetch(`/api/comments/${commentId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await fetchComments();
    }
  }

  function startEditing(comment: CommentItem) {
    setEditingId(comment.id);
    setEditContent(
      typeof comment.content === "string"
        ? comment.content
        : JSON.stringify(comment.content),
    );
  }

  if (loading) {
    return <p className="text-xs text-gray-400">Loading comments...</p>;
  }

  return (
    <div>
      <h3 className="mb-3 text-xs font-medium text-gray-500">
        Comments ({comments.length})
      </h3>

      {/* Comment list */}
      <div className="space-y-3">
        {comments.map((comment) => {
          const isAuthor = comment.author.id === currentUserId;
          const canDelete = isAuthor || isAdmin;
          const displayContent =
            typeof comment.content === "string"
              ? comment.content
              : JSON.stringify(comment.content);

          return (
            <div key={comment.id} className="rounded border p-3">
              {/* Header */}
              <div className="mb-1.5 flex items-center gap-2">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-[10px] font-medium text-blue-700">
                  {(
                    comment.author.name ?? comment.author.email
                  )[0].toUpperCase()}
                </div>
                <span className="text-sm font-medium text-gray-700">
                  {comment.author.name ?? comment.author.email}
                </span>
                <span className="text-xs text-gray-400">
                  {new Date(comment.createdAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
                {comment.edited && (
                  <span className="text-xs text-gray-400">(edited)</span>
                )}
              </div>

              {/* Body */}
              {editingId === comment.id ? (
                <div className="space-y-2">
                  <textarea
                    className="w-full rounded border px-2 py-1 text-sm focus:border-blue-400 focus:outline-none"
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    rows={3}
                    autoFocus
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleEdit(comment.id)}
                      className="rounded bg-blue-600 px-2 py-1 text-xs text-white hover:bg-blue-700"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => {
                        setEditingId(null);
                        setEditContent("");
                      }}
                      className="rounded px-2 py-1 text-xs text-gray-500 hover:bg-gray-100"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <p className="whitespace-pre-wrap text-sm text-gray-600">
                  {displayContent}
                </p>
              )}

              {/* Actions */}
              {editingId !== comment.id && (isAuthor || canDelete) && (
                <div className="mt-1.5 flex gap-2">
                  {isAuthor && (
                    <button
                      onClick={() => startEditing(comment)}
                      className="text-xs text-gray-400 hover:text-gray-600"
                    >
                      Edit
                    </button>
                  )}
                  {canDelete && (
                    <button
                      onClick={() => handleDelete(comment.id)}
                      className="text-xs text-gray-400 hover:text-red-500"
                    >
                      Delete
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* New comment form */}
      <form onSubmit={handleSubmit} className="mt-3">
        <textarea
          placeholder="Write a comment..."
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          className="w-full rounded border px-3 py-2 text-sm focus:border-blue-400 focus:outline-none"
          rows={2}
        />
        <button
          type="submit"
          disabled={submitting || !newComment.trim()}
          className="mt-1 rounded bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {submitting ? "Posting..." : "Comment"}
        </button>
      </form>
    </div>
  );
}
