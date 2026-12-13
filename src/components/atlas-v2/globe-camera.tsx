import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import type { SeasonRace } from "@/lib/atlas/season-2026";
import { latLonToVector3 } from "@/lib/atlas/geo";
import type { AtlasViewMode } from "./view";
import {
  EARTH_RADIUS,
  MOBILE_GLOBAL_DISTANCE,
  CAMERA_FAR_DISTANCE,
  CAMERA_NEAR_DISTANCE,
  EUROPE_REGION,
} from "./scene-constants";

const MOBILE_DIAMETER_FRACTION = 0.7;

// Project the tangent to the sphere. Reserve vertical space on short screens.
function mobileFieldOfView(width: number, height: number) {
  const diameter = Math.min(width * MOBILE_DIAMETER_FRACTION, height * 0.9);
  const tangent =
    EARTH_RADIUS / Math.sqrt(MOBILE_GLOBAL_DISTANCE ** 2 - EARTH_RADIUS ** 2);
  return THREE.MathUtils.radToDeg(2 * Math.atan2(height * tangent, diameter));
}

// Keep text at native CSS size. Only its position follows the projected point.
export function AtlasControls({
  onOrbit,
  onEuropeCloseUp,
  viewMode,
  navigationVersion,
  hoveredTargetId,
  selectedRace,
  autoFocusRace,
  autoFocusVersion,
  europeNormal,
  reducedMotion,
  compact,
}: {
  onOrbit: (navigationVersion: number) => void;
  onEuropeCloseUp: (expanded: boolean) => void;
  viewMode: AtlasViewMode;
  navigationVersion: number;
  hoveredTargetId: string | null;
  selectedRace: SeasonRace | null;
  autoFocusRace: SeasonRace | null;
  autoFocusVersion: number;
  europeNormal: THREE.Vector3;
  reducedMotion: boolean;
  compact: boolean;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const interactingRef = useRef(false);
  const orbitVersion = useRef<number | null>(null);
  const europeCloseUp = useRef(false);
  const autoRotateSpeedRef = useRef(0);
  const idleCooldownRef = useRef(0);
  const flightRef = useRef<{
    fromDirection: THREE.Vector3;
    fromDistance: number;
    toDistance: number;
    fromTarget: THREE.Vector3;
    rotation: THREE.Quaternion;
    elapsed: number;
    duration: number;
  } | null>(null);
  const hoverBaseDistanceRef = useRef<number | null>(null);
  const hoverDistanceTargetRef = useRef<number | null>(null);
  const appliedAutoFocusRef = useRef(0);
  const appliedNavigationRef = useRef<number | null>(null);
  const zeroTarget = useMemo(() => new THREE.Vector3(), []);
  const frameDirection = useMemo(() => new THREE.Vector3(), []);
  const frameRotation = useMemo(() => new THREE.Quaternion(), []);

  const europeanStation =
    viewMode === "station-focus" && selectedRace?.region === EUROPE_REGION;
  const modeRange =
    viewMode === "global"
      ? { min: CAMERA_NEAR_DISTANCE, max: CAMERA_FAR_DISTANCE }
      : viewMode === "europe-focus"
        ? { min: 2.8, max: 6.4 }
        : { min: europeanStation ? 2.8 : 4.25, max: 5.85 };

  useEffect(() => {
    const hasNewNavigation = appliedNavigationRef.current !== navigationVersion;
    const hasNewAutoFocus =
      viewMode === "global" &&
      Boolean(autoFocusRace) &&
      autoFocusVersion > appliedAutoFocusRef.current;
    if (!hasNewNavigation && !hasNewAutoFocus) return;

    appliedNavigationRef.current = navigationVersion;
    if (hasNewAutoFocus) appliedAutoFocusRef.current = autoFocusVersion;

    const controls = controlsRef.current;
    const homeNormal = latLonToVector3(31, 5, 1).normalize();
    const autoFocusNormal =
      autoFocusRace?.region === EUROPE_REGION
        ? europeNormal
        : autoFocusRace
          ? latLonToVector3(
              autoFocusRace.latitude,
              autoFocusRace.longitude,
              1,
            ).normalize()
          : homeNormal;
    const desiredNormal = hasNewAutoFocus
      ? autoFocusNormal
      : viewMode === "global"
        ? homeNormal
        : viewMode === "europe-focus"
          ? europeNormal
          : selectedRace
            ? latLonToVector3(
                selectedRace.latitude,
                selectedRace.longitude,
                1,
              ).normalize()
            : europeNormal;
    const globalDistance = compact
      ? MOBILE_GLOBAL_DISTANCE
      : hasNewAutoFocus
        ? autoFocusRace?.region === EUROPE_REGION
          ? 5.35
          : 5.25
        : 7.45;
    const desiredDistance =
      viewMode === "global"
        ? globalDistance
        : viewMode === "europe-focus"
          ? 3.15
          : europeanStation
            ? 3.04
            : 4.58;

    if (controls) {
      controls.minDistance = modeRange.min;
      controls.maxDistance = modeRange.max;
    }
    hoverBaseDistanceRef.current = null;
    hoverDistanceTargetRef.current = null;
    interactingRef.current = false;
    autoRotateSpeedRef.current = 0;
    idleCooldownRef.current = viewMode === "global" ? 1.15 : 0;

    if (reducedMotion) {
      camera.position.copy(desiredNormal).multiplyScalar(desiredDistance);
      controls?.target.copy(zeroTarget);
      controls?.update();
      flightRef.current = null;
    } else {
      const fromDirection = camera.position.clone().normalize();
      flightRef.current = {
        fromDirection,
        fromDistance: camera.position.length(),
        toDistance: desiredDistance,
        fromTarget: controls?.target.clone() ?? zeroTarget.clone(),
        rotation: new THREE.Quaternion().setFromUnitVectors(
          fromDirection,
          desiredNormal,
        ),
        elapsed: 0,
        duration: viewMode === "global" ? 1.35 : 1.18,
      };
    }
  }, [
    autoFocusRace,
    autoFocusVersion,
    camera,
    compact,
    europeNormal,
    modeRange.max,
    modeRange.min,
    navigationVersion,
    reducedMotion,
    selectedRace,
    europeanStation,
    viewMode,
    zeroTarget,
  ]);

  useEffect(() => {
    if (viewMode !== "global" || flightRef.current) {
      hoverBaseDistanceRef.current = null;
      hoverDistanceTargetRef.current = null;
      return;
    }

    if (hoveredTargetId) {
      if (hoverBaseDistanceRef.current === null) {
        hoverBaseDistanceRef.current = camera.position.length();
      }
      hoverDistanceTargetRef.current = Math.max(
        CAMERA_NEAR_DISTANCE,
        hoverBaseDistanceRef.current - 0.1,
      );
    } else if (hoverBaseDistanceRef.current !== null) {
      hoverDistanceTargetRef.current = hoverBaseDistanceRef.current;
    }
  }, [camera, hoveredTargetId, navigationVersion, viewMode]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    idleCooldownRef.current = Math.max(0, idleCooldownRef.current - delta);
    const waitingForIdle = idleCooldownRef.current > 0;
    const shouldPause =
      reducedMotion ||
      interactingRef.current ||
      waitingForIdle ||
      Boolean(flightRef.current) ||
      viewMode !== "global";
    const desiredAutoSpeed = shouldPause ? 0 : hoveredTargetId ? 0.055 : 0.19;
    autoRotateSpeedRef.current = THREE.MathUtils.damp(
      autoRotateSpeedRef.current,
      desiredAutoSpeed,
      2.2,
      delta,
    );
    controls.autoRotate = !reducedMotion;
    controls.autoRotateSpeed = autoRotateSpeedRef.current;

    const flight = flightRef.current;
    if (flight && !interactingRef.current) {
      flight.elapsed = Math.min(flight.duration, flight.elapsed + delta);
      const linearProgress = flight.elapsed / flight.duration;
      const progress =
        linearProgress < 0.5
          ? 4 * linearProgress * linearProgress * linearProgress
          : 1 - Math.pow(-2 * linearProgress + 2, 3) / 2;
      frameRotation.identity().slerp(flight.rotation, progress);
      frameDirection
        .copy(flight.fromDirection)
        .applyQuaternion(frameRotation)
        .normalize();
      camera.position
        .copy(frameDirection)
        .multiplyScalar(
          THREE.MathUtils.lerp(
            flight.fromDistance,
            flight.toDistance,
            progress,
          ),
        );
      controls.target.lerpVectors(flight.fromTarget, zeroTarget, progress);
      controls.update();
      if (linearProgress >= 1) flightRef.current = null;
    } else if (
      hoverDistanceTargetRef.current !== null &&
      !interactingRef.current &&
      viewMode === "global" &&
      !reducedMotion
    ) {
      const currentDistance = camera.position.length();
      const nextDistance = THREE.MathUtils.damp(
        currentDistance,
        hoverDistanceTargetRef.current,
        4.2,
        delta,
      );
      camera.position.normalize().multiplyScalar(nextDistance);
      if (
        !hoveredTargetId &&
        Math.abs(nextDistance - hoverDistanceTargetRef.current) < 0.006
      ) {
        hoverBaseDistanceRef.current = null;
        hoverDistanceTargetRef.current = null;
      }
    }

    // Wait for the close-up flight to finish before revealing any individual
    // circuits. Recheck the real camera on interruption, zoom and rotation.
    // Wider exit thresholds keep pinch gestures from flickering at the edge.
    const europeView = viewMode === "europe-focus" || europeanStation;
    if (!europeView && !europeCloseUp.current) return;
    const distance = camera.position.length();
    const facing = camera.position.dot(europeNormal) / distance;
    const near =
      europeView &&
      (europeCloseUp.current
        ? distance < 3.85 && facing > 0.88
        : !flightRef.current && distance < 3.4 && facing > 0.96);
    if (near !== europeCloseUp.current) {
      europeCloseUp.current = near;
      onEuropeCloseUp(near);
    }
  }, -2);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={compact ? 0.09 : 0.065}
      rotateSpeed={compact ? 0.25 : 0.42}
      zoomSpeed={0.65}
      minDistance={modeRange.min}
      maxDistance={modeRange.max}
      minPolarAngle={0.12}
      maxPolarAngle={Math.PI - 0.12}
      onChange={() => {
        // Observe actual user-driven movement, even when the pointer leaves
        // the canvas or crosses a label during a drag.
        if (interactingRef.current && orbitVersion.current !== navigationVersion) {
          orbitVersion.current = navigationVersion;
          onOrbit(navigationVersion);
        }
      }}
      onStart={() => {
        interactingRef.current = true;
        flightRef.current = null;
        hoverBaseDistanceRef.current = null;
        hoverDistanceTargetRef.current = null;
        autoRotateSpeedRef.current = 0;
        if (controlsRef.current) controlsRef.current.autoRotateSpeed = 0;
        idleCooldownRef.current = 2.4;
      }}
      onEnd={() => {
        interactingRef.current = false;
        idleCooldownRef.current = 2.4;
      }}
    />
  );
}

