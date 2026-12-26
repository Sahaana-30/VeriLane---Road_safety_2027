import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from 'framer-motion';

function useIsDesktopPointer(): boolean {
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const update = () => setDesktop(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);
  return desktop;
}

/**
 * Staggers headline words upward with opacity + transform only.
 * Respects prefers-reduced-motion by rendering plain static text.
 */
export function SplitWords({
  text,
  className = '',
  delay = 0.05,
  stagger = 0.06,
}: {
  text: string;
  className?: string;
  delay?: number;
  stagger?: number;
}) {
  const reduce = useReducedMotion();
  const words = text.trim().split(/\s+/);

  if (reduce) {
    return <span className={className}>{text}</span>;
  }

  return (
    <span className={className} aria-label={text}>
      {words.map((word, idx) => (
        <span
          key={`${word}-${idx}`}
          aria-hidden="true"
          className="inline-block overflow-hidden align-bottom mr-[0.26em] last:mr-0 pb-[0.06em]"
        >
          <motion.span
            className="inline-block will-change-transform"
            initial={{ opacity: 0, y: '0.55em' }}
            animate={{ opacity: 1, y: '0em' }}
            transition={{
              duration: 0.58,
              delay: delay + idx * stagger,
              ease: [0.16, 1, 0.3, 1],
            }}
          >
            {word}
          </motion.span>
        </span>
      ))}
    </span>
  );
}

/** Smooth scroll reveal (transform + opacity only, viewport once) */
export function Reveal({
  children,
  className = '',
  delay = 0,
  y = 20,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: 0.55, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * GPU-only soft cursor spotlight layer using translate3d + opacity.
 * Zero repaints, disabled on touch devices, reduced motion, and print.
 */
function useSpotlight() {
  const isDesktop = useIsDesktopPointer();
  const reduce = useReducedMotion();
  const enabled = isDesktop && !reduce;

  const spotX = useMotionValue(-160);
  const spotY = useMotionValue(-160);
  const spotOpacity = useMotionValue(0);

  const springX = useSpring(spotX, { stiffness: 320, damping: 32, mass: 0.35 });
  const springY = useSpring(spotY, { stiffness: 320, damping: 32, mass: 0.35 });
  const springOpacity = useSpring(spotOpacity, { stiffness: 260, damping: 28 });

  const move = (e: React.PointerEvent<HTMLElement>, el: HTMLElement | null) => {
    if (!enabled || !el) return;
    const rect = el.getBoundingClientRect();
    spotX.set(e.clientX - rect.left - 160);
    spotY.set(e.clientY - rect.top - 160);
    spotOpacity.set(1);
  };

  const leave = () => {
    spotOpacity.set(0);
  };

  const layer = enabled ? (
    <motion.span
      aria-hidden="true"
      className="no-print pointer-events-none absolute top-0 left-0 w-[320px] h-[320px] rounded-full will-change-transform"
      style={{
        x: springX,
        y: springY,
        opacity: springOpacity,
        background:
          'radial-gradient(circle, var(--vl-gold-soft) 0%, transparent 68%)',
      }}
    />
  ) : null;

  return { enabled, move, leave, layer };
}

/** Hairline card with a soft cursor-following spotlight (no tilt) */
export function SpotlightCard({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const spotlight = useSpotlight();

  return (
    <div
      ref={ref}
      onPointerMove={(e) => spotlight.move(e, ref.current)}
      onPointerLeave={spotlight.leave}
      className={`relative overflow-hidden ${className}`}
    >
      {spotlight.layer}
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

/**
 * Refined hairline card with subtle desktop-only 3D tilt and cursor spotlight on hover.
 * On touch/mobile or reduced-motion it renders as a calm static surface.
 */
export function TiltCard({
  children,
  className = '',
  onClick,
  as = 'div',
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  as?: 'div' | 'button';
}) {
  const spotlight = useSpotlight();
  const reduce = useReducedMotion();
  const enableTilt = spotlight.enabled;

  const divRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);

  const rotateX = useSpring(rawY, { stiffness: 220, damping: 26, mass: 0.5 });
  const rotateY = useSpring(rawX, { stiffness: 220, damping: 26, mass: 0.5 });

  const handleMove = (e: React.PointerEvent<HTMLElement>) => {
    const el = as === 'button' ? btnRef.current : divRef.current;
    if (!enableTilt || !el) return;
    spotlight.move(e, el);
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rawX.set((px - 0.5) * 5.5);
    rawY.set((0.5 - py) * 5.5);
  };

  const handleLeave = () => {
    spotlight.leave();
    rawX.set(0);
    rawY.set(0);
  };

  const sharedStyle = enableTilt
    ? {
        rotateX,
        rotateY,
        transformPerspective: 1100,
        transformStyle: 'preserve-3d' as const,
      }
    : undefined;

  if (as === 'button') {
    return (
      <motion.button
        ref={btnRef}
        type="button"
        onClick={onClick}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        whileTap={reduce ? undefined : { scale: 0.99 }}
        style={sharedStyle}
        className={`relative overflow-hidden ${className}`}
      >
        {spotlight.layer}
        <span className="relative z-10 flex flex-col flex-1 w-full h-full">
          {children}
        </span>
      </motion.button>
    );
  }

  return (
    <motion.div
      ref={divRef}
      onClick={onClick}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={sharedStyle}
      className={`relative overflow-hidden ${className}`}
    >
      {spotlight.layer}
      <div className="relative z-10 flex flex-col h-full justify-between space-y-8">
        {children}
      </div>
    </motion.div>
  );
}

/** Smooth count-up numeric display using JetBrains Mono tabular numerals */
export function CountUpNumber({
  value,
  decimals = 0,
  suffix = '',
  className = '',
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.35 });
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(reduce ? value : 0);

  useEffect(() => {
    if (!Number.isFinite(value)) return;
    if (reduce) {
      setDisplay(value);
      return;
    }
    if (!inView) return;
    const controls = animate(0, value, {
      duration: 1.05,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setDisplay(latest),
    });
    return () => controls.stop();
  }, [value, inView, reduce]);

  const formatted =
    decimals > 0 ? display.toFixed(decimals) : String(Math.round(display));

  return (
    <span ref={ref} className={`font-mono tabular-nums ${className}`}>
      {formatted}
      {suffix}
    </span>
  );
}
