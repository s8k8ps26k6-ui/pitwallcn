"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Effects, Html } from "@react-three/drei";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import * as THREE from "three";
import {
  UnrealBloomPass,
} from "three-stdlib";
import {
  latLonToVector3,
  tangentQuaternion,
} from "@/lib/atlas/geo";
import {
  chooseAdaptiveLabelOffset,
  isProjectedPointVisible,
  isLabelOffsetWithinSafeViewport,
  isSurfacePointVisible,
  type AtlasLabelOffset,
} from "@/lib/atlas/visibility";
import { EarthSystem, SolarDirectionalLight, useAtlasSolarDirection } from "./earth-system";
import { AtlasControls, ViewportSync } from "./globe-camera";
import { EARTH_RADIUS, NODE_RADIUS, EUROPE_REGION, MOBILE_GLOBAL_DISTANCE } from "./scene-constants";
import {
  ATLAS_RENDER_DEFAULTS,
  type AtlasRenderSettings,
} from "@/lib/atlas/render-settings";
import type { SeasonRace } from "@/lib/atlas/season-2026";
import { EuropePlate } from "./europe-plate";
import styles from "./season-atlas.module.css";

import { EUROPE_ENTRY_ID, type AtlasViewMode } from "./view";

type AtlasGlobeProps = {
  races: readonly SeasonRace[];
  hoveredTargetId: string | null;
  hoveredRace: SeasonRace | null;
  selectedRace: SeasonRace | null;
  currentRace: SeasonRace;
  autoFocusRace: SeasonRace | null;
  autoFocusVersion: number;
  viewMode: AtlasViewMode;
  navigationVersion: number;
  reducedMotion: boolean;
  compact: boolean;
  active: boolean;
  renderSettings: AtlasRenderSettings;
  onHoverTarget: (targetId: string | null) => void;
  onSelectTarget: (targetId: string) => void;
  onSceneReady: () => void;
  /** Opt-in prototype measurements; no production behavior change. */
  diagnostics?: boolean;
  fitGlobe?: boolean;
  /** Prototype opt-in: omit 8K promotion and postprocessing. */
  performanceMode?: boolean;
};

type SceneProps = AtlasGlobeProps;

type LabelOffset = AtlasLabelOffset;

type StationAnchor = {
  race: SeasonRace;
  normal: THREE.Vector3;
  position: THREE.Vector3;
  labelOffset: LabelOffset;
};

type InteractiveTarget = {
  id: string;
  normal: THREE.Vector3;
  position: THREE.Vector3;
};

type NodeState = "idle" | "current" | "hovered" | "selected";

const labelPoint = new THREE.Vector3();
function projectLabel(
  object: THREE.Object3D,
  camera: THREE.Camera,
  size: { width: number; height: number },
) {
  const { x, y } = labelPoint.setFromMatrixPosition(object.matrixWorld).project(camera);
  const dpr = window.devicePixelRatio;
  return [
    Math.round((1 + x) * size.width * 0.5 * dpr) / dpr,
    Math.round((1 - y) * size.height * 0.5 * dpr) / dpr,
  ];
}

function getSafeViewportInsets(
  size: { width: number; height: number },
  compact: boolean,
) {
  if (!compact) return { top: 14, right: 14, bottom: 14, left: 14 };

  return {
    top: Math.min(42, size.height * 0.08),
    right: Math.min(16, size.width * 0.04),
    bottom: Math.min(144, size.height * 0.24),
    left: Math.min(16, size.width * 0.04),
  };
}

function getProjectedSafePadding(
  size: { width: number; height: number },
  compact: boolean,
) {
  const insets = getSafeViewportInsets(size, compact);
  return {
    top: (insets.top / Math.max(size.height, 1)) * 2,
    right: (insets.right / Math.max(size.width, 1)) * 2,
    bottom: (insets.bottom / Math.max(size.height, 1)) * 2,
    left: (insets.left / Math.max(size.width, 1)) * 2,
  };
}

function getScaleForCssPixels({
  camera,
  size,
  position,
  targetPixels,
  baseDiameter,
  min = 0.42,
  max = 1.6,
}: {
  camera: THREE.Camera;
  size: { width: number; height: number };
  position: THREE.Vector3;
  targetPixels: number;
  baseDiameter: number;
  min?: number;
  max?: number;
}) {
  if (!(camera instanceof THREE.PerspectiveCamera)) return 1;
  const distance = Math.max(camera.position.distanceTo(position), 0.01);
  const worldPerPixel =
    (2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov) * 0.5)) /
    Math.max(size.height, 1);
  return THREE.MathUtils.clamp(
    (targetPixels * worldPerPixel) / baseDiameter,
    min,
    max,
  );
}

const EUROPE_LABEL_OFFSETS: Record<string, LabelOffset> = {
  monaco: [-118, 72],
  "barcelona-catalunya": [-158, 108],
  austria: [82, -42],
  "great-britain": [-142, -82],
  belgium: [-146, -32],
  hungary: [116, 28],
  netherlands: [-112, -122],
  italy: [78, 76],
  madrid: [-166, 144],
};

const DEFAULT_LABEL_OFFSETS: Record<string, LabelOffset> = {
  australia: [56, 36],
  china: [70, -38],
  japan: [92, 4],
  miami: [-76, 28],
  canada: [-84, -24],
  azerbaijan: [82, 12],
  singapore: [72, 28],
  "united-states": [-94, 16],
  mexico: [-96, 48],
  "sao-paulo": [-82, 36],
  "las-vegas": [-94, -32],
  qatar: [78, -26],
  "abu-dhabi": [86, 18],
};

function seededRandom(seed: number) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

