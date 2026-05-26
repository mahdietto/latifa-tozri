import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Volume2, CheckCircle2, XCircle, Sparkles, Trophy, Zap } from "lucide-react";
import { speak, stopSpeaking } from "@/lib/tts";

interface MCQProps {
  gameData: {
    questions: { question: string; choices: string[]; correctIndex: number }[];
  };
  onComplete: (score: number, total: number) => void;
}

const CHOICE_LABELS = ["A", "B", "C", "D"];

const CHOICE_COLORS = [
  { idle: "border-violet-400/50 bg-violet-500/10 hover:border-violet-400 hover:bg-violet-500/20", label: "bg-violet-500/20 text-violet-600 dark:text-violet-300" },
  { idle: "border-sky-400/50 bg-sky-500/10 hover:border-sky-400 hover:bg-sky-500/20",             label: "bg-sky-500/20 text-sky-600 dark:text-sky-300" },
  { idle: "border-amber-400/50 bg-amber-500/10 hover:border-amber-400 hover:bg-amber-500/20",     label: "bg-amber-500/20 text-amber-600 dark:text-amber-300" },
  { idle: "border-rose-400/50 bg-rose-500/10 hover:border-rose-400 hover:bg-rose-500/20",         label: "bg-rose-500/20 text-rose-600 dark:text-rose-300" },
];

const HighlightedText = ({
  text,
  charIndex,
  isSpeaking,
}: {
  text: string;
  charIndex: number;
  isSpeaking: boolean;
}) => {
  if (!isSpeaking || charIndex < 0) return <span>{text}</span>;
  return (
    <>
      <span className="text-amber-400 font-medium transition-colors duration-75">
        {text.substring(0, charIndex)}
      </span>
      <span>{text.substring(charIndex)}</span>
    </>
  );
};

