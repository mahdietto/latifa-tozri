import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Volume2, CheckCircle2, XCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { speak, stopSpeaking } from "@/lib/tts";

interface SoundOption {
  label?: string;
  sentence: string;
  isCorrect: boolean;
}

interface VideoSoundMatchProps {
  gameData: {
    prompt?: string;
    options: SoundOption[];
  };
  onComplete: (score: number, total: number) => void;
}

const VideoSoundMatch = ({ gameData, onComplete }: VideoSoundMatchProps) => {
  const options = useMemo(() => gameData.options || [], [gameData.options]);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [answered, setAnswered] = useState(false);

  const correctIndices = useMemo(
    () => options.map((o, idx) => (o.isCorrect ? idx : -1)).filter((idx) => idx >= 0),
    [options]
  );
  const selectedSet = useMemo(() => new Set(selectedIndices), [selectedIndices]);
  const correctSet = useMemo(() => new Set(correctIndices), [correctIndices]);
  const correctCount = correctIndices.length;
  const selectedCorrectCount = selectedIndices.filter((idx) => correctSet.has(idx)).length;
  const hasWrongSelection = selectedIndices.some((idx) => !correctSet.has(idx));
  const isPerfect = !hasWrongSelection && selectedIndices.length === correctCount && correctCount > 0;

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  if (options.length < 2 || correctIndices.length === 0) {
    return (
      <div className="p-4 rounded-lg border border-border bg-card">
        <p className="font-body text-sm text-muted-foreground">
          Données du jeu invalides. Ajoutez au moins 2 sons et marquez au moins une bonne réponse.
        </p>
      </div>
    );
  }

  const handleToggleChoice = (idx: number) => {
    if (answered) return;
    setSelectedIndices((prev) =>
      prev.includes(idx) ? prev.filter((value) => value !== idx) : [...prev, idx]
    );
  };

  const handleCheckAnswers = () => {
    if (answered || selectedIndices.length === 0) return;
    setAnswered(true);
    const score = isPerfect ? correctCount : selectedCorrectCount;
    setTimeout(() => onComplete(score, correctCount), 700);
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div className="p-4 rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 to-violet-500/5">
        <p className="font-body text-sm text-muted-foreground mb-1">Exercice audio + vidéo</p>
        <p className="font-body text-base text-foreground font-semibold">
          {gameData.prompt || "Écoute tous les sons puis choisis celui qui correspond à l'extrait vidéo."}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {options.map((option, idx) => {
          const isCorrect = correctSet.has(idx);
          const isSelected = selectedSet.has(idx);
          const showCorrect = answered && isCorrect;
          const showWrong = answered && isSelected && !isCorrect;

          return (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={`p-4 rounded-2xl border transition-colors shadow-sm ${
                showCorrect
                  ? "border-emerald-400 bg-emerald-500/10"
                  : showWrong
                    ? "border-destructive/70 bg-destructive/10"
                    : "border-border bg-card/80 hover:border-primary/35"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-body text-sm font-semibold text-foreground">
                  {option.label?.trim() || `Son ${idx + 1}`}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => speak(option.sentence)}
                  className="min-h-[44px] gap-1 rounded-xl"
                >
                  <Volume2 className="w-4 h-4" /> Écouter
                </Button>
              </div>

              <Button
                type="button"
                variant={showCorrect ? "default" : "outline"}
                onClick={() => handleToggleChoice(idx)}
                disabled={answered}
                className={`w-full min-h-[44px] mt-3 font-body text-base rounded-xl ${
                  showCorrect ? "bg-emerald hover:bg-emerald" : ""
                } ${showWrong ? "border-destructive text-destructive" : ""}`}
              >
                {isSelected ? "Retirer" : "Selectionner"} "{option.label?.trim() || `Son ${idx + 1}`}"
              </Button>

              {showCorrect && (
                <div className="mt-2 flex items-center gap-1 text-emerald text-xs font-body">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Bonne réponse
                </div>
              )}
              {showWrong && (
                <div className="mt-2 flex items-center gap-1 text-destructive text-xs font-body">
                  <XCircle className="w-3.5 h-3.5" /> Mauvaise réponse
                </div>
              )}
            </motion.div>
          );
        })}
      </div>

      {!answered && (
        <Button
          type="button"
          onClick={handleCheckAnswers}
          disabled={selectedIndices.length === 0}
          className="min-h-[44px] rounded-xl font-body"
        >
          Verifier
        </Button>
      )}

      {answered && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${
            isPerfect
              ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              : "border-amber-400/40 bg-amber-500/10 text-amber-600 dark:text-amber-400"
          }`}
        >
          {isPerfect ? <Sparkles className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
          <span className="font-body text-sm font-semibold">
            {isPerfect
              ? "Parfait, tu as choisi toutes les bonnes réponses !"
              : "Tu peux rejouer pour trouver toutes les bonnes réponses."}
          </span>
        </motion.div>
      )}
    </div>
  );
};

export default VideoSoundMatch;
