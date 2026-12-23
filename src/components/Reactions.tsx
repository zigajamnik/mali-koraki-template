import { useState } from "react";
import { SmilePlus } from "lucide-react";
import { reactionSet, type Item } from "../model";

const names: Record<string, string> = {
  "❤️": "Všeč mi je",
  "👏": "Bravo",
  "🎉": "Praznujmo",
  "😊": "Veselo",
  "💪": "Le tako naprej",
};
export function Reactions({
  item,
  uid,
  react,
}: {
  item: Item;
  uid: string;
  react: (emoji?: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const all = Object.entries(item.reactions ?? {});
  const mine = item.reactions?.[uid]?.emoji;
  const people = (emoji: string) =>
    all
      .filter(([, r]) => r.emoji == emoji)
      .map(([id, r]) => (id == uid ? "ti" : r.name));
  return (
    <div className="reactions">
      {reactionSet
        .filter((emoji, i) => !i || open || people(emoji).length)
        .map((emoji) => (
          <button
            key={emoji}
            type="button"
            aria-label={names[emoji]}
            aria-pressed={mine == emoji}
            title={names[emoji]}
            onClick={() => {
              react(mine == emoji ? undefined : emoji);
              setOpen(false);
            }}
          >
            {emoji} {people(emoji).length || ""}
          </button>
        ))}
      {!open && (
        <button
          type="button"
          aria-label="Izberi drug odziv"
          onClick={() => setOpen(true)}
        >
          <SmilePlus />
        </button>
      )}
      {all.length > 0 && (
        <small>
          {reactionSet
            .filter((emoji) => people(emoji).length)
            .map((emoji) => emoji + " " + people(emoji).join(", "))
            .join(" · ")}
        </small>
      )}
    </div>
  );
}
/** Kratek povzetek odzivov in komentarjev za strnjeno kartico. */
export function SocialSummary({
  item,
  comments,
}: {
  item: Item;
  comments: number;
}) {
  const reactions = Object.values(item.reactions ?? {});
  if (!reactions.length && !comments) return null;
  return (
    <small>
      {reactions.length > 0 &&
        reactionSet
          .filter((emoji) => reactions.some((r) => r.emoji == emoji))
          .join("") +
          " " +
          reactions.length}
      {comments > 0 && " 💬 " + comments}
    </small>
  );
}