function createStarGeometry(count: number, seed: number) {
  const random = seededRandom(seed);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const cold = new THREE.Color("#7caee1");
  const white = new THREE.Color("#e4edf7");
  const warm = new THREE.Color("#d8b77a");

  for (let index = 0; index < count; index += 1) {
    const radius = 15 + random() * 27;
    const theta = random() * Math.PI * 2;
    const z = random() * 2 - 1;
    const planar = Math.sqrt(1 - z * z);
    const colorChoice = random();
    const color = colorChoice > 0.94 ? warm : colorChoice > 0.52 ? white : cold;
    const brightness = 0.42 + random() * 0.58;

    positions[index * 3] = Math.cos(theta) * planar * radius;
    positions[index * 3 + 1] = z * radius;
    positions[index * 3 + 2] = Math.sin(theta) * planar * radius;
    colors[index * 3] = color.r * brightness;
    colors[index * 3 + 1] = color.g * brightness;
    colors[index * 3 + 2] = color.b * brightness;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function createDustGeometry(count: number) {
  const random = seededRandom(32026);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const cold = new THREE.Color("#285b92");
  const warm = new THREE.Color("#9d7646");

  for (let index = 0; index < count; index += 1) {
    const angle = random() * Math.PI * 2;
    const radius = 11 + random() * 23;
    const thickness = (random() - 0.5) * 2.8;
    const color = index % 7 === 0 ? warm : cold;

    positions[index * 3] = Math.cos(angle) * radius;
    positions[index * 3 + 1] = thickness + Math.sin(angle * 2.0) * 1.3;
    positions[index * 3 + 2] = Math.sin(angle) * radius;
    colors[index * 3] = color.r * (0.25 + random() * 0.35);
    colors[index * 3 + 1] = color.g * (0.25 + random() * 0.35);
    colors[index * 3 + 2] = color.b * (0.25 + random() * 0.35);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function StarField({ compact, reducedMotion }: { compact: boolean; reducedMotion: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const starGeometry = useMemo(
    () => createStarGeometry(compact ? 760 : 1650, 2026),
    [compact],
  );
  const dustGeometry = useMemo(
    () => createDustGeometry(compact ? 240 : 660),
    [compact],
  );

  useEffect(
    () => () => {
      starGeometry.dispose();
      dustGeometry.dispose();
    },
    [dustGeometry, starGeometry],
  );

  useFrame((_, delta) => {
    if (!groupRef.current || reducedMotion) return;
    groupRef.current.rotation.y += delta * 0.0025;
  });

  return (
    <group ref={groupRef} rotation={[0.14, 0, -0.18]}>
      <points geometry={starGeometry}>
        <pointsMaterial
          size={compact ? 0.026 : 0.022}
          sizeAttenuation
          transparent
          opacity={0.78}
          depthWrite={false}
          vertexColors
          toneMapped={false}
        />
      </points>
      <points geometry={dustGeometry} rotation={[0.5, 0.25, -0.18]}>
        <pointsMaterial
          size={0.018}
          sizeAttenuation
          transparent
          opacity={0.32}
          depthWrite={false}
          vertexColors
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </points>
    </group>
  );
}

// Prefer the normal caption position. Try the other side and an extra
// line of clearance in dense groups of circuits.
const CAPTION_OFFSETS = [24, -24, 48, -48, 72, -72];

function RaceLabel({
  anchor,
  stations,
  emphasis,
  compact,
  onSelect,
}: {
  anchor: StationAnchor;
  stations: readonly StationAnchor[];
  emphasis: NodeState;
  compact: boolean;
  onSelect: (raceId: string) => void;
}) {
  const labelRef = useRef<HTMLDivElement>(null);
  const opacityRef = useRef(0);
  const { camera, size } = useThree();
  const cameraDirection = useMemo(() => new THREE.Vector3(), []);
  const projected = useMemo(() => new THREE.Vector3(), []);
  const neighbour = useMemo(() => new THREE.Vector3(), []);
  const blockedOffsets = useRef(new Set<number>());
  const placementRef = useRef<AtlasLabelOffset | null>(null);
  const [offsetX, offsetY] = anchor.labelOffset;
  const customStyle = {
    "--atlas-label-x": `${offsetX}px`,
    "--atlas-label-y": `${offsetY}px`,
    "--atlas-leader-length": `${Math.hypot(offsetX, offsetY)}px`,
    "--atlas-leader-angle": `${Math.atan2(offsetY, offsetX)}rad`,
  } as CSSProperties;

  useEffect(() => {
    opacityRef.current = 0;
    placementRef.current = null;
  }, [size.height, size.width]);

  useFrame((_, delta) => {
    if (!labelRef.current) return;
    cameraDirection.copy(camera.position).normalize();
    const frontFacing = isSurfacePointVisible(
      anchor.normal.dot(cameraDirection),
      camera.position.length(),
      EARTH_RADIUS,
    );
    projected.copy(anchor.position).project(camera);
    const safeInsets = getSafeViewportInsets(size, compact);
    const calculatedPlacement =
      frontFacing &&
      isProjectedPointVisible(projected, getProjectedSafePadding(size, compact))
        ? chooseAdaptiveLabelOffset({
            point: projected,
            viewportWidth: size.width,
            viewportHeight: size.height,
            // The short landscape stage uses a centered label below the pin.
            preferred: compact || size.height <= 400 ? [0, 22] : anchor.labelOffset,
            labelWidth: size.height <= 400 ? 80 : 146,
            safeInsets,
          })
        : null;
    const retainedPlacement = placementRef.current;
    const placement =
      frontFacing &&
      emphasis === "selected" &&
      retainedPlacement &&
      isLabelOffsetWithinSafeViewport({
        point: projected,
        viewportWidth: size.width,
        viewportHeight: size.height,
        offset: retainedPlacement,
        labelWidth: 146,
        labelHeight: 26,
        margin: 14,
        safeInsets,
      })
        ? retainedPlacement
        : calculatedPlacement;
    const emphasisOpacity = emphasis === "idle" ? 0.42 : 1;
    const target = placement ? emphasisOpacity : 0;
    opacityRef.current = THREE.MathUtils.damp(
      opacityRef.current,
      target,
      target > opacityRef.current ? 7 : 9,
      delta,
    );
    labelRef.current.style.opacity = opacityRef.current.toFixed(3);
    labelRef.current.style.visibility =
      opacityRef.current < 0.015 ? "hidden" : "visible";
    labelRef.current.style.pointerEvents =
      placement && opacityRef.current > 0.2 ? "auto" : "none";
    labelRef.current.dataset.atlasVisible = placement ? "true" : "false";
    if (placement && (emphasis === "selected" || emphasis === "current")) {
      // Leave room for the 24px caption and the neighbouring pin. Check
      // both sides since Monza has Monaco below and Spielberg above it.
      const blocked = blockedOffsets.current;
      blocked.clear();
      const distance = camera.position.length();
      for (const other of stations) {
        if (
          other === anchor ||
          !isSurfacePointVisible(
            other.normal.dot(cameraDirection),
            distance,
            EARTH_RADIUS,
            0.006,
          )
        ) continue;
        neighbour.copy(other.position).project(camera);
        if (Math.abs(neighbour.x - projected.x) * size.width * 0.5 > 80) continue;
        const dy = (projected.y - neighbour.y) * size.height * 0.5;
        for (const offset of CAPTION_OFFSETS) {
          if (Math.abs(dy - offset) < 18) blocked.add(offset);
        }
      }
      const y = (1 - projected.y) * size.height * 0.5;
      const caption = CAPTION_OFFSETS.find(
        (offset) =>
          !blocked.has(offset) &&
          y + offset >= safeInsets.top + 12 &&
          y + offset <= size.height - safeInsets.bottom - 12,
      );
      labelRef.current.style.setProperty("--atlas-caption-y", `${caption ?? 24}px`);
    }
    if (placement) {
      placementRef.current = placement;
      const [nextX, nextY] = placement;
      labelRef.current.style.setProperty("--atlas-label-x", `${nextX}px`);
      labelRef.current.style.setProperty("--atlas-label-y", `${nextY}px`);
      labelRef.current.style.setProperty(
        "--atlas-leader-length",
        `${Math.hypot(nextX, nextY)}px`,
      );
      labelRef.current.style.setProperty(
        "--atlas-leader-angle",
        `${Math.atan2(nextY, nextX)}rad`,
      );
      labelRef.current.classList.toggle(styles.raceLabelLeft, nextX < 0);
    }
  });

  return (
    <Html
      position={anchor.position}
      center
      calculatePosition={projectLabel}
      zIndexRange={[24, 2]}
      style={{ pointerEvents: "auto" }}
    >
      <div
        ref={labelRef}
        className={`${styles.raceLabelAnchor} ${
          emphasis === "selected" || emphasis === "hovered"
            ? styles.raceLabelActive
            : ""
        } ${offsetX < 0 ? styles.raceLabelLeft : ""}`}
        style={customStyle}
        lang="en"
        data-emphasis={emphasis}
        data-atlas-station-label={anchor.race.id}
        data-atlas-event-id={anchor.race.eventId ?? `${anchor.race.id}-gp-2026`}
        data-atlas-circuit-id={anchor.race.circuitId ?? anchor.race.id}
        data-atlas-region={anchor.race.region}
      >
        <span className={styles.raceLabelLine} aria-hidden="true" />
        <button
          type="button"
          className={styles.raceLabelBody}
          onClick={(event) => {
            event.stopPropagation();
            onSelect(anchor.race.id);
          }}
        >
          <span className={styles.raceLabelName}>{anchor.race.city}</span>
          <span className={styles.raceLabelMeta}>
            R{String(anchor.race.round).padStart(2, "0")}
          </span>
        </button>
      </div>
    </Html>
  );
}

function RaceNode({
  anchor,
  stations,
  state,
  compact,
  revealDelay = 0,
  reducedMotion,
  onSelect,
}: {
  anchor: StationAnchor;
  stations: readonly StationAnchor[];
  state: NodeState;
  compact: boolean;
  revealDelay?: number;
  reducedMotion: boolean;
  onSelect: (raceId: string) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const haloMaterialRef = useRef<THREE.MeshBasicMaterial>(null);
  const ringMaterialRef = useRef<THREE.MeshBasicMaterial>(null);
  const coreMaterialRef = useRef<THREE.MeshStandardMaterial>(null);
  const energyRef = useRef(0);
  const visibilityRef = useRef(0);
  const revealElapsedRef = useRef(
    revealDelay > 0 ? 0 : Number.POSITIVE_INFINITY,
  );
  const { camera, size } = useThree();
  const cameraDirection = useMemo(() => new THREE.Vector3(), []);
  const projected = useMemo(() => new THREE.Vector3(), []);
  const targetColor = useMemo(() => {
    if (state === "selected") return new THREE.Color("#f2d28c");
    if (state === "hovered") return new THREE.Color("#c9e7ff");
    if (state === "current") return new THREE.Color("#d5bd83");
    return new THREE.Color("#b7c0c7");
  }, [state]);
  const quaternion = useMemo(
    () => tangentQuaternion(anchor.normal),
    [anchor.normal],
  );

  useEffect(() => {
    revealElapsedRef.current =
      revealDelay > 0 ? 0 : Number.POSITIVE_INFINITY;
    visibilityRef.current = 0;
  }, [revealDelay]);

  useFrame(({ clock }, delta) => {
    if (revealElapsedRef.current !== Number.POSITIVE_INFINITY) {
      revealElapsedRef.current += delta;
    }
    cameraDirection.copy(camera.position).normalize();
    const surfaceVisible = isSurfacePointVisible(
      anchor.normal.dot(cameraDirection),
      camera.position.length(),
      EARTH_RADIUS,
      0.006,
    );
    projected.copy(anchor.position).project(camera);
    const screenVisible = isProjectedPointVisible(
      projected,
      getProjectedSafePadding(size, compact),
    );
    const revealReady = revealElapsedRef.current >= revealDelay;
    const visibilityTarget =
      revealReady && surfaceVisible && screenVisible ? 1 : 0;
    visibilityRef.current = THREE.MathUtils.damp(
      visibilityRef.current,
      visibilityTarget,
      visibilityTarget > visibilityRef.current ? 5.5 : 7.5,
      delta,
    );

    const target =
      state === "selected"
        ? 1
        : state === "hovered"
          ? 0.62
          : state === "current"
            ? 0.26
            : 0.08;
    energyRef.current = THREE.MathUtils.damp(
      energyRef.current,
      target,
      state === "idle" ? 4 : 7,
      delta,
    );
    const energy = energyRef.current;
    const active = state !== "idle";
    const breath =
      reducedMotion || !active
        ? 1
        : 1 +
          Math.sin(
            clock.elapsedTime * (state === "current" ? 0.34 : 0.78) +
              anchor.race.round * 0.37,
          ) *
            (state === "current" ? 0.018 : 0.025);
    const visibilityValue = visibilityRef.current;
    const targetCorePixels = compact
      ? state === "selected"
        ? 16
        : state === "current"
          ? 15
          : state === "hovered"
            ? 13
            : 8.5
      : state === "selected"
        ? 14
        : state === "current"
          ? 12
          : state === "hovered"
            ? 12
            : 7;
    const pixelScale = getScaleForCssPixels({
      camera,
      size,
      position: anchor.position,
      targetPixels: targetCorePixels,
      baseDiameter: 0.042,
      max: compact ? 1.42 : 1.58,
    });

    if (groupRef.current) {
      groupRef.current.visible = visibilityValue > 0.004;
      groupRef.current.scale.setScalar(pixelScale * breath);
    }
    if (haloMaterialRef.current) {
      haloMaterialRef.current.opacity =
        visibilityValue * (0.028 + energy * 0.12);
      haloMaterialRef.current.color.lerp(
        targetColor,
        1 - Math.exp(-delta * 7),
      );
    }
    if (ringMaterialRef.current) {
      ringMaterialRef.current.opacity =
        visibilityValue * (0.014 + energy * 0.075);
      ringMaterialRef.current.color.lerp(
        targetColor,
        1 - Math.exp(-delta * 7),
      );
    }
    if (coreMaterialRef.current) {
      const luminanceBreath = active ? 1 + (breath - 1) * 1.4 : 1;
      coreMaterialRef.current.opacity =
        visibilityValue * (active ? 0.56 + energy * 0.38 : 0.86);
      coreMaterialRef.current.emissiveIntensity =
        (0.52 + energy * 1.1) * luminanceBreath;
      coreMaterialRef.current.color.lerp(
        targetColor,
        1 - Math.exp(-delta * 7),
      );
      coreMaterialRef.current.emissive.lerp(
        targetColor,
        1 - Math.exp(-delta * 7),
      );
    }
  });

  return (
    <>
      <group
        ref={groupRef}
        position={anchor.position}
        quaternion={quaternion}
        renderOrder={5}
        visible={false}
      >
        <mesh>
          <sphereGeometry args={[0.021, 16, 12]} />
          <meshStandardMaterial
            ref={coreMaterialRef}
            color="#b7c0c7"
            emissive="#b7c0c7"
            emissiveIntensity={0.6}
            roughness={0.25}
            metalness={0.1}
            transparent
            opacity={0}
          />
        </mesh>
        <mesh position={[0, 0, 0.004]}>
          <circleGeometry args={[0.038, 32]} />
          <meshBasicMaterial
            ref={haloMaterialRef}
            color="#b7c0c7"
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
        <mesh position={[0, 0, 0.006]}>
          <ringGeometry args={[0.039, 0.043, 36]} />
          <meshBasicMaterial
            ref={ringMaterialRef}
            color="#b7c0c7"
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      </group>
      {(!compact || state !== "idle") ? (
        <RaceLabel
          anchor={anchor}
          stations={stations}
          emphasis={state}
          compact={compact}
          onSelect={onSelect}
        />
      ) : null}
    </>
  );
}

function EuropeEntryNode({
  normal,
  position,
  hovered,
  compact,
  onSelect,
}: {
  normal: THREE.Vector3;
  position: THREE.Vector3;
  hovered: boolean;
  compact: boolean;
  onSelect: (targetId: string) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const coreMaterialRef = useRef<THREE.MeshStandardMaterial>(null);
  const haloMaterialRef = useRef<THREE.MeshBasicMaterial>(null);
  const ringMaterialRef = useRef<THREE.MeshBasicMaterial>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const visibilityRef = useRef(0);
  const { camera, size } = useThree();
  const cameraDirection = useMemo(() => new THREE.Vector3(), []);
  const projected = useMemo(() => new THREE.Vector3(), []);
  const quaternion = useMemo(() => tangentQuaternion(normal), [normal]);
  const warm = useMemo(() => new THREE.Color("#e2c988"), []);

  useEffect(() => {
    visibilityRef.current = 0;
  }, [size.height, size.width]);

  useFrame((_, delta) => {
    cameraDirection.copy(camera.position).normalize();
    const frontFacing = isSurfacePointVisible(
      normal.dot(cameraDirection),
      camera.position.length(),
      EARTH_RADIUS,
    );
    projected.copy(position).project(camera);
    const placement =
      frontFacing &&
      isProjectedPointVisible(projected, getProjectedSafePadding(size, compact))
        ? chooseAdaptiveLabelOffset({
            point: projected,
            viewportWidth: size.width,
            viewportHeight: size.height,
            preferred: [0, -23],
            labelWidth: 68,
            safeInsets: getSafeViewportInsets(size, compact),
          })
        : null;
    const target = placement ? 1 : 0;
    visibilityRef.current = THREE.MathUtils.damp(
      visibilityRef.current,
      target,
      target > visibilityRef.current ? 5.5 : 8,
      delta,
    );
    const value = visibilityRef.current;
    const energy = hovered ? 0.66 : 0.46;
    const targetColor = warm;
    if (groupRef.current) {
      groupRef.current.visible = value > 0.004;
      groupRef.current.scale.setScalar(0.98 + energy * 0.08);
    }
    if (coreMaterialRef.current) {
      coreMaterialRef.current.opacity = value * (0.65 + energy * 0.25);
      coreMaterialRef.current.emissiveIntensity = 0.62 + energy * 0.85;
      coreMaterialRef.current.color.lerp(targetColor, 1 - Math.exp(-delta * 7));
      coreMaterialRef.current.emissive.lerp(targetColor, 1 - Math.exp(-delta * 7));
    }
    if (haloMaterialRef.current) {
      haloMaterialRef.current.opacity = value * (0.04 + energy * 0.1);
      haloMaterialRef.current.color.lerp(targetColor, 1 - Math.exp(-delta * 7));
    }
    if (ringMaterialRef.current) {
      ringMaterialRef.current.opacity = value * (0.025 + energy * 0.07);
      ringMaterialRef.current.color.lerp(targetColor, 1 - Math.exp(-delta * 7));
    }
    if (labelRef.current) {
      labelRef.current.style.opacity = value.toFixed(3);
      labelRef.current.style.visibility = value < 0.015 ? "hidden" : "visible";
      labelRef.current.style.pointerEvents = value > 0.2 ? "auto" : "none";
      if (placement) {
        const [nextX, nextY] = placement;
        labelRef.current.style.setProperty("--atlas-region-x", `${nextX}px`);
        labelRef.current.style.setProperty("--atlas-region-y", `${nextY}px`);
        labelRef.current.style.setProperty(
          "--atlas-region-line-length",
          `${Math.hypot(nextX, nextY)}px`,
        );
        labelRef.current.style.setProperty(
          "--atlas-region-line-angle",
          `${Math.atan2(nextY, nextX)}rad`,
        );
        labelRef.current.classList.toggle(styles.regionLabelLeft, nextX < 0);
      }
    }
  });

  return (
    <>
      <group
        ref={groupRef}
        position={position}
        quaternion={quaternion}
        visible={false}
      >
        <mesh>
          <sphereGeometry args={[0.024, 18, 14]} />
          <meshStandardMaterial
            ref={coreMaterialRef}
            color="#e2c988"
            emissive="#d8bd79"
            emissiveIntensity={0.8}
            roughness={0.3}
            transparent
            opacity={0}
          />
        </mesh>
        <mesh position={[0, 0, 0.004]}>
          <circleGeometry args={[0.044, 36]} />
          <meshBasicMaterial
            ref={haloMaterialRef}
            color="#c4dcf0"
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
        <mesh position={[0, 0, 0.006]}>
          <ringGeometry args={[0.045, 0.049, 40]} />
          <meshBasicMaterial
            ref={ringMaterialRef}
            color="#e0c784"
            transparent
            opacity={0}
            depthWrite={false}
          />
        </mesh>
      </group>
      <Html
        position={position}
        center
        calculatePosition={projectLabel}
        zIndexRange={[26, 3]}
        style={{ pointerEvents: "auto" }}
      >
        <div ref={labelRef} className={styles.regionLabelAnchor}>
          <span className={styles.regionLabelLine} aria-hidden="true" />
          <button
            type="button"
            className={styles.regionLabel}
            lang="en"
            data-atlas-target={EUROPE_ENTRY_ID}
            onClick={(event) => {
              event.stopPropagation();
              onSelect(EUROPE_ENTRY_ID);
            }}
          >
            Europe
          </button>
        </div>
      </Html>
    </>
  );
}

function FocusParticles({
  focusPosition,
  level,
  reducedMotion,
  compact,
}: {
  focusPosition: THREE.Vector3 | null;
  level: "current" | "hovered" | "selected" | null;
  reducedMotion: boolean;
  compact: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const materialRef = useRef<THREE.PointsMaterial>(null);
  const ringMaterialRef = useRef<THREE.MeshBasicMaterial>(null);
  const strengthRef = useRef(0);
  const targetPosition = useMemo(() => new THREE.Vector3(), []);
  const targetQuaternion = useMemo(() => new THREE.Quaternion(), []);
  const { camera, size } = useThree();
  const count = 40;
  const { geometry, radii, angles, heights, speeds } = useMemo(() => {
    const random = seededRandom(22610);
    const positions = new Float32Array(count * 3);
    const localRadii = new Float32Array(count);
    const localAngles = new Float32Array(count);
    const localHeights = new Float32Array(count);
    const localSpeeds = new Float32Array(count);
    const bufferGeometry = new THREE.BufferGeometry();

    for (let index = 0; index < count; index += 1) {
      localRadii[index] = 0.018 + random() * 0.037;
      localAngles[index] = random() * Math.PI * 2;
      localHeights[index] = (random() - 0.5) * 0.026;
      localSpeeds[index] = 0.32 + random() * 0.58;
    }
    bufferGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return {
      geometry: bufferGeometry,
      radii: localRadii,
      angles: localAngles,
      heights: localHeights,
      speeds: localSpeeds,
    };
  }, []);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(({ clock }, delta) => {
    const targetStrength = compact
      ? level === "selected"
        ? 0.52
        : level === "hovered"
          ? 0.34
          : level === "current"
            ? 0.26
            : 0
      : level === "selected"
        ? 1
        : level === "hovered"
          ? 0.62
          : level === "current"
            ? 0.42
            : 0;
    strengthRef.current = THREE.MathUtils.damp(
      strengthRef.current,
      targetStrength,
      targetStrength > strengthRef.current ? 5.5 : 7.5,
      delta,
    );
    const strength = strengthRef.current;

    if (focusPosition) {
      targetPosition.copy(focusPosition).setLength(NODE_RADIUS + 0.012);
      targetQuaternion.copy(tangentQuaternion(targetPosition.clone().normalize()));
    }

    if (groupRef.current) {
      groupRef.current.position.lerp(targetPosition, 1 - Math.exp(-delta * 8));
      groupRef.current.quaternion.slerp(targetQuaternion, 1 - Math.exp(-delta * 8));
      groupRef.current.visible = strength > 0.008;
      groupRef.current.scale.setScalar(
        getScaleForCssPixels({
          camera,
          size,
          position: targetPosition,
          targetPixels:
            compact && level === "selected"
              ? 28
              : compact
                ? 24
                : level === "selected"
                  ? 36
                  : 28,
          baseDiameter: 0.086,
          min: 0.35,
          max: compact ? 1.28 : 1.5,
        }),
      );
    }
    if (materialRef.current) {
      materialRef.current.opacity = strength * (compact ? 0.1 : 0.2);
    }
    if (ringMaterialRef.current) {
      ringMaterialRef.current.opacity = strength * (compact ? 0.055 : 0.1);
    }

    const attribute = geometry.getAttribute("position") as THREE.BufferAttribute;
    const positions = attribute.array as Float32Array;
    const elapsed = reducedMotion ? 0 : clock.elapsedTime;
    for (let index = 0; index < count; index += 1) {
      const convergence = THREE.MathUtils.lerp(1, 0.62, strength);
      const radius = radii[index] * convergence;
      const angle = angles[index] + elapsed * speeds[index] * (0.2 + strength * 0.75);
      positions[index * 3] = Math.cos(angle) * radius;
      positions[index * 3 + 1] = Math.sin(angle) * radius;
      positions[index * 3 + 2] = heights[index] + Math.sin(angle * 2.3) * 0.004;
    }
    attribute.needsUpdate = true;
  });

  return (
    <group ref={groupRef} visible={false}>
      <points geometry={geometry}>
        <pointsMaterial
          ref={materialRef}
          color="#ffd993"
          size={0.0075}
          sizeAttenuation
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <mesh position={[0, 0, -0.002]}>
        <ringGeometry args={[0.039, 0.043, 48]} />
        <meshBasicMaterial
          ref={ringMaterialRef}
          color="#95c9ff"
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}

const HOVER_RADIUS = 12;
const TOUCH_RADIUS = 22;

function GlobePicking({
  targets,
  resetKey,
  compact,
  onHoverTarget,
  onSelectTarget,
}: {
  targets: readonly InteractiveTarget[];
  resetKey: string;
  compact: boolean;
  onHoverTarget: (targetId: string | null) => void;
  onSelectTarget: (targetId: string) => void;
}) {
  const { camera, gl, size } = useThree();
  const pointerNdc = useRef(new THREE.Vector2(99, 99));
  const pointerInside = useRef(false);
  const pointerDown = useRef<{
    x: number;
    y: number;
    at: number;
    targetId: string | null;
  } | null>(null);
  const draggingRef = useRef(false);
  const stableIdRef = useRef<string | null>(null);
  const stableSinceRef = useRef(0);
  const pendingIdRef = useRef<string | null>(null);
  const pendingSinceRef = useRef(0);
  const missSinceRef = useRef<number | null>(null);
  const lastReportedIdRef = useRef<string | null>(null);
  const suspendUntilRef = useRef(0);
  const projected = useMemo(() => new THREE.Vector3(), []);
  const cameraDirection = useMemo(() => new THREE.Vector3(), []);
  const padding = useMemo(() => getProjectedSafePadding(size, compact), [size, compact]);

  const reportTarget = useCallback(
    (targetId: string | null) => {
      if (lastReportedIdRef.current === targetId) return;
      lastReportedIdRef.current = targetId;
      onHoverTarget(targetId);
    },
    [onHoverTarget],
  );

  // Measure distance in CSS pixels so the touch area doesn't shrink near
  // the horizon or with zoom. Never let a pin on the far side win a tap.
  const resolveNearestTarget = useCallback(() => {
    const cameraDistance = camera.position.length();
    cameraDirection.copy(camera.position).normalize();
    let closest: { id: string; distance: number } | null = null;
    let stableDistance = Infinity;
    for (const target of targets) {
      if (!isSurfacePointVisible(
        target.normal.dot(cameraDirection), cameraDistance, EARTH_RADIUS, 0.006,
      )) continue;
      projected.copy(target.position).project(camera);
      if (!isProjectedPointVisible(projected, padding)) continue;
      const distance = Math.hypot(
        (projected.x - pointerNdc.current.x) * size.width * 0.5,
        (projected.y - pointerNdc.current.y) * size.height * 0.5,
      );
      if (target.id === stableIdRef.current) stableDistance = distance;
      if (!closest || distance < closest.distance) closest = { id: target.id, distance };
    }
    return { closest, stableDistance };
  }, [camera, cameraDirection, padding, projected, size, targets]);

  useEffect(() => {
    pointerInside.current = false;
    pointerDown.current = null;
    draggingRef.current = false;
    stableIdRef.current = null;
    stableSinceRef.current = 0;
    pendingIdRef.current = null;
    missSinceRef.current = null;
    suspendUntilRef.current = performance.now() + 420;
    reportTarget(null);
  }, [reportTarget, resetKey]);

  useEffect(() => {
    const canvas = gl.domElement;
    const updatePointer = (event: PointerEvent) => {
      const bounds = canvas.getBoundingClientRect();
      pointerNdc.current.set(
        ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
        -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
      );
      pointerInside.current = event.pointerType !== "touch" && performance.now() >= suspendUntilRef.current;
    };
    const handleMove = (event: PointerEvent) => {
      updatePointer(event);
      const start = pointerDown.current;
      const dragThreshold = event.pointerType === "touch" ? 12 : 6;
      if (
        start &&
        Math.hypot(event.clientX - start.x, event.clientY - start.y) >
          dragThreshold
      ) {
        draggingRef.current = true;
      }
    };
    const handleLeave = () => {
      pointerInside.current = false;
      pointerDown.current = null;
      draggingRef.current = false;
      canvas.style.cursor = "grab";
    };
    const handleDown = (event: PointerEvent) => {
      updatePointer(event);
      if (!event.isPrimary || event.button !== 0) {
        pointerDown.current = null;
        return;
      }
      // Lock the pin under the finger before the camera can move. A drag,
      // second finger or cancelled gesture discards the pending selection.
      const { closest } = resolveNearestTarget();
      const radius = event.pointerType === "touch" ? TOUCH_RADIUS : HOVER_RADIUS;
      pointerDown.current = {
        x: event.clientX,
        y: event.clientY,
        at: performance.now(),
        targetId: closest && closest.distance <= radius ? closest.id : null,
      };
      draggingRef.current = false;
      canvas.style.cursor = "grabbing";
    };
    const handleUp = (event: PointerEvent) => {
      updatePointer(event);
      const start = pointerDown.current;
      const wasDragging = draggingRef.current;
      pointerDown.current = null;
      draggingRef.current = false;
      const tapThreshold = event.pointerType === "touch" ? 10 : 7;
      if (
        start?.targetId &&
        !wasDragging &&
        Math.hypot(event.clientX - start.x, event.clientY - start.y) < tapThreshold &&
        performance.now() - start.at < 520
      ) {
        onSelectTarget(start.targetId);
      }
      canvas.style.cursor = start?.targetId ? "pointer" : "grab";
    };

    canvas.addEventListener("pointermove", handleMove);
    canvas.addEventListener("pointerleave", handleLeave);
    canvas.addEventListener("pointerdown", handleDown);
    canvas.addEventListener("pointerup", handleUp);
    canvas.addEventListener("pointercancel", handleLeave);
    canvas.style.cursor = "grab";

    return () => {
      canvas.removeEventListener("pointermove", handleMove);
      canvas.removeEventListener("pointerleave", handleLeave);
      canvas.removeEventListener("pointerdown", handleDown);
      canvas.removeEventListener("pointerup", handleUp);
      canvas.removeEventListener("pointercancel", handleLeave);
      canvas.style.cursor = "";
    };
  }, [gl, onSelectTarget, resolveNearestTarget]);

  useFrame(() => {
    const now = performance.now();
    if (now < suspendUntilRef.current) return;
    if (draggingRef.current) return;

    const { closest, stableDistance } = pointerInside.current
      ? resolveNearestTarget()
      : { closest: null, stableDistance: Infinity };
    const acquire = HOVER_RADIUS;
    const release = acquire * 1.45;
    const stableId = stableIdRef.current;
    const stableAge = now - stableSinceRef.current;

    if (!stableId) {
      if (closest && closest.distance <= acquire) {
        if (pendingIdRef.current !== closest.id) {
          pendingIdRef.current = closest.id;
          pendingSinceRef.current = now;
        } else if (now - pendingSinceRef.current >= 90) {
          stableIdRef.current = closest.id;
          stableSinceRef.current = now;
          pendingIdRef.current = null;
          missSinceRef.current = null;
          reportTarget(closest.id);
        }
      } else {
        pendingIdRef.current = null;
      }
    } else if (closest?.id === stableId && closest.distance <= release) {
      pendingIdRef.current = null;
      missSinceRef.current = null;
    } else if (closest && closest.distance <= acquire) {
      const switchMargin = acquire * 0.15;
      const hasClearAdvantage =
        stableDistance > release || stableDistance - closest.distance >= switchMargin;
      if (hasClearAdvantage && stableAge >= 220) {
        if (pendingIdRef.current !== closest.id) {
          pendingIdRef.current = closest.id;
          pendingSinceRef.current = now;
        } else if (now - pendingSinceRef.current >= 110) {
          stableIdRef.current = closest.id;
          stableSinceRef.current = now;
          pendingIdRef.current = null;
          missSinceRef.current = null;
          reportTarget(closest.id);
        }
      } else {
        pendingIdRef.current = null;
      }
      missSinceRef.current = null;
    } else {
      pendingIdRef.current = null;
      const remainsInsideRelease =
        closest !== null && stableDistance <= release;
      if (remainsInsideRelease) {
        missSinceRef.current = null;
      } else if (missSinceRef.current === null) {
        missSinceRef.current = now;
      } else if (stableAge >= 220 && now - missSinceRef.current >= 180) {
        stableIdRef.current = null;
        stableSinceRef.current = 0;
        missSinceRef.current = null;
        reportTarget(null);
      }
    }

    if (!pointerDown.current) {
      gl.domElement.style.cursor = stableIdRef.current ? "pointer" : "grab";
    }
  });

  return null;
}

function SubtleBloom({ enabled, strength }: { enabled: boolean; strength: number }) {
  const { size } = useThree();
  const pass = useMemo(
    () => new UnrealBloomPass(new THREE.Vector2(1, 1), 0.12, 0.22, 1.22),
    [],
  );

  useEffect(() => {
    pass.setSize(size.width, size.height);
  }, [pass, size]);

  useEffect(() => {
    pass.strength = strength;
  }, [pass, strength]);

  useEffect(() => () => pass.dispose(), [pass]);

  if (!enabled) return null;

  return (
    <Effects multisamping={2} disableGamma>
      <primitive object={pass} />
    </Effects>
  );
}

function RendererCalibration({ exposure }: { exposure: number }) {
  const { gl } = useThree();

  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = exposure;
  }, [exposure, gl]);

  return null;
}

function AtlasScene({
  races,
  hoveredTargetId,
  hoveredRace,
  selectedRace,
  currentRace,
  autoFocusRace,
  autoFocusVersion,
  viewMode,
  navigationVersion,
  reducedMotion,
  compact,
  renderSettings,
  onHoverTarget,
  onSelectTarget,
  onSceneReady,
  fitGlobe,
  performanceMode,
}: SceneProps) {
  const stationAnchors = useMemo<StationAnchor[]>(
    () =>
      races.map((race) => {
        const position = latLonToVector3(
          race.latitude,
          race.longitude,
          NODE_RADIUS,
        );
        return {
          race,
          position,
          normal: position.clone().normalize(),
          labelOffset:
            EUROPE_LABEL_OFFSETS[race.id] ??
            DEFAULT_LABEL_OFFSETS[race.id] ??
            [58, -20],
        };
      }),
    [races],
  );
  const anchorMap = useMemo(
    () => new Map(stationAnchors.map((anchor) => [anchor.race.id, anchor])),
    [stationAnchors],
  );
  const europeAnchors = useMemo(
    () =>
      stationAnchors.filter(
        (anchor) => anchor.race.region === EUROPE_REGION,
      ),
    [stationAnchors],
  );
  const europeNormal = useMemo(() => {
    const result = new THREE.Vector3();
    for (const anchor of europeAnchors) result.add(anchor.normal);
    return result.normalize();
  }, [europeAnchors]);
  const europeEntry = useMemo<InteractiveTarget>(
    () => ({
      id: EUROPE_ENTRY_ID,
      normal: europeNormal,
      position: europeNormal.clone().multiplyScalar(NODE_RADIUS),
    }),
    [europeNormal],
  );
  const isEuropeContext =
    viewMode === "europe-focus" ||
    (viewMode === "station-focus" &&
      selectedRace?.region === EUROPE_REGION);
  // The region replaces the station at world scale. Render and hit testing
  // must agree, otherwise an invisible Europe target still captures taps.
  const europeOverview =
    viewMode === "global" && (selectedRace ?? currentRace).region === EUROPE_REGION;
  const currentFocusAnchor = anchorMap.get(currentRace.id) ?? null;
  const solarDirection = useAtlasSolarDirection(renderSettings, autoFocusVersion);
  const activeFocusAnchor = europeOverview ? europeEntry : selectedRace
    ? anchorMap.get(selectedRace.id) ?? null
    : hoveredTargetId === EUROPE_ENTRY_ID
      ? europeEntry
      : hoveredRace
        ? anchorMap.get(hoveredRace.id) ?? null
        : currentFocusAnchor;
  const focusLevel = selectedRace
    ? "selected"
    : hoveredTargetId || hoveredRace
      ? "hovered"
      : currentFocusAnchor
        ? "current"
      : null;

  useEffect(() => {
    onSceneReady();
  }, [onSceneReady]);
  // Share one set of pins between rendering and picking. In station view
  // the user can rotate to any circuit without leaving the current focus.
  const visibleStations = useMemo(() => {
    if (europeOverview) return [];
    if (viewMode === "europe-focus") return europeAnchors;
    if (viewMode === "station-focus") return stationAnchors;
    return stationAnchors.filter((anchor) => anchor.race.region !== EUROPE_REGION);
  }, [europeOverview, viewMode, europeAnchors, stationAnchors]);
  const interactiveTargets = useMemo<InteractiveTarget[]>(() => {
    if (europeOverview) return [europeEntry];
    return visibleStations.map((anchor) => ({
      id: anchor.race.id,
      normal: anchor.normal,
      position: anchor.position,
    }));
  }, [europeOverview, europeEntry, visibleStations]);

  return (
    <>
      <color attach="background" args={["#01040a"]} />
      <fog attach="fog" args={["#01040a", 15, 39]} />
      <ViewportSync compact={compact} fitGlobe={fitGlobe} />
      <RendererCalibration exposure={renderSettings.exposure} />
      <ambientLight intensity={0.14} />
      <SolarDirectionalLight sunDirection={solarDirection} />
      <StarField compact={compact} reducedMotion={reducedMotion} />
      <EarthSystem
        focusNormal={activeFocusAnchor?.normal ?? null}
        focusLevel={focusLevel === "selected" ? 0.58 : focusLevel ? 0.32 : 0}
        reducedMotion={reducedMotion}
        compact={compact}
        highDetail={isEuropeContext && !performanceMode}
        sunDirection={solarDirection}
        debugDayTexture={renderSettings.dayTextureDebug}
        renderSettings={renderSettings}
      />
      <EuropePlate active={isEuropeContext} reducedMotion={reducedMotion} />
      {visibleStations.map((anchor) => {
        const { race } = anchor;
        const hovered = hoveredTargetId === race.id;
        const selected = selectedRace?.id === race.id;
        const current = currentRace.id === race.id;
        const nodeState: NodeState = selected
          ? "selected"
          : hovered
            ? "hovered"
            : current
              ? "current"
              : "idle";
        return (
          <RaceNode
            key={race.id}
            anchor={anchor}
            stations={visibleStations}
            state={nodeState}
            compact={compact}
            revealDelay={
              viewMode === "europe-focus" && race.region === EUROPE_REGION
                ? 0.34 + (race.round % 3) * 0.04
                : 0
            }
            reducedMotion={reducedMotion}
            onSelect={onSelectTarget}
          />
        );
      })}
      {europeOverview && <EuropeEntryNode
        normal={europeEntry.normal}
        position={europeEntry.position}
        hovered={hoveredTargetId === EUROPE_ENTRY_ID}
        compact={compact}
        onSelect={onSelectTarget}
      />}
      <FocusParticles
        focusPosition={activeFocusAnchor?.position ?? null}
        level={focusLevel}
        reducedMotion={reducedMotion}
        compact={compact}
      />
      <GlobePicking
        targets={interactiveTargets}
        resetKey={`${viewMode}:${navigationVersion}`}
        compact={compact}
        onHoverTarget={onHoverTarget}
        onSelectTarget={onSelectTarget}
      />
      <AtlasControls
        viewMode={viewMode}
        navigationVersion={navigationVersion}
        hoveredTargetId={hoveredTargetId}
        selectedRace={selectedRace}
        autoFocusRace={autoFocusRace}
        autoFocusVersion={autoFocusVersion}
        europeNormal={europeNormal}
        reducedMotion={reducedMotion}
        compact={compact}
      />
      {!performanceMode && <SubtleBloom
        enabled={!compact && !reducedMotion && !renderSettings.dayTextureDebug}
        strength={renderSettings.bloomStrength}
      />}
    </>
  );
}

/** CPU frame intervals and renderer counters, not GPU timings or device FPS. */
function AtlasDiagnostics() {
  const { gl } = useThree();
  const first = useRef(true);
  const previous = useRef(0);
  useEffect(() => {
    const canvas = gl.domElement;
    canvas.dataset.atlasMountedAt = String(performance.now());
    return () => { canvas.dataset.atlasDisposedAt = String(performance.now()); };
  }, [gl]);
  useFrame(() => {
    const canvas = gl.domElement;
    const now = performance.now();
    if (first.current) {
      first.current = false;
      // The following RAF observes a completed submission, after this render.
      requestAnimationFrame(() => { canvas.dataset.atlasFirstFrameAt = String(performance.now()); });
    }
    if (previous.current) canvas.dataset.atlasFrameInterval = String(now - previous.current);
    previous.current = now;
    canvas.dataset.atlasDrawCalls = String(gl.info.render.calls);
    canvas.dataset.atlasTextures = String(gl.info.memory.textures);
    canvas.dataset.atlasGeometries = String(gl.info.memory.geometries);
  });
  return null;
}

export function AtlasGlobe(props: AtlasGlobeProps) {
  const [initialCamera] = useState(() =>
    latLonToVector3(31, 5, props.compact ? MOBILE_GLOBAL_DISTANCE : 7.45),
  );

  return (
    <Canvas
      className={styles.canvas}
      frameloop={props.active ? "always" : "never"}
      dpr={props.compact ? [1, 1.25] : [1, 1.7]}
      camera={{
        position: initialCamera.toArray(),
        fov: 36,
        near: 0.1,
        far: 80,
      }}
      gl={{
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: ATLAS_RENDER_DEFAULTS.exposure,
      }}
      onCreated={({ gl }) => {
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.setClearColor("#01040a", 1);
      }}
    >
      <Suspense fallback={null}>
        <AtlasScene {...props} />
        {props.diagnostics && <AtlasDiagnostics />}
      </Suspense>
    </Canvas>
  );
}
