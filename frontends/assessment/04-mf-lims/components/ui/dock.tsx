"use client";

import {
  motion,
  MotionValue,
  useMotionValue,
  useSpring,
  useTransform,
  type SpringOptions,
  AnimatePresence,
} from "framer-motion";
import {
  Children,
  cloneElement,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

const DOCK_HEIGHT = 128;
const DEFAULT_MAGNIFICATION = 80;
const DEFAULT_DISTANCE = 150;
const DEFAULT_PANEL_HEIGHT = 64;
const DEFAULT_PANEL_WIDTH = 64;
const DEFAULT_BASE_SIZE = 44;

type DockProps = {
  children: ReactNode;
  className?: string;
  distance?: number;
  panelHeight?: number;
  panelWidth?: number;
  magnification?: number;
  spring?: SpringOptions;
  /** horizontal = Apple dock (default); vertical = LIMS sidebar rail */
  orientation?: "horizontal" | "vertical";
};
type DockItemProps = {
  className?: string;
  children: ReactNode;
};
type DockLabelProps = {
  className?: string;
  children: ReactNode;
  isHovered?: MotionValue<number>;
};
type DockIconProps = {
  className?: string;
  children: ReactNode;
  size?: MotionValue<number>;
};

type DocContextType = {
  mouse: MotionValue;
  spring: SpringOptions;
  magnification: number;
  distance: number;
  orientation: "horizontal" | "vertical";
  baseSize: number;
};
type DockProviderProps = {
  children: ReactNode;
  value: DocContextType;
};

const DockContext = createContext<DocContextType | undefined>(undefined);

function DockProvider({ children, value }: DockProviderProps) {
  return <DockContext.Provider value={value}>{children}</DockContext.Provider>;
}

function useDock() {
  const context = useContext(DockContext);
  if (!context) {
    throw new Error("useDock must be used within an DockProvider");
  }
  return context;
}

function Dock({
  children,
  className,
  spring = { mass: 0.1, stiffness: 150, damping: 12 },
  magnification = DEFAULT_MAGNIFICATION,
  distance = DEFAULT_DISTANCE,
  panelHeight = DEFAULT_PANEL_HEIGHT,
  panelWidth = DEFAULT_PANEL_WIDTH,
  orientation = "horizontal",
}: DockProps) {
  const mouse = useMotionValue(Infinity);
  const isHovered = useMotionValue(0);
  const vertical = orientation === "vertical";

  const maxExtent = useMemo(() => {
    return Math.max(DOCK_HEIGHT, magnification + magnification / 2 + 4);
  }, [magnification]);

  const extentRow = useTransform(
    isHovered,
    [0, 1],
    [vertical ? panelWidth : panelHeight, maxExtent],
  );
  const extent = useSpring(extentRow, spring);

  return (
    <motion.div
      style={vertical ? { width: extent } : { height: extent }}
      className={cn(
        "lims-dock-shell",
        vertical ? "lims-dock-shell-v" : "lims-dock-shell-h",
      )}
    >
      <motion.div
        onMouseMove={(event) => {
          isHovered.set(1);
          mouse.set(vertical ? event.pageY : event.pageX);
        }}
        onMouseLeave={() => {
          isHovered.set(0);
          mouse.set(Infinity);
        }}
        className={cn(
          "lims-dock-panel",
          vertical ? "lims-dock-panel-v" : "lims-dock-panel-h",
          className,
        )}
        style={vertical ? { width: panelWidth } : { height: panelHeight }}
        role="toolbar"
        aria-label="Application dock"
      >
        <DockProvider
          value={{
            mouse,
            spring,
            distance,
            magnification,
            orientation,
            baseSize: DEFAULT_BASE_SIZE,
          }}
        >
          {children}
        </DockProvider>
      </motion.div>
    </motion.div>
  );
}

function DockItem({ children, className }: DockItemProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { distance, magnification, mouse, spring, orientation, baseSize } = useDock();
  const isHovered = useMotionValue(0);
  const vertical = orientation === "vertical";

  const mouseDistance = useTransform(mouse, (val) => {
    const domRect = ref.current?.getBoundingClientRect() ?? {
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    };
    if (vertical) {
      return val - domRect.y - domRect.height / 2;
    }
    return val - domRect.x - domRect.width / 2;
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
      style={
        vertical
          ? { height: size, width: size, alignSelf: "center" }
          : { width: size }
      }
      onHoverStart={() => isHovered.set(1)}
      onHoverEnd={() => isHovered.set(0)}
      onFocus={() => isHovered.set(1)}
      onBlur={() => isHovered.set(0)}
      className={cn("lims-dock-item", className)}
      tabIndex={0}
      role="button"
      aria-haspopup="true"
    >
      {Children.map(children, (child) =>
        cloneElement(child as ReactElement<{ size?: MotionValue<number>; isHovered?: MotionValue<number> }>, {
          size,
          isHovered,
        }),
      )}
    </motion.div>
  );
}

function DockLabel({ children, className, ...rest }: DockLabelProps) {
  const restProps = rest as Record<string, unknown>;
  const isHovered = restProps.isHovered as MotionValue<number> | undefined;
  const { orientation } = useDock();
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (!isHovered) return;
    const unsubscribe = isHovered.on("change", (latest) => {
      setIsVisible(latest === 1);
    });
    return () => unsubscribe();
  }, [isHovered]);

  return (
    <AnimatePresence>
      {isVisible ? (
        <motion.div
          initial={{ opacity: 0, ...(orientation === "vertical" ? { x: 6 } : { y: 0 }) }}
          animate={{ opacity: 1, ...(orientation === "vertical" ? { x: 0 } : { y: -10 }) }}
          exit={{ opacity: 0, ...(orientation === "vertical" ? { x: 6 } : { y: 0 }) }}
          transition={{ duration: 0.2 }}
          className={cn(
            "lims-dock-label",
            orientation === "vertical" ? "lims-dock-label-v" : "lims-dock-label-h",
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

function DockIcon({ children, className, ...rest }: DockIconProps) {
  const restProps = rest as Record<string, unknown>;
  const size = restProps.size as MotionValue<number> | undefined;
  const fallback = useMotionValue(DEFAULT_BASE_SIZE);
  // icon fills most of the tile (not half — that looked tiny in the rail)
  const widthTransform = useTransform(size ?? fallback, (val) => Math.max(18, val * 0.58));

  return (
    <motion.div
      style={{ width: widthTransform, height: widthTransform }}
      className={cn("lims-dock-icon", className)}
    >
      {children}
    </motion.div>
  );
}

export { Dock, DockIcon, DockItem, DockLabel };
