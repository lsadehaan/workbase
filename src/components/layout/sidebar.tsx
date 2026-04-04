"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface SidebarProps {
  workspaceName: string;
  workspaceSlug: string;
}

const navItems = [
  { label: "Dashboard", href: "" },
  { label: "Projects", href: "/projects" },
  { label: "Knowledgebase", href: "/kb" },
  { label: "Activity", href: "/activity" },
  { label: "Settings", href: "/settings" },
];

export function Sidebar({ workspaceName, workspaceSlug }: SidebarProps) {
  const pathname = usePathname();
  const basePath = `/w/${workspaceSlug}`;

  return (
    <aside className="flex h-screen w-60 flex-col border-r bg-gray-50">
      <div className="border-b p-4">
        <h2 className="truncate text-sm font-semibold">{workspaceName}</h2>
      </div>

      <nav className="flex-1 p-2">
        <ul className="space-y-1">
          {navItems.map((item) => {
            const href = `${basePath}${item.href}`;
            const isActive =
              item.href === ""
                ? pathname === basePath
                : pathname.startsWith(href);

            return (
              <li key={item.href}>
                <Link
                  href={href}
                  className={`block rounded-md px-3 py-2 text-sm ${
                    isActive
                      ? "bg-blue-50 font-medium text-blue-700"
                      : "text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
