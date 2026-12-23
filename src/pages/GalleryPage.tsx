import { useEffect } from "react";
import { ChevronLeft, ChevronRight, Images, X } from "lucide-react";
import { fmt, type Item } from "../model";
import { ImageView } from "../components/Photos";

export type GalleryPhoto = { id: string; x: Item; path: string };
export function GalleryPage({
  photos,
  zoom,
}: {
  photos: GalleryPhoto[];
  zoom: (path: string) => void;
}) {
  if (!photos.length)
    return (
      <article className="empty">
        <Images />
        <p>V tem obdobju ni fotografij.</p>
      </article>
    );
  const months = new Map<string, GalleryPhoto[]>();
  for (const photo of photos) {
    const month = photo.x.date.slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), photo]);
  }
  return [...months].map(([month, group]) => (
    <section className="album" key={month}>
      <h2>
        {new Date(month + "-15").toLocaleDateString("sl-SI", {
          month: "long",
          year: "numeric",
        })}
        <small>{group.length}</small>
      </h2>
      <div>
        {group.map((photo) => (
          <figure key={photo.path}>
            <ImageView path={photo.path} open={() => zoom(photo.path)} />
            <figcaption>
              <b>{photo.x.title}</b>
              <small>
                {fmt(photo.x.date)} · {photo.x.author}
              </small>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  ));
}
/** Povečana fotografija s premikanjem z gumbi ali puščicami na tipkovnici. */
export function Lightbox({
  photos,
  photo,
  zoom,
  open,
}: {
  photos: GalleryPhoto[];
  photo: GalleryPhoto;
  zoom: (path: string) => void;
  open: (id: string) => void;
}) {
  const index = photos.indexOf(photo);
  const move = (n: number) =>
    zoom(photos[(index + n + photos.length) % photos.length].path);
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.key == "Escape") zoom("");
      if (e.key == "ArrowLeft") move(-1);
      if (e.key == "ArrowRight") move(1);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  });
  return (
    <div
      className="lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Fotografija"
    >
      <button className="close" aria-label="Zapri" onClick={() => zoom("")}>
        <X />
      </button>
      <ImageView key={photo.path} path={photo.path} open={() => zoom("")} />
      {photos.length > 1 && (
        <>
          <button
            className="prev"
            aria-label="Prejšnja"
            onClick={() => move(-1)}
          >
            <ChevronLeft />
          </button>
          <button
            className="next"
            aria-label="Naslednja"
            onClick={() => move(1)}
          >
            <ChevronRight />
          </button>
        </>
      )}
      <footer>
        <span>
          <b>{photo.x.title}</b>
          <small>
            {fmt(photo.x.date)} · {photo.x.author} · {index + 1}/{photos.length}
          </small>
        </span>
        <button onClick={() => open(photo.id)}>Odpri zapis</button>
      </footer>
    </div>
  );
}