const MCQ = ({ gameData, onComplete }: MCQProps) => {
  const { questions } = gameData;
  const [currentIdx, setCurrentIdx] = useState(0);
  const [score, setScore]           = useState(0);
  const [selected, setSelected]     = useState<number | null>(null);
  const [answered, setAnswered]     = useState(false);
  const [finished, setFinished]     = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [charIndex, setCharIndex]   = useState(-1);
  const [streak, setStreak]         = useState(0);
  const [showStreak, setShowStreak] = useState(false);

  const current = questions[currentIdx];
  const progressPct = ((currentIdx) / questions.length) * 100;

  const handleSpeak = (text: string) => {
    stopSpeaking();
    setIsSpeaking(true);
    setCharIndex(0);
    speak(text, {
      onEnd: () => { setIsSpeaking(false); setCharIndex(-1); },
      onWordBoundary: (ci) => setCharIndex(ci),
    });
  };

  const handleAnswer = (choiceIdx: number) => {
    if (answered) return;
    setSelected(choiceIdx);
    setAnswered(true);
    const correct = choiceIdx === current.correctIndex;

    if (correct) {
      setScore((s) => s + 1);
      setStreak((s) => {
        const next = s + 1;
        if (next >= 2) setShowStreak(true);
        return next;
      });
    } else {
      setStreak(0);
      setShowStreak(false);
    }

    setTimeout(() => {
      stopSpeaking();
      setIsSpeaking(false);
      setCharIndex(-1);
      setShowStreak(false);
      if (currentIdx + 1 < questions.length) {
        setCurrentIdx((i) => i + 1);
        setSelected(null);
        setAnswered(false);
      } else {
        setFinished(true);
        const finalScore = score + (correct ? 1 : 0);
        if (finalScore >= questions.length * 0.6) {
          setTimeout(() => onComplete(finalScore, questions.length), 600);
        }
      }
    }, 1600);
  };

  if (finished) {
    const pct = Math.round((score / questions.length) * 100);
    const emoji = pct >= 80 ? "🏆" : pct >= 60 ? "⭐" : "💪";
    const msg   = pct >= 80 ? "Excellent !" : pct >= 60 ? "Bien joué !" : "Continue à t'entraîner !";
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
          {emoji}
        </motion.div>
        <div>
          <p className="font-display text-2xl font-bold text-foreground">{msg}</p>
          <p className="font-body text-muted-foreground mt-1">
            <span className="text-2xl font-bold text-foreground">{score}</span>
            <span className="text-muted-foreground"> / {questions.length} bonnes réponses</span>
          </p>
        </div>
        <div className="flex justify-center gap-2 pt-1">
          {questions.map((_, i) => (
            <div
              key={i}
              className={`h-2 w-2 rounded-full ${i < score ? "bg-emerald-400" : "bg-border"}`}
            />
          ))}
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl relative">

      {/* Streak badge */}
      <AnimatePresence>
        {showStreak && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.9 }}
            className="absolute -top-3 right-0 z-10 flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/15 px-3 py-1 shadow-sm shadow-amber-400/20"
          >
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            <span className="font-body text-xs font-bold text-amber-600 dark:text-amber-400">
              {streak} en série !
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Progress */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-body text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Question {currentIdx + 1} sur {questions.length}
          </span>
          <div className="flex gap-1">
            {questions.map((_, i) => (
              <div
                key={i}
                className={`h-1.5 w-5 rounded-full transition-all duration-500 ${
                  i < currentIdx
                    ? "bg-emerald-400"
                    : i === currentIdx
                    ? "bg-primary"
                    : "bg-border"
                }`}
              />
            ))}
          </div>
        </div>
        <div className="h-1.5 w-full rounded-full bg-border overflow-hidden">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-primary to-violet-500"
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          />
        </div>
      </div>

      {/* Question card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentIdx}
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -30 }}
          transition={{ duration: 0.25 }}
          className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 to-violet-500/5 p-6 shadow-md shadow-primary/10 min-h-[100px]"
        >
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => handleSpeak(current.question)}
              className={`mt-0.5 shrink-0 flex h-8 w-8 items-center justify-center rounded-full border transition-all ${
                isSpeaking
                  ? "border-amber-400 bg-amber-400/20 text-amber-400"
                  : "border-border bg-card hover:border-primary/50 hover:text-primary text-muted-foreground"
              }`}
            >
              <Volume2 className="w-4 h-4" />
            </button>
            <p className="font-body text-base font-medium text-foreground leading-relaxed pt-1">
              <HighlightedText text={current.question} charIndex={charIndex} isSpeaking={isSpeaking} />
            </p>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Choices */}
      <div className="space-y-3">
        {current.choices.map((choice, i) => {
          const color     = CHOICE_COLORS[i % CHOICE_COLORS.length];
          const isCorrect = i === current.correctIndex;
          const isSelected = selected === i;

          let stateClass = "";
          if (answered) {
            if (isCorrect) {
              stateClass = "border-emerald-400 bg-emerald-500/15 shadow-md shadow-emerald-400/20";
            } else if (isSelected) {
              stateClass = "border-destructive/70 bg-destructive/10";
            } else {
              stateClass = "border-border/50 bg-card/50 opacity-40";
            }
          }

          return (
            <motion.button
              key={i}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.07, duration: 0.25 }}
              whileHover={!answered ? { scale: 1.015, x: 4 } : {}}
              whileTap={!answered ? { scale: 0.98 } : {}}
              onClick={() => handleAnswer(i)}
              disabled={answered}
            className={`
                group w-full min-h-[44px] flex items-center gap-3 rounded-2xl border-2 p-4
                text-left transition-all duration-200
                ${answered ? stateClass : `${color.idle} cursor-pointer`}
              `}
            >
              {/* Letter badge */}
              <span className={`
                shrink-0 flex h-8 w-8 items-center justify-center rounded-xl
                font-display font-bold text-sm transition-all
                ${answered
                  ? isCorrect
                    ? "bg-emerald-500 text-white"
                    : isSelected
                      ? "bg-destructive text-white"
                      : "bg-muted text-muted-foreground"
                  : `${color.label} group-hover:scale-110`
                }
              `}>
                {CHOICE_LABELS[i]}
              </span>

              {/* Choice text */}
              <span className="flex-1 font-body text-sm md:text-base font-medium text-foreground leading-relaxed">
                {choice}
              </span>

              {/* Right-side icons */}
              <div className="shrink-0 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); speak(choice); }}
                  className="flex h-6 w-6 items-center justify-center rounded-full border border-border/60 bg-card/80 hover:border-primary/50 hover:text-primary text-muted-foreground transition-colors opacity-0 group-hover:opacity-100"
                >
                  <Volume2 className="w-3 h-3" />
                </button>
                {answered && isCorrect && (
                  <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 400 }}>
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  </motion.div>
                )}
                {answered && isSelected && !isCorrect && (
                  <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 400 }}>
                    <XCircle className="w-5 h-5 text-destructive" />
                  </motion.div>
                )}
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Feedback banner */}
      <AnimatePresence>
        {answered && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            className={`flex items-center gap-3 rounded-xl border p-4 ${
              selected === current.correctIndex
                ? "bg-emerald-500/10 border-emerald-400/40 text-emerald-600 dark:text-emerald-400"
                : "bg-destructive/10 border-destructive/30 text-destructive"
            }`}
          >
            {selected === current.correctIndex ? (
              <>
                <Sparkles className="w-5 h-5 shrink-0" />
                <span className="font-body font-semibold">Bonne réponse !</span>
              </>
            ) : (
              <>
                <XCircle className="w-5 h-5 shrink-0" />
                <span className="font-body font-semibold">
                  Pas tout à fait… La bonne réponse était{" "}
                  <span className="font-bold">{CHOICE_LABELS[current.correctIndex]}</span>
                </span>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default MCQ;