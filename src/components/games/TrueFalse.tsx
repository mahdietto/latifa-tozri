import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Volume2, CheckCircle2, XCircle, Sparkles } from "lucide-react";
import { speak, stopSpeaking } from "@/lib/tts";

interface TrueFalseProps {
  gameData: {
    statements: { text: string; isTrue: boolean }[];
  };
  onComplete: (score: number, total: number) => void;
}

const TrueFalse = ({ gameData, onComplete }: TrueFalseProps) => {
  const { statements } = gameData;
  const [currentIdx, setCurrentIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState<boolean | null>(null);
  const [pickedTrue, setPickedTrue] = useState<boolean | null>(null);
  const [finished, setFinished] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [charIndex, setCharIndex] = useState(-1);

  const current = statements[currentIdx];

  const handleSpeak = (text: string) => {
    stopSpeaking();
    setIsSpeaking(true);
    setCharIndex(0);
    speak(text, {
      onEnd: () => { setIsSpeaking(false); setCharIndex(-1); },
      onWordBoundary: (ci) => setCharIndex(ci),
    });
  };

  const handleAnswer = (answer: boolean) => {
    if (answered !== null) return;
    const correct = answer === current.isTrue;
    setAnswered(correct);
    setPickedTrue(answer);
    if (correct) setScore((s) => s + 1);

    setTimeout(() => {
      stopSpeaking();
      setIsSpeaking(false);
      setCharIndex(-1);
      if (currentIdx + 1 < statements.length) {
        setCurrentIdx((i) => i + 1);
        setAnswered(null);
        setPickedTrue(null);
      } else {
        setFinished(true);
        const finalScore = score + (correct ? 1 : 0);
        if (finalScore >= statements.length * 0.7) {
          setTimeout(() => onComplete(finalScore, statements.length), 600);
        }
      }
    }, 1400);
  };

  const renderHighlighted = () => {
    if (!isSpeaking || charIndex < 0) return <span>{current.text}</span>;
    return (
      <>
        <span className="text-amber-400 font-medium transition-colors duration-100">{current.text.substring(0, charIndex)}</span>
        <span>{current.text.substring(charIndex)}</span>
      </>
    );
  };

  if (finished) {
    const pct = Math.round((score / statements.length) * 100);
    return (
      <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} className="py-10 text-center space-y-4">
        <div className="text-5xl mb-2">{pct >= 80 ? "🏆" : pct >= 50 ? "⭐" : "💪"}</div>
        <p className="font-display text-2xl font-bold text-foreground">{score} / {statements.length} bonnes réponses</p>
        <p className="font-body text-muted-foreground">{pct >= 80 ? "Excellent travail !" : pct >= 50 ? "Bien joué !" : "Continue à t'entraîner !"}</p>
      </motion.div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">

      {/* Progress */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-body text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Affirmation {currentIdx + 1} sur {statements.length}
          </span>
          <div className="flex gap-1">
            {statements.map((_, i) => (
              <div key={i} className={`h-1.5 w-6 rounded-full transition-all duration-500 ${
                i < currentIdx ? "bg-emerald-400" : i === currentIdx ? "bg-primary" : "bg-border"
              }`} />
            ))}
          </div>
        </div>
        <div className="h-1 w-full rounded-full bg-border overflow-hidden">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-primary to-violet-500"
            animate={{ width: `${(currentIdx / statements.length) * 100}%` }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          />
        </div>
      </div>

      {/* Statement card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentIdx}
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -30 }}
          transition={{ duration: 0.25 }}
          className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 to-violet-500/5 p-6 shadow-md shadow-primary/10 min-h-[120px]"
        >
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => handleSpeak(current.text)}
              className={`mt-0.5 shrink-0 flex h-8 w-8 items-center justify-center rounded-full border transition-all ${
                isSpeaking
                  ? "border-amber-400 bg-amber-400/20 text-amber-400"
                  : "border-border bg-card hover:border-primary/50 hover:text-primary text-muted-foreground"
              }`}
            >
              <Volume2 className="w-4 h-4" />
            </button>
            <p className="font-body text-base font-medium text-foreground leading-relaxed pt-1">
              {renderHighlighted()}
            </p>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* True / False buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* VRAI */}
        <motion.button
          whileHover={answered === null ? { scale: 1.03, y: -2 } : {}}
          whileTap={answered === null ? { scale: 0.97 } : {}}
          onClick={() => handleAnswer(true)}
          disabled={answered !== null}
          className={`
            relative overflow-hidden flex flex-col items-center justify-center gap-2
            min-h-[44px] rounded-2xl border-2 py-6 md:py-8 font-display font-bold text-lg md:text-xl transition-all duration-300
            ${answered !== null
              ? current.isTrue
                ? "border-emerald-400 bg-emerald-500/15 text-emerald-500 shadow-md shadow-emerald-500/20"
                : pickedTrue === true
                  ? "border-destructive bg-destructive/10 text-destructive"
                  : "border-border bg-card/50 opacity-40 text-muted-foreground"
              : "border-emerald-400/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:border-emerald-400 hover:bg-emerald-500/20 hover:shadow-lg hover:shadow-emerald-500/20 cursor-pointer"
            }
          `}
        >
          <span className="text-3xl">✅</span>
          <span>Vrai</span>
          {answered !== null && current.isTrue && (
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute top-2 right-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            </motion.div>
          )}
          {answered !== null && pickedTrue === true && !current.isTrue && (
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute top-2 right-2">
              <XCircle className="w-5 h-5 text-destructive" />
            </motion.div>
          )}
        </motion.button>

        {/* FAUX */}
        <motion.button
          whileHover={answered === null ? { scale: 1.03, y: -2 } : {}}
          whileTap={answered === null ? { scale: 0.97 } : {}}
          onClick={() => handleAnswer(false)}
          disabled={answered !== null}
          className={`
            relative overflow-hidden flex flex-col items-center justify-center gap-2
            min-h-[44px] rounded-2xl border-2 py-6 md:py-8 font-display font-bold text-lg md:text-xl transition-all duration-300
            ${answered !== null
              ? !current.isTrue
                ? "border-emerald-400 bg-emerald-500/15 text-emerald-500 shadow-md shadow-emerald-500/20"
                : pickedTrue === false
                  ? "border-destructive bg-destructive/10 text-destructive"
                  : "border-border bg-card/50 opacity-40 text-muted-foreground"
              : "border-rose-400/50 bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:border-rose-400 hover:bg-rose-500/20 hover:shadow-lg hover:shadow-rose-500/20 cursor-pointer"
            }
          `}
        >
          <span className="text-3xl">❌</span>
          <span>Faux</span>
          {answered !== null && !current.isTrue && (
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute top-2 right-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            </motion.div>
          )}
          {answered !== null && pickedTrue === false && current.isTrue && (
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute top-2 right-2">
              <XCircle className="w-5 h-5 text-destructive" />
            </motion.div>
          )}
        </motion.button>
      </div>

      {/* Feedback */}
      <AnimatePresence>
        {answered !== null && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            className={`flex items-center gap-3 rounded-xl p-4 border ${
              answered
                ? "bg-emerald-500/10 border-emerald-400/40 text-emerald-600 dark:text-emerald-400"
                : "bg-destructive/10 border-destructive/30 text-destructive"
            }`}
          >
            {answered
              ? <><Sparkles className="w-5 h-5 shrink-0" /><span className="font-body font-semibold">Bonne réponse !</span></>
              : <><XCircle className="w-5 h-5 shrink-0" /><span className="font-body font-semibold">Mauvaise réponse… C'était {current.isTrue ? "Vrai" : "Faux"}</span></>
            }
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default TrueFalse;