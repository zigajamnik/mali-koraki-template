import { useEffect, useMemo } from "react";
import { ImagePlus } from "lucide-react";

/** Izbira fotografij s predogledom. */
export function PhotoPicker({
  files,
  onChange,
}: {
  files: File[];
  onChange: (files: File[]) => void;
}) {
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => urls.forEach(URL.revokeObjectURL), [urls]);
  return (
    <label className="drop">
      <ImagePlus />
      <span>
        {files.length
          ? "Izbranih fotografij: " + files.length
          : "Dodaj fotografije"}
        <small>Skupaj do 5</small>
      </span>
      <input
        type="file"
        aria-label="Fotografije (skupaj do 5)"
        accept="image/jpeg,image/png,image/webp"
        multiple
        onChange={(e) => onChange(Array.from(e.target.files || []))}
      />
      {!!urls.length && (
        <span className="thumbs">
          {urls.map((url) => (
            <img key={url} src={url} alt="" />
          ))}
        </span>
      )}
    </label>
  );
}
