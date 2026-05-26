import { useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Sparkles, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { speak } from "@/lib/tts";

interface ImageWordMatchProps {
  gameData: {
    pairs: { imageUrl: string; word: string }[];
  };
  onComplete: (score: number, total: number) => void;
}

const ImageWordMatch = ({ gameData, onComplete }: ImageWordMatchProps) => {
  const { pairs } = gameData;
  const [shuffledWords] = useState(() =>
    [...pairs].map((p) => p.word).sort(() => Math.random() - 0.5)
  );
  const [assignments, setAssignments] = useState<Record<number, string>>({});
  const [draggedWord, setDraggedWord] = useState<string | null>(null);
  const [selectedWord, setSelectedWord] = useState<string | null>(null);
  const [results, setResults] = useState<Record<number, boolean> | null>(null);
  const [finished, setFinished] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const soundButtonImages = ["/images/sound-orange.png", "/images/sound-blue.png", "/images/sound-purple.png"];

  const assignedWords = new Set(Object.values(assignments));
  const getSoundButtonImage = (word: string) => {
    const idx = shuffledWords.indexOf(word);
    return soundButtonImages[idx % soundButtonImages.length];
  };

  const handleDrop = (imgIdx: number) => {
    if (!draggedWord || results) return;
    setAssignments((prev) => ({ ...prev, [imgIdx]: draggedWord }));
    setDraggedWord(null);
  };

  const handleSlotTap = (imgIdx: number) => {
    if (results) return;
    if (selectedWord) {
      setAssignments((prev) => ({ ...prev, [imgIdx]: selectedWord }));
      setSelectedWord(null);
      return;
    }
    if (assignments[imgIdx]) {
      removeAssignment(imgIdx);
    }
  };

  const removeAssignment = (imgIdx: number) => {
    if (results) return;
    setAssignments((prev) => {
      const copy = { ...prev };
      delete copy[imgIdx];
      return copy;
    });
  };

  const checkAnswers = () => {
    setAttempts((a) => a + 1);
    const res: Record<number, boolean> = {};
    pairs.forEach((p, i) => {
      res[i] = assignments[i] === p.word;
    });
    setResults(res);
    if (Object.values(res).every(Boolean)) {
      setFinished(true);
      setTimeout(() => onComplete(pairs.length, pairs.length), 500);
    }
  };

  const allAssigned = Object.keys(assignments).length === pairs.length;

  return (
    <div className="space-y-6">
      {finished && (
        <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="text-center py-6 space-y-2">
          <p className="font-display text-2xl font-bold text-foreground">Associations parfaites !</p>
          <p className="font-body text-muted-foreground">
            Tu as relié toutes les images aux bons mots
            {attempts > 1 && (
              <span> en <span className="font-semibold text-foreground">{attempts}</span> essais</span>
            )}
            .
          </p>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-3 py-1">
            <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
            <span className="font-body text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Bravo !
            </span>
          </div>
        </motion.div>
      )}

      {results && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${
            Object.values(results).every(Boolean)
              ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              : "border-amber-400/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
          }`}
        >
          {Object.values(results).every(Boolean) ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
          <span className="font-body text-sm font-semibold">
            {Object.values(results).every(Boolean) ? "Parfait !" : "Vérifie les cases en rouge."}
          </span>
        </motion.div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {pairs.map((pair, i) => (
          <div key={i} className="space-y-2 rounded-2xl border border-border bg-card/70 p-2 shadow-sm">
            <div className="rounded-xl overflow-hidden border border-border aspect-square">
              <img src={pair.imageUrl} alt="" className="w-full h-full object-cover" />
            </div>
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(i)}
              onClick={() => handleSlotTap(i)}
              className={`min-h-[44px] rounded-xl border-2 border-dashed p-2 text-center text-sm md:text-base font-body cursor-pointer transition-colors ${
                results
                  ? results[i]
                    ? "border-emerald-400 bg-emerald-500/10"
                    : "border-destructive/70 bg-destructive/10"
                  : assignments[i]
                  ? "border-primary/50 bg-primary/10"
                  : "border-border bg-background/50"
              }`}
            >
              {assignments[i] ? (
                <img
                  src={getSoundButtonImage(assignments[i])}
                  alt=""
                  className="mx-auto h-12 w-16 object-contain"
                />
              ) : (
                <span className="text-muted-foreground text-xs">
                  {selectedWord ? "Appuie pour deposer" : "Glisser ici"}
                </span>
              )}
              {results && results[i] && <CheckCircle2 className="inline w-4 h-4 ml-1 text-emerald" />}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        {shuffledWords.map((word) => {
          const used = assignedWords.has(word);
          const isSelected = selectedWord === word;
          return (
            <motion.div
              key={word}
              draggable={!used && !results}
              onDragStart={() => setDraggedWord(word)}
              onDragEnd={() => setDraggedWord(null)}
              onTouchStart={() => {
                if (used || results) return;
                setSelectedWord((prev) => (prev === word ? null : word));
              }}
              onClick={() => {
                if (used || results) return;
                setSelectedWord((prev) => (prev === word ? null : word));
              }}
              whileTap={{ scale: 0.95 }}
              className={`flex h-22 w-28 items-center justify-center rounded-xl border transition-all ${
                used
                  ? "opacity-30 cursor-default"
                  : isSelected
                  ? "border-primary bg-primary/20 ring-2 ring-primary/40"
                  : "border-primary/40 bg-primary/10 hover:bg-primary/15 hover:border-primary/60 cursor-pointer md:cursor-grab"
              }`}
              title={word}
              aria-label={`Ecouter ${word}`}
            >
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); speak(word); }}
                className="flex h-full w-full items-center justify-center rounded-lg"
              >
                <img
                  src={getSoundButtonImage(word)}
                  alt=""
                  className="h-10 w-14 object-contain"
                />
              </button>
            </motion.div>
          );
        })}
      </div>

      {!finished && (
        <Button onClick={checkAnswers} disabled={!allAssigned} className="w-full md:w-auto min-h-[44px] font-body text-base rounded-xl px-6 shadow-sm">
          Vérifier
        </Button>
      )}
    </div>
  );
};

export default ImageWordMatch;
