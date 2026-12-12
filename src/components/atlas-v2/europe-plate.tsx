"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import europeFeature from "@/lib/atlas/europe-50m.json";
import { latLonToVector3 } from "@/lib/atlas/geo";

type Coordinate = readonly [number, number];
type LinearRing = readonly Coordinate[];
type PolygonCoordinates = readonly LinearRing[];
type MultiPolygonCoordinates = readonly PolygonCoordinates[];

const BASE_RADIUS = 2.004;
const MAX_OUTLINE_EDGE = THREE.MathUtils.degToRad(1.6);

function cleanRing(ring: LinearRing) {
  if (ring.length < 2) return [...ring];
  const first = ring[0];
  const last = ring[ring.length - 1];
  return first[0] === last[0] && first[1] === last[1]
    ? ring.slice(0, -1)
    : [...ring];
}

function unitVector([longitude, latitude]: Coordinate) {
  return latLonToVector3(latitude, longitude, 1).normalize();
}

function angularDistance(a: THREE.Vector3, b: THREE.Vector3) {
  return Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1));
}

function appendCurvedOutline(
  output: number[],
  start: THREE.Vector3,
  end: THREE.Vector3,
) {
  const steps = Math.max(1, Math.ceil(angularDistance(start, end) / MAX_OUTLINE_EDGE));
  let previous = start;

  for (let step = 1; step <= steps; step += 1) {
    const next = start.clone().lerp(end, step / steps).normalize();
    output.push(
      previous.x * BASE_RADIUS,
      previous.y * BASE_RADIUS,
      previous.z * BASE_RADIUS,
      next.x * BASE_RADIUS,
      next.y * BASE_RADIUS,
      next.z * BASE_RADIUS,
    );
    previous = next;
  }
}

// Keep the satellite surface visible. A translucent triangulated fill
// overlapped itself along long edges at the regional zoom level.
function buildEuropeOutline() {
  const outlinePositions: number[] = [];
  const polygons = europeFeature.geometry
    .coordinates as unknown as MultiPolygonCoordinates;

  for (const polygon of polygons) {
    const [outerSource, ...holeSources] = polygon;
    const outer = cleanRing(outerSource);
    const holes = holeSources.map(cleanRing).filter((ring) => ring.length >= 3);
    if (outer.length < 3) continue;

    for (const ring of [outer, ...holes]) {
      for (let index = 0; index < ring.length; index += 1) {
        appendCurvedOutline(
          outlinePositions,
          unitVector(ring[index]),
          unitVector(ring[(index + 1) % ring.length]),
        );
      }
    }
  }

  const outline = new THREE.BufferGeometry();
  outline.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(outlinePositions, 3),
  );
  outline.computeBoundingSphere();

  return outline;
}

export function EuropePlate({
  active,
  reducedMotion,
}: {
  active: boolean;
  reducedMotion: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const outlineMaterialRef = useRef<THREE.LineBasicMaterial>(null);
  const progressRef = useRef(0);
  const geometry = useMemo(buildEuropeOutline, []);

  useEffect(
    () => () => {
      geometry.dispose();
    },
    [geometry],
  );

  useFrame((_, delta) => {
    const target = active ? 1 : 0;
    progressRef.current = reducedMotion
      ? target
      : THREE.MathUtils.damp(progressRef.current, target, active ? 3.4 : 4.8, delta);
    const progress = progressRef.current;
    const reveal = THREE.MathUtils.smoothstep(progress, 0.28, 0.82);

    if (groupRef.current) {
      groupRef.current.visible = progress > 0.015;
      groupRef.current.scale.setScalar(1 + progress * 0.008);
    }
    if (outlineMaterialRef.current) {
      outlineMaterialRef.current.opacity = reveal * 0.34;
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      <lineSegments geometry={geometry} renderOrder={4}>
        <lineBasicMaterial
          ref={outlineMaterialRef}
          color="#9ac6e4"
          transparent
          opacity={0}
          depthWrite={false}
        />
      </lineSegments>
    </group>
  );
}
