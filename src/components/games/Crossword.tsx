import { useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Volume2, Sparkles, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { speak } from "@/lib/tts";

interface CrosswordProps {
  gameData: {
    words: { word: string; clue: string }[];
  };
  onComplete: (score: number, total: number) => void;
}

const Crossword = ({ gameData, onComplete }: CrosswordProps) => {
  const { words } = gameData;
  const [letterPools, setLetterPools] = useState<Record<number, Array<{ id: string; char: string }>>>(() =>
    Object.fromEntries(
      words.map((entry, i) => {
        const chars = entry.word
          .toUpperCase()
          .split("")
          .map((char, ci) => ({ id: `${i}-${ci}-${char}`, char }))
          .sort(() => Math.random() - 0.5);
        return [i, chars];
      })
    )
  );
  const [placements, setPlacements] = useState<Record<number, Array<{ id: string; char: string }>>>(
    Object.fromEntries(words.map((_, i) => [i, []]))
  );
  const [results, setResults] = useState<Record<number, boolean> | null>(null);
  const [finished, setFinished] = useState(false);
  const [attempts, setAttempts] = useState(0);

  const placeLetter = (wordIndex: number, tileId: string) => {
    if (results?.[wordIndex]) return;
    const targetLength = words[wordIndex]?.word.length ?? 0;
    const currentPlaced = placements[wordIndex] ?? [];
    if (currentPlaced.length >= targetLength) return;

    const tile = (letterPools[wordIndex] ?? []).find((item) => item.id === tileId);
    if (!tile) return;

    setLetterPools((prev) => ({
      ...prev,
      [wordIndex]: (prev[wordIndex] ?? []).filter((item) => item.id !== tileId),
    }));
    setPlacements((prev) => ({
      ...prev,
      [wordIndex]: [...(prev[wordIndex] ?? []), tile],
    }));
    setResults(null);
  };

  const removePlacedLetter = (wordIndex: number, tilePosition: number) => {
    if (results?.[wordIndex]) return;
    const current = placements[wordIndex] ?? [];
    const tile = current[tilePosition];
    if (!tile) return;

    setPlacements((prev) => ({
      ...prev,
      [wordIndex]: (prev[wordIndex] ?? []).filter((_, idx) => idx !== tilePosition),
    }));
    setLetterPools((prev) => ({
      ...prev,
      [wordIndex]: [...(prev[wordIndex] ?? []), tile],
    }));
    setResults(null);
  };

  const checkAnswers = () => {
    setAttempts((a) => a + 1);
    const res: Record<number, boolean> = {};
    words.forEach((w, i) => {
      const candidate = (placements[i] ?? []).map((letter) => letter.char).join("");
      const correct = candidate.trim().toLowerCase() === w.word.toLowerCase();
      res[i] = correct;
      if (correct) speak(w.word);
    });
    setResults(res);
    if (Object.values(res).every(Boolean)) {
      setFinished(true);
      setTimeout(() => onComplete(words.length, words.length), 500);
    }
  };

  if (finished) {
    const score = results ? Object.values(results).filter(Boolean).length : words.length;
    return (
      <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="py-10 text-center space-y-4">
        <div className="text-6xl">🧩</div>
        <p className="font-display text-2xl font-bold text-foreground">Mots trouvés !</p>
        <p className="font-body text-muted-foreground">
          <span className="font-semibold text-foreground">{score}</span> / {words.length} réponses correctes
          {attempts > 1 && (
            <span> en <span className="font-semibold text-foreground">{attempts}</span> essais</span>
          )}
        </p>
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-4 py-1.5">
          <Sparkles className="w-4 h-4 text-emerald-500" />
          <span className="font-body text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            Super vocabulaire !
          </span>
        </div>
      </motion.div>
    );
  }

  const correctCount = results ? Object.values(results).filter(Boolean).length : 0;

  return (
    <div className="space-y-5 max-w-2xl">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="font-body text-sm text-muted-foreground">
          Lis l'indice, puis compose le mot avec les lettres proposées.
        </p>
        <div className="rounded-full border border-border bg-card px-3 py-1">
          <span className="font-body text-xs text-muted-foreground">
            {correctCount}/{words.length} corrects
          </span>
        </div>
      </div>

      {results && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${
            correctCount === words.length
              ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              : "border-amber-400/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
          }`}
        >
          {correctCount === words.length ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
          <span className="font-body text-sm font-semibold">
            {correctCount === words.length ? "Parfait !" : "Continue, tu y es presque."}
          </span>
        </motion.div>
      )}

      {words.map((w, i) => (
        <div key={i} className="space-y-2 rounded-2xl border border-border bg-card/80 p-4 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 font-display text-sm font-bold text-primary">
              {i + 1}
            </span>
            <p className="font-body text-sm text-foreground">{w.clue}</p>
            <span className="text-xs text-muted-foreground">({w.word.length} lettres)</span>
          </div>
          <div className="overflow-x-auto">
            <div className="flex items-center gap-2 min-w-max">
            <div className="flex gap-1">
              {w.word.split("").map((_, ci) => (
                <div
                  key={ci}
                  className={`w-8 h-8 min-h-[44px] min-w-[44px] rounded-lg border-2 flex items-center justify-center font-body font-bold text-sm uppercase transition-colors ${
                    results
                      ? results[i]
                        ? "border-emerald-400 bg-emerald-500/10 text-emerald-600"
                        : "border-destructive/70 bg-destructive/10"
                      : "border-border bg-background/60"
                  }`}
                  onClick={() => removePlacedLetter(i, ci)}
                >
                  {placements[i]?.[ci]?.char || ""}
                </div>
              ))}
            </div>
            {results && results[i] && (
              <button
                type="button"
                onClick={() => speak(w.word)}
                className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-500/10 hover:bg-emerald-500/20"
              >
                <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
              </button>
            )}
            {results && results[i] && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {(letterPools[i] ?? []).map((tile) => (
              <button
                key={tile.id}
                type="button"
                onClick={() => placeLetter(i, tile.id)}
                disabled={Boolean(results?.[i])}
                className="flex h-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-primary/35 bg-primary/10 px-2 font-body text-sm font-semibold text-primary transition hover:bg-primary/15 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {tile.char}
              </button>
            ))}
          </div>
        </div>
      ))}

      <Button onClick={checkAnswers} className="w-full md:w-auto min-h-[44px] font-body text-base rounded-xl px-6 shadow-sm">
        Vérifier
      </Button>
    </div>
  );
};

export default Crossword;
