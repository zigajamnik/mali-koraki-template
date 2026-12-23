import { useEffect, useRef, useState } from "react";
import type { Bytes } from "firebase/firestore";
import * as api from "../service";

export function ImageView({ path, open }: { path: string; open: () => void }) {
  const [src, setSrc] = useState(""),
    ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let alive = true,
      url = "";
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        io.disconnect();
        api
          .read<{ data: Bytes }>(path)
          .then((v) => {
            if (alive) {
              url = URL.createObjectURL(
                new Blob([v.data.toUint8Array().slice().buffer], {
                  type: "image/webp",
                }),
              );
              setSrc(url);
            }
          })
          .catch(() => setSrc("!"));
      }
    });
    io.observe(ref.current!);
    return () => {
      alive = false;
      io.disconnect();
      URL.revokeObjectURL(url);
    };
  }, [path]);
  return (
    <button ref={ref} onClick={open}>
      {src && src != "!" ? (
        <img src={src} alt="Fotografija aktivnosti" />
      ) : src ? (
        "Slika ni na voljo"
      ) : (
        "Nalaganje …"
      )}
    </button>
  );
}
export function ReportPhoto({ path }: { path: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let active = true;
    api
      .read<{ data: Bytes }>(path)
      .then((v) => {
        if (active) setSrc("data:image/webp;base64," + v.data.toBase64());
      })
      .catch(() => setSrc("error"));
    return () => {
      active = false;
    };
  }, [path]);
  return src && src != "error" ? (
    <img src={src} alt="Priloga zapisa" />
  ) : (
    <span role="status">{src ? "Napaka slike" : "Nalaganje slike …"}</span>
  );
}
