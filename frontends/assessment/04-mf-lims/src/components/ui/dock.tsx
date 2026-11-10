/**
 * Vertical Dock — adapted from ibelick/motion-primitives Dock (MIT).
 * Magnifies nearby icons based on pointer proximity for collapsed sidebar.
 */

import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  type MotionValue,
  type SpringOptions,
} from "motion/react";
import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";

const DEFAULT_SIZE = 40;
const DEFAULT_MAGNIFICATION = 58;
const DEFAULT_DISTANCE = 110;

type DockContextValue = {
  mouseY: MotionValue<number>;
  spring: SpringOptions;
  magnification: number;
  distance: number;
  baseSize: number;
};

const DockContext = createContext<DockContextValue | undefined>(undefined);

function useDock() {
  const ctx = useContext(DockContext);
  if (!ctx) throw new Error("Dock components must be used within <Dock>");
  return ctx;
}

export type DockProps = {
  children: ReactNode;
  className?: string;
  spring?: SpringOptions;
  magnification?: number;
  distance?: number;
  baseSize?: number;
};

export function Dock({
  children,
  className,
  spring = { mass: 0.1, stiffness: 160, damping: 14 },
  magnification = DEFAULT_MAGNIFICATION,
  distance = DEFAULT_DISTANCE,
  baseSize = DEFAULT_SIZE,
}: DockProps) {
  const mouseY = useMotionValue(Infinity);

  return (
    <DockContext.Provider value={{ mouseY, spring, magnification, distance, baseSize }}>
      <div
        onMouseMove={(e) => mouseY.set(e.pageY)}
        onMouseLeave={() => mouseY.set(Infinity)}
        className={cn("flex flex-col items-center gap-1.5 py-1", className)}
        role="toolbar"
        aria-label="منوی فشرده"
      >
        {children}
      </div>
    </DockContext.Provider>
  );
}

type DockChildProps = {
  size: MotionValue<number>;
  isHovered: MotionValue<number>;
};

export type DockItemProps = {
  children: ReactNode;
  className?: string;
  active?: boolean;
  onClick?: () => void;
  title?: string;
};

export function DockItem({ children, className, active, onClick, title }: DockItemProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { mouseY, spring, magnification, distance, baseSize } = useDock();
  const isHovered = useMotionValue(0);

  const mouseDistance = useTransform(mouseY, (val) => {
    const rect = ref.current?.getBoundingClientRect() ?? { y: 0, height: 0 };
    return val - rect.y - rect.height / 2;
  });

  const sizeTransform = useTransform(
    mouseDistance,
    [-distance, 0, distance],
    [baseSize, magnification, baseSize],
  );
  const size = useSpring(sizeTransform, spring);

  return (
    <motion.div
      ref={ref}
      style={{ width: size, height: size }}
      onHoverStart={() => isHovered.set(1)}
      onHoverEnd={() => isHovered.set(0)}
      onFocus={() => isHovered.set(1)}
      onBlur={() => isHovered.set(0)}
      onClick={onClick}
      title={title}
      tabIndex={0}
      role="button"
      aria-label={title}
      className={cn(
        "relative z-10 inline-flex shrink-0 cursor-pointer items-center justify-center rounded-2xl outline-none",
        "ring-offset-2 ring-offset-sidebar focus-visible:ring-2 focus-visible:ring-white/40",
        active
          ? "bg-sidebar-accent text-white shadow-lg shadow-blue-950/40"
          : "bg-white/5 text-slate-200 hover:bg-white/10",
        className,
      )}
    >
      {Children.map(children, (child) => {
        if (!isValidElement(child)) return child;
        return cloneElement(child as ReactElement<Partial<DockChildProps>>, {
          size,
          isHovered,
        });
      })}
    </motion.div>
  );
}

export type DockIconProps = {
  children: ReactNode;
  className?: string;
  size?: MotionValue<number>;
  isHovered?: MotionValue<number>;
};

export function DockIcon({ children, className, size }: DockIconProps) {
  const fallbackSize = useMotionValue(DEFAULT_SIZE);
  const source = size ?? fallbackSize;
  const iconSize = useTransform(source, (val) => Math.max(16, val * 0.44));

  return (
    <motion.div
      style={{ width: iconSize, height: iconSize }}
      className={cn("flex items-center justify-center [&>svg]:h-full [&>svg]:w-full", className)}
    >
      {children}
    </motion.div>
  );
}

export type DockLabelProps = {
  children: ReactNode;
  className?: string;
  isHovered?: MotionValue<number>;
  size?: MotionValue<number>;
};

/** Floating label to the left of a vertical RTL sidebar dock item. */
export function DockLabel({ children, className, isHovered }: DockLabelProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!isHovered) return;
    return isHovered.on("change", (latest) => setVisible(latest === 1));
  }, [isHovered]);

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          initial={{ opacity: 0, x: 8, y: "-50%" }}
          animate={{ opacity: 1, x: 0, y: "-50%" }}
          exit={{ opacity: 0, x: 8, y: "-50%" }}
          transition={{ duration: 0.15 }}
          className={cn(
            // Sidebar is on the right → label floats into main content (left of icons)
            "pointer-events-none absolute right-full top-1/2 z-[70] me-2.5 whitespace-nowrap rounded-lg border border-white/10 bg-slate-950 px-2.5 py-1 text-xs font-medium text-white shadow-xl",
            className,
          )}
          role="tooltip"
        >
          {children}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
