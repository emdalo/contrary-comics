import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AdminPage } from "@/components/admin/admin-page";
import { ComicForm } from "@/components/admin/comic-form";
import { EMPTY_COMIC } from "@/lib/comics/model";

export const Route = createFileRoute("/admin_/comics/new")({ component: NewComicPage });

function NewComicPage() {
  const navigate = useNavigate();
  const [count, setCount] = useState(0);
  return (
    <AdminPage title="Add comic">
      {count > 0 && (
        <p role="status" className="mt-3 text-sm text-teal">
          Saved. {count} added in this session.
        </p>
      )}
      <ComicForm
        key={count}
        initial={EMPTY_COMIC}
        onSaved={(_, addAnother) => {
          if (addAnother) {
            setCount((c) => c + 1);
            window.scrollTo(0, 0);
          } else void navigate({ to: "/admin/comics" });
        }}
      />
    </AdminPage>
  );
}
