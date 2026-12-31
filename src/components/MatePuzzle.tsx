import { useState } from "react";
import { Link } from "react-router-dom";

const files = "abcdefgh";
const start: Record<string, string> = { g1: "♔", e1: "♖", f2: "♙", g2: "♙", h2: "♙", g8: "♚", f7: "♟", g7: "♟", h7: "♟" };

/** White to move: the rook mates on e8. */
const MatePuzzle = () => {
  const [move, setMove] = useState<string | null>(null);
  const solved = move === "e8";
  const pieces = { ...start };
  if (solved) { delete pieces.e1; pieces.e8 = "♖"; }

  return (
    <div className="w-full max-w-sm mx-auto">
      <div className="grid grid-cols-8 rounded-lg overflow-hidden ring-4 ring-gold/60 shadow-2xl">
        {Array.from({ length: 64 }, (_, i) => {
          const file = i % 8, rank = 8 - Math.floor(i / 8), sq = files[file] + rank;
          const dark = (file + rank) % 2 === 1;
          return (
            <button key={sq} type="button" onClick={() => sq !== "e1" && setMove(sq)} disabled={solved}
              aria-label={`${sq} ${pieces[sq] ?? "empty"}`}
              className={`aspect-square text-2xl sm:text-3xl leading-none text-[#111] ${dark ? "bg-[#7d94b5]" : "bg-[#eef0f4]"} ${sq === "e1" && !solved ? "ring-4 ring-inset ring-gold" : ""} hover:brightness-110`}>
              {pieces[sq] ? pieces[sq] + "\uFE0E" : ""}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="mt-4 text-center text-primary-foreground">
        {solved ? <>Checkmate! You’re ready. <Link to="/events" className="text-gold underline">Find your tournament</Link></>
          : move ? "Not mate yet. Look at the back row."
          : "Your move: tap the square where the white rook gives checkmate."}
      </p>
    </div>
  );
};

export default MatePuzzle;