export function ViewportSync({
  compact,
  fitGlobe,
}: {
  compact: boolean;
  fitGlobe?: boolean;
}) {
  const { camera, gl, size } = useThree();

  useLayoutEffect(() => {
    const syncViewport = (width = size.width, height = size.height) => {
      const pixelRatio = Math.min(
        window.devicePixelRatio || 1,
        compact ? 1.25 : 1.7,
      );
      gl.setPixelRatio(pixelRatio);
      gl.setSize(width, height, false);
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.aspect = width / Math.max(height, 1);
        if (fitGlobe) {
          camera.fov = compact
            ? mobileFieldOfView(width, height)
            : THREE.MathUtils.radToDeg(
                2 *
                  Math.atan(
                    Math.tan(THREE.MathUtils.degToRad(25)) /
                      Math.min(1, camera.aspect),
                  ),
              );
        }
        camera.updateProjectionMatrix();
      }
    };
    syncViewport();
    let resizeFrame = 0;
    const onOrientationChange = () => {
      window.cancelAnimationFrame(resizeFrame);
      resizeFrame = window.requestAnimationFrame(() => {
        const rect = gl.domElement.getBoundingClientRect();
        syncViewport(Math.round(rect.width), Math.round(rect.height));
      });
    };
    window.addEventListener("orientationchange", onOrientationChange);
    return () => {
      window.cancelAnimationFrame(resizeFrame);
      window.removeEventListener("orientationchange", onOrientationChange);
    };
  }, [camera, compact, fitGlobe, gl, size.height, size.width]);

  return null;
}
