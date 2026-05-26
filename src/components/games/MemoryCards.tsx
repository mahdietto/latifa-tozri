import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Image as ImageIcon, Volume2, Trophy, Sparkles } from "lucide-react";
import { speak } from "@/lib/tts";

interface MemoryCardsProps {
  gameData: {
    pairs: { imageUrl: string; word: string }[];
  };
  onComplete: (score: number, total: number) => void;
}

interface Card {
  id: number;
  type: "image" | "word";
  value: string;
  pairId: number;
}

const PAIR_COLORS = [
  { border: "border-violet-400/60", bg: "bg-violet-500/15", glow: "shadow-violet-400/30" },
  { border: "border-rose-400/60",   bg: "bg-rose-500/15",   glow: "shadow-rose-400/30" },
  { border: "border-amber-400/60",  bg: "bg-amber-500/15",  glow: "shadow-amber-400/30" },
  { border: "border-sky-400/60",    bg: "bg-sky-500/15",    glow: "shadow-sky-400/30" },
  { border: "border-emerald-400/60",bg: "bg-emerald-500/15",glow: "shadow-emerald-400/30" },
  { border: "border-fuchsia-400/60",bg: "bg-fuchsia-500/15",glow: "shadow-fuchsia-400/30" },
];

const MemoryCards = ({ gameData, onComplete }: MemoryCardsProps) => {
  const [cards] = useState<Card[]>(() => {
    const allCards: Card[] = [];
    gameData.pairs.forEach((pair, i) => {
      allCards.push({ id: i * 2,     type: "image", value: pair.imageUrl, pairId: i });
      allCards.push({ id: i * 2 + 1, type: "word",  value: pair.word,     pairId: i });
    });
    return allCards.sort(() => Math.random() - 0.5);
  });

  const [flipped,  setFlipped]  = useState<Set<number>>(new Set());
  const [matched,  setMatched]  = useState<Set<number>>(new Set());
  const [selected, setSelected] = useState<number[]>([]);
  const [wrongPair, setWrongPair] = useState<number[]>([]);
  const [finished,  setFinished] = useState(false);
  const [moves, setMoves] = useState(0);

  useEffect(() => {
    if (matched.size === cards.length && cards.length > 0) {
      setFinished(true);
      const pairCount = gameData.pairs.length;
      setTimeout(() => onComplete(pairCount, pairCount), 800);
    }
  }, [matched.size]);

  const handleFlip = (cardId: number) => {
    if (
      flipped.has(cardId) ||
      matched.has(cardId) ||
      selected.length >= 2 ||
      wrongPair.length > 0
    ) return;

    const card = cards.find((c) => c.id === cardId)!;
    if (card.type === "word") speak(card.value);

    const newSelected = [...selected, cardId];
    setSelected(newSelected);
    setFlipped((prev) => new Set([...prev, cardId]));

    if (newSelected.length === 2) {
      setMoves((m) => m + 1);
      const [first, second] = newSelected.map((id) => cards.find((c) => c.id === id)!);
      if (first.pairId === second.pairId) {
        setTimeout(() => {
          setMatched((prev) => new Set([...prev, first.id, second.id]));
          setSelected([]);
        }, 600);
      } else {
        setWrongPair(newSelected);
        setTimeout(() => {
          setFlipped((prev) => {
            const n = new Set(prev);
            n.delete(first.id);
            n.delete(second.id);
            return n;
          });
          setSelected([]);
          setWrongPair([]);
        }, 900);
      }
    }
  };

  const pairCount   = gameData.pairs.length;
  const matchedPairs = matched.size / 2;
  const progressPct  = pairCount > 0 ? (matchedPairs / pairCount) * 100 : 0;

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
          className="text-6xl mb-2"
        >
          🏆
        </motion.div>
        <div>
          <p className="font-display text-2xl font-bold text-foreground">Bravo !</p>
          <p className="font-body text-muted-foreground mt-1">
            Toutes les paires trouvées en{" "}
            <span className="font-semibold text-foreground">{moves}</span> essais
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/10 px-5 py-2">
          <Sparkles className="w-4 h-4 text-amber-500" />
          <span className="font-body text-sm font-semibold text-amber-600 dark:text-amber-400">
            {pairCount} paires mémorisées !
          </span>
        </div>
      </motion.div>
    );
  }

  const cols = pairCount <= 3 ? "grid-cols-3 sm:grid-cols-4 md:grid-cols-6" : "grid-cols-3 sm:grid-cols-4";

  return (
    <div className="space-y-5">
      {/* Header stats */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="rounded-xl border border-border bg-card px-3 py-1.5">
            <p className="font-body text-xs text-muted-foreground">Paires</p>
            <p className="font-display text-lg font-bold text-foreground leading-tight">
              {matchedPairs} <span className="text-muted-foreground font-normal text-sm">/ {pairCount}</span>
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card px-3 py-1.5">
            <p className="font-body text-xs text-muted-foreground">Essais</p>
            <p className="font-display text-lg font-bold text-foreground leading-tight">{moves}</p>
          </div>
        </div>

        {/* Progress bar */}
        <div className="w-full sm:w-auto sm:flex-1 sm:max-w-[160px]">
          <div className="h-2 w-full rounded-full bg-border overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500"
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.5, ease: "easeOut" }}
            />
          </div>
          <p className="font-body text-xs text-muted-foreground mt-1 text-right">
            {Math.round(progressPct)}%
          </p>
        </div>
      </div>

      {/* Instruction */}
      <p className="font-body text-sm text-muted-foreground">
        Retrouve chaque <span className="font-semibold text-foreground">image</span> et son <span className="font-semibold text-foreground">mot</span> correspondant.
      </p>

      {/* Card grid */}
      <div className={`grid ${cols} gap-3`}>
        {cards.map((card) => {
          const isFlipped  = flipped.has(card.id)  || matched.has(card.id);
          const isMatched  = matched.has(card.id);
          const isWrong    = wrongPair.includes(card.id);
          const color      = PAIR_COLORS[card.pairId % PAIR_COLORS.length];

          return (
            <motion.div
              key={card.id}
              whileHover={!isFlipped ? { scale: 1.05, y: -2 } : {}}
              whileTap={!isFlipped ? { scale: 0.96 } : {}}
              onClick={() => handleFlip(card.id)}
              className={`
                aspect-square min-h-[44px] min-w-[44px] rounded-2xl border-2 cursor-pointer overflow-hidden
                transition-all duration-300 relative
                ${isMatched
                  ? `${color.border} ${color.bg} shadow-md ${color.glow}`
                  : isWrong
                    ? "border-destructive/70 bg-destructive/10 shake"
                    : isFlipped
                      ? "border-primary/50 bg-primary/5 shadow-md shadow-primary/15"
                      : "border-border bg-card hover:border-primary/40 shadow-sm"
                }
              `}
            >
              <AnimatePresence mode="wait">
                {isFlipped ? (
                  <motion.div
                    key="front"
                    initial={{ rotateY: 90, opacity: 0 }}
                    animate={{ rotateY: 0,  opacity: 1 }}
                    transition={{ duration: 0.2 }}
                    className="absolute inset-0 flex items-center justify-center"
                  >
                    {card.type === "image" ? (
                      <img
                        src={card.value}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-1 p-2 text-center">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); speak(card.value); }}
                          className="flex h-6 w-6 items-center justify-center rounded-full bg-white/30 hover:bg-white/50 transition-colors"
                        >
                          <Volume2 className="w-3 h-3 text-foreground" />
                        </button>
                        <span className="font-display font-bold text-sm text-foreground leading-tight">
                          {card.value}
                        </span>
                      </div>
                    )}

                    {/* Matched overlay sparkle */}
                    {isMatched && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 shadow-sm"
                      >
                        <span className="text-white text-[10px] font-bold">✓</span>
                      </motion.div>
                    )}
                  </motion.div>
                ) : (
                  <motion.div
                    key="back"
                    initial={{ rotateY: -90, opacity: 0 }}
                    animate={{ rotateY: 0,   opacity: 1 }}
                    transition={{ duration: 0.2 }}
                    className="absolute inset-0 flex flex-col items-center justify-center gap-1.5"
                  >
                    {/* Decorative back pattern */}
                    <div className="absolute inset-0 bg-gradient-to-br from-primary/8 via-transparent to-violet-500/8" />
                    <div className="relative flex flex-col items-center gap-1">
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/50 dark:bg-white/10 border border-white/60 dark:border-white/20">
                        {card.type === "image" ? (
                          <ImageIcon className="w-4 h-4 text-pink-500" />
                        ) : (
                          <Volume2 className="w-4 h-4 text-emerald-500" />
                        )}
                      </div>
                      <span className="text-[10px] font-body font-semibold text-muted-foreground">
                        {card.type === "image" ? "Image" : "Mot"}
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 pt-1">
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded-full border-2 border-emerald-400 bg-emerald-500/20" />
          <span className="font-body text-xs text-muted-foreground">Paire trouvée</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded-full border-2 border-primary/50 bg-primary/10" />
          <span className="font-body text-xs text-muted-foreground">Retournée</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded-full border-2 border-border bg-card" />
          <span className="font-body text-xs text-muted-foreground">Cachée</span>
        </div>
      </div>
    </div>
  );
};

export default MemoryCards;