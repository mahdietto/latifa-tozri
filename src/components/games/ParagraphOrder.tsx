import { useEffect, useState } from "react";
import { motion, AnimatePresence, Reorder } from "framer-motion";
import { Volume2, CheckCircle2, XCircle, ArrowUp, ArrowDown, Sparkles, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { speak } from "@/lib/tts";

interface ParagraphOrderProps {
  gameData: {
    paragraph: string;
    sentences: string[];
  };
  onComplete: (score: number, total: number) => void;
}

const ParagraphOrder = ({ gameData, onComplete }: ParagraphOrderProps) => {
  const { sentences } = gameData;
  const [shuffled, setShuffled]   = useState<string[]>([]);
  const [results,  setResults]    = useState<boolean[] | null>(null);
  const [finished, setFinished]   = useState(false);
  const [attempts, setAttempts]   = useState(0);
  const [speaking, setSpeaking]   = useState<string | null>(null);

  useEffect(() => {
    setShuffled([...sentences].sort(() => Math.random() - 0.5));
    setResults(null);
    setFinished(false);
  }, [sentences]);

  const moveUp = (idx: number) => {
    if (idx === 0 || results) return;
    setShuffled((prev) => {
      const arr = [...prev];
      [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
      return arr;
    });
  };

  const moveDown = (idx: number) => {
    if (idx === shuffled.length - 1 || results) return;
    setShuffled((prev) => {
      const arr = [...prev];
      [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
      return arr;
    });
  };

  const handleSpeak = (text: string) => {
    setSpeaking(text);
    speak(text, { onEnd: () => setSpeaking(null) });
  };

  const checkOrder = () => {
    const res = shuffled.map((s, i) => s === sentences[i]);
    setResults(res);
    setAttempts((a) => a + 1);
    if (res.every(Boolean)) {
      setFinished(true);
      setTimeout(() => onComplete(sentences.length, sentences.length), 600);
    }
  };

  const retry = () => {
    setResults(null);
  };

  const correctCount = results ? results.filter(Boolean).length : 0;

  if (finished) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="py-12 text-center space-y-5"
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.1 }}
          className="text-6xl"
        >
          📖
        </motion.div>
        <div>
          <p className="font-display text-2xl font-bold text-foreground">Histoire reconstituée !</p>
          <p className="font-body text-muted-foreground mt-1">
            Tu as remis les événements dans le bon ordre
            {attempts > 1 && (
              <span> en <span className="font-semibold text-foreground">{attempts} essais</span></span>
            )}
            .
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/10 px-5 py-2">
          <Sparkles className="w-4 h-4 text-emerald-500" />
          <span className="font-body text-sm font-semibold text-emerald-600 dark:text-emerald-400">
            {sentences.length} phrases dans l'ordre !
          </span>
        </div>

        {/* Final ordered list */}
        <div className="mt-4 space-y-2 text-left max-w-xl mx-auto">
          {sentences.map((sentence, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.08 }}
              className="flex items-start gap-3 rounded-xl border border-emerald-400/30 bg-emerald-500/8 px-4 py-3"
            >
              <span className="shrink-0 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white font-display font-bold text-xs">
                {i + 1}
              </span>
              <p className="font-body text-sm text-foreground leading-relaxed">{sentence}</p>
            </motion.div>
          ))}
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-5 max-w-2xl">

      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <p className="font-body text-sm text-muted-foreground">
            Remets les phrases dans le bon ordre en utilisant les flèches.
          </p>
        </div>
        {attempts > 0 && results && (
          <div className="flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1">
            <span className="font-body text-xs text-muted-foreground">
              {correctCount}/{sentences.length} correctes
            </span>
          </div>
        )}
      </div>

      {/* Progress dots */}
      {results && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className={`flex items-center gap-3 rounded-xl border p-4 ${
            results.every(Boolean)
              ? "bg-emerald-500/10 border-emerald-400/40"
              : "bg-amber-500/10 border-amber-400/40"
          }`}
        >
          {results.every(Boolean) ? (
            <Sparkles className="w-5 h-5 shrink-0 text-emerald-500" />
          ) : (
            <XCircle className="w-5 h-5 shrink-0 text-amber-500" />
          )}
          <p className="font-body text-sm font-semibold">
            {results.every(Boolean)
              ? "Parfait ! Toutes les phrases sont dans le bon ordre."
              : `${correctCount} phrase${correctCount > 1 ? "s" : ""} bien placée${correctCount > 1 ? "s" : ""} sur ${sentences.length}. Réessaie !`}
          </p>
        </motion.div>
      )}

      {/* Sentence list */}
      <div className="space-y-2.5">
        <AnimatePresence>
          {shuffled.map((sentence, i) => {
            const isCorrect = results?.[i] === true;
            const isWrong   = results?.[i] === false;
            const isSpeakingThis = speaking === sentence;

            return (
              <motion.div
                key={sentence}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: i * 0.04 }}
                className={`
                  group flex items-center gap-3 rounded-2xl border-2 p-4
                  transition-all duration-300
                  ${isCorrect
                    ? "border-emerald-400/60 bg-emerald-500/10 shadow-sm shadow-emerald-400/20"
                    : isWrong
                      ? "border-amber-400/60 bg-amber-500/10 shadow-sm shadow-amber-400/20"
                      : "border-border bg-card hover:border-primary/30 hover:bg-primary/5 shadow-sm"
                  }
                `}
              >
                {/* Position number */}
                <div className={`
                  shrink-0 flex h-8 w-8 items-center justify-center rounded-xl
                  font-display font-bold text-sm transition-all duration-300
                  ${isCorrect
                    ? "bg-emerald-500 text-white shadow-sm shadow-emerald-500/40"
                    : isWrong
                      ? "bg-amber-500 text-white shadow-sm shadow-amber-500/40"
                      : "bg-primary/15 text-primary"
                  }
                `}>
                  {i + 1}
                </div>

                {/* Sentence text */}
                <p className="flex-1 font-body text-sm text-foreground leading-relaxed">
                  {sentence}
                </p>

                {/* Right controls */}
                <div className="shrink-0 flex items-center gap-1.5">
                  {/* Speak button */}
                  <button
                    type="button"
                    onClick={() => handleSpeak(sentence)}
                    className={`
                      flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border transition-all
                      ${isSpeakingThis
                        ? "border-amber-400 bg-amber-400/20 text-amber-500"
                        : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-primary opacity-0 group-hover:opacity-100"
                      }
                    `}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>

                  {/* Arrow controls */}
                  {!results && (
                    <div className="flex flex-col gap-0.5">
                      <button
                        type="button"
                        onClick={() => moveUp(i)}
                        disabled={i === 0}
                        className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-primary hover:bg-primary/5 disabled:opacity-25 disabled:cursor-not-allowed transition-all"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveDown(i)}
                        disabled={i === shuffled.length - 1}
                        className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-primary hover:bg-primary/5 disabled:opacity-25 disabled:cursor-not-allowed transition-all"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  {/* Result icons */}
                  {isCorrect && (
                    <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 400 }}>
                      <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                    </motion.div>
                  )}
                  {isWrong && (
                    <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 400 }}>
                      <XCircle className="w-5 h-5 text-amber-500" />
                    </motion.div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Action buttons */}
      <div className="flex flex-col md:flex-row md:items-center gap-3 pt-1">
        {!results ? (
          <Button
            onClick={checkOrder}
            className="w-full md:w-auto min-h-[44px] font-body text-base rounded-xl px-6 h-11 bg-primary hover:bg-primary/90 shadow-md shadow-primary/20"
          >
            Vérifier l'ordre
          </Button>
        ) : !results.every(Boolean) ? (
          <>
            <Button
              onClick={retry}
              className="w-full md:w-auto min-h-[44px] font-body text-base rounded-xl px-6 h-11"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Réessayer
            </Button>
            <span className="font-body text-xs text-muted-foreground">
              Essai {attempts}
            </span>
          </>
        ) : null}
      </div>
    </div>
  );
};

export default ParagraphOrder;