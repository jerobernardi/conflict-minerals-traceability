"use client";

/**
 * web/src/components/shared/PageHeader.tsx
 *
 * Reusable page-level header used at the top of every content page.
 * Renders a title, optional description, and an optional action slot
 * (e.g. a "Create Material" button).
 * A Shadcn Separator is rendered below the title area.
 */

import { Separator } from "@/components/ui/separator";
import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  description?: string;
  /** Right-aligned slot for page-level action buttons */
  action?: ReactNode;
}

export function PageHeader({ title, description, action }: PageHeaderProps) {
  return (
    <div className="mb-6 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          {description && (
            <p className="text-sm text-muted-foreground leading-relaxed">
              {description}
            </p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <Separator />
    </div>
  );
}
