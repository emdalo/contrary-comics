import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AdminPage } from "@/components/admin/admin-page";
import { ComicForm } from "@/components/admin/comic-form";
import { Button } from "@/components/ui/button";
import { deleteComic, getComic } from "@/lib/comics/api";
import type { Comic } from "@/lib/comics/model";

export const Route = createFileRoute("/admin_/comics/$id")({ component: EditComicPage });

function EditComicPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [comic, setComic] = useState<Comic | null | "loading">("loading");
  const back = () => void navigate({ to: "/admin/comics" });

  return (
    <AdminPage title="Edit comic">
      <Loader id={id} onLoaded={setComic} />
      {comic === "loading" && <p className="mt-6 text-muted">Loading…</p>}
      {comic === null && <p className="mt-6 text-muted">This comic no longer exists.</p>}
      {comic && comic !== "loading" && comic.id === id && (
        <>
          <ComicForm key={comic.id} id={comic.id} initial={comic} onSaved={back} />
          <Button
            variant="ghost"
            className="mt-10 text-danger"
            onClick={async () => {
              if (!window.confirm(`Delete "${comic.title}"? This cannot be undone.`)) return;
              await deleteComic({ data: { id: comic.id } });
              back();
            }}
          >
            Delete this comic
          </Button>
        </>
      )}
    </AdminPage>
  );
}

/** Runs only once the admin frame is shown. */
function Loader({ id, onLoaded }: { id: string; onLoaded: (comic: Comic | null) => void }) {
  useEffect(() => {
    getComic({ data: { id } })
      .then(onLoaded)
      .catch(() => onLoaded(null));
  }, [id, onLoaded]);
  return null;
}
