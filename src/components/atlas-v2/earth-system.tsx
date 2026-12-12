import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import {
  ATLAS_RENDER_DEFAULTS,
  type AtlasRenderSettings,
} from "@/lib/atlas/render-settings";
import { getSolarDirection } from "@/lib/atlas/solar";
import { EARTH_RADIUS } from "./scene-constants";
import {
  EARTH_VERTEX_SHADER,
  EARTH_FRAGMENT_SHADER,
  CLOUD_VERTEX_SHADER,
  CLOUD_FRAGMENT_SHADER,
  ATMOSPHERE_VERTEX_SHADER,
  ATMOSPHERE_FRAGMENT_SHADER,
} from "./earth-shaders";

export function useAtlasSolarDirection(
  renderSettings: AtlasRenderSettings,
  refreshToken: number,
) {
  const direction = useMemo(() => getSolarDirection(), []);

  useEffect(() => {
    const update = () => {
      if (document.hidden) return;
      const fixedDate = new Date(renderSettings.fixedUtc);
      const sourceDate =
        renderSettings.timeMode === "fixed" &&
        !Number.isNaN(fixedDate.getTime())
          ? fixedDate
          : new Date();
      direction.copy(getSolarDirection(sourceDate));
    };

    update();
    const interval =
      renderSettings.timeMode === "live"
        ? window.setInterval(update, 45_000)
        : null;
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") update();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      if (interval) window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [
    direction,
    refreshToken,
    renderSettings.fixedUtc,
    renderSettings.timeMode,
  ]);

  return direction;
}

export function SolarDirectionalLight({
  sunDirection,
}: {
  sunDirection: THREE.Vector3;
}) {
  const lightRef = useRef<THREE.DirectionalLight>(null);

  useFrame(() => {
    if (!lightRef.current) return;
    lightRef.current.position.copy(sunDirection).multiplyScalar(8);
  });

  return (
    <directionalLight
      ref={lightRef}
      intensity={0.28}
      color="#a9ccf4"
      castShadow={false}
    />
  );
}

export function EarthSystem({
  focusNormal,
  focusLevel,
  reducedMotion,
  compact,
  highDetail,
  sunDirection,
  debugDayTexture,
  renderSettings,
}: {
  focusNormal: THREE.Vector3 | null;
  focusLevel: number;
  reducedMotion: boolean;
  compact: boolean;
  highDetail: boolean;
  sunDirection: THREE.Vector3;
  debugDayTexture: boolean;
  renderSettings: AtlasRenderSettings;
}) {
  const cloudRef = useRef<THREE.Mesh>(null);
  const earthMaterialRef = useRef<THREE.ShaderMaterial>(null);
  const cloudMaterialRef = useRef<THREE.ShaderMaterial>(null);
  const atmosphereMaterialRef = useRef<THREE.ShaderMaterial>(null);
  const [highDetailDayMap, setHighDetailDayMap] =
    useState<THREE.Texture | null>(null);
  const highDetailDayMapRef = useRef<THREE.Texture | null>(null);
  const { gl } = useThree();
  const [dayMap, nightMap, cloudMap] = useTexture([
    "/atlas-v2/earth-day.png",
    "/atlas-v2/earth-night.jpg",
    "/atlas-v2/earth-clouds.jpg",
  ]);
  const canUseHighDetail =
    !compact && highDetail && gl.capabilities.maxTextureSize >= 8192;
  const focusTarget = useMemo(() => new THREE.Vector3(1, 0, 0), []);
  useEffect(() => {
    const maxAnisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    dayMap.colorSpace = THREE.SRGBColorSpace;
    nightMap.colorSpace = THREE.SRGBColorSpace;
    cloudMap.colorSpace = THREE.SRGBColorSpace;
    for (const texture of [dayMap, nightMap, cloudMap]) {
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = true;
      texture.anisotropy = maxAnisotropy;
      texture.needsUpdate = true;
    }
  }, [cloudMap, dayMap, gl, nightMap]);

  useEffect(() => {
    let cancelled = false;
    if (!canUseHighDetail) {
      highDetailDayMapRef.current?.dispose();
      highDetailDayMapRef.current = null;
      setHighDetailDayMap(null);
      return () => {
        cancelled = true;
      };
    }

    const loader = new THREE.TextureLoader();
    loader.load(
      "/atlas-v2/earth-day-8192.png",
      (texture) => {
        if (cancelled) {
          texture.dispose();
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = true;
        texture.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
        texture.needsUpdate = true;
        highDetailDayMapRef.current?.dispose();
        highDetailDayMapRef.current = texture;
        setHighDetailDayMap(texture);
      },
      undefined,
      () => {
        // Keep the already-rendered 2K albedo when optional promotion fails.
      },
    );

    return () => {
      cancelled = true;
    };
  }, [canUseHighDetail, gl]);

  useEffect(
    () => () => {
      highDetailDayMapRef.current?.dispose();
      highDetailDayMapRef.current = null;
    },
    [],
  );

  const activeDayMap = highDetailDayMap ?? dayMap;

  const earthUniforms = useMemo(
    () => ({
      uDayMap: { value: activeDayMap },
      uNightMap: { value: nightMap },
      uLightDirection: { value: sunDirection },
      uFocusPoint: { value: new THREE.Vector3(1, 0, 0) },
      uFocusStrength: { value: 0 },
      uNightSurfaceFloor: { value: ATLAS_RENDER_DEFAULTS.nightSurfaceFloor },
      uDaylightStrength: { value: ATLAS_RENDER_DEFAULTS.daylightStrength },
      uSaturation: { value: ATLAS_RENDER_DEFAULTS.saturation },
      uCityLightsIntensity: {
        value: ATLAS_RENDER_DEFAULTS.cityLightsIntensity,
      },
      uDayTexel: { value: new THREE.Vector2(1 / 2048, 1 / 1024) },
      uDayFactorDebug: { value: 0 },
      uDayTextureDebug: { value: 0 },
    }),
    [activeDayMap, nightMap, sunDirection],
  );

  const cloudUniforms = useMemo(
    () => ({
      uCloudMap: { value: cloudMap },
      uCloudOpacity: { value: ATLAS_RENDER_DEFAULTS.cloudsOpacity },
      uLightDirection: { value: sunDirection },
    }),
    [cloudMap, sunDirection],
  );

  const atmosphereUniforms = useMemo(
    () => ({
      uAtmosphereAlpha: { value: ATLAS_RENDER_DEFAULTS.atmosphereAlpha },
      uLightDirection: { value: sunDirection },
    }),
    [sunDirection],
  );

  useFrame((_, delta) => {
    if (cloudRef.current && !reducedMotion) {
      cloudRef.current.rotation.y += delta * 0.0035;
    }
    if (cloudRef.current) cloudRef.current.visible = !debugDayTexture;

    const material = earthMaterialRef.current;
    if (!material) return;

    const desiredStrength = focusNormal ? focusLevel : 0;
    material.uniforms.uFocusStrength.value = THREE.MathUtils.damp(
      material.uniforms.uFocusStrength.value,
      desiredStrength,
      4.2,
      delta,
    );

    if (focusNormal) focusTarget.copy(focusNormal);
    material.uniforms.uFocusPoint.value.lerp(
      focusTarget,
      1 - Math.exp(-delta * 5),
    );
    material.uniforms.uFocusPoint.value.normalize();
    material.uniforms.uNightSurfaceFloor.value =
      renderSettings.nightSurfaceFloor;
    material.uniforms.uDaylightStrength.value = renderSettings.daylightStrength;
    material.uniforms.uSaturation.value = renderSettings.saturation;
    material.uniforms.uCityLightsIntensity.value =
      renderSettings.cityLightsIntensity;
    const image = activeDayMap.image as
      | { width?: number; height?: number }
      | undefined;
    if (image?.width && image.height) {
      material.uniforms.uDayTexel.value.set(1 / image.width, 1 / image.height);
    }
    material.uniforms.uDayFactorDebug.value = renderSettings.dayFactorDebug
      ? 1
      : 0;
    material.uniforms.uDayTextureDebug.value = renderSettings.dayTextureDebug
      ? 1
      : 0;

    if (cloudMaterialRef.current) {
      cloudMaterialRef.current.uniforms.uCloudOpacity.value =
        renderSettings.cloudsOpacity;
    }
    if (atmosphereMaterialRef.current) {
      atmosphereMaterialRef.current.uniforms.uAtmosphereAlpha.value =
        renderSettings.atmosphereAlpha;
    }
  });

  return (
    <group>
      <mesh>
        <sphereGeometry
          args={[EARTH_RADIUS, compact ? 96 : 192, compact ? 72 : 144]}
        />
        <shaderMaterial
          toneMapped
          ref={earthMaterialRef}
          uniforms={earthUniforms}
          vertexShader={EARTH_VERTEX_SHADER}
          fragmentShader={EARTH_FRAGMENT_SHADER}
        />
      </mesh>
      <mesh ref={cloudRef} scale={1.0085} renderOrder={2}>
        <sphereGeometry
          args={[EARTH_RADIUS, compact ? 64 : 128, compact ? 48 : 96]}
        />
        <shaderMaterial
          ref={cloudMaterialRef}
          uniforms={cloudUniforms}
          vertexShader={CLOUD_VERTEX_SHADER}
          fragmentShader={CLOUD_FRAGMENT_SHADER}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh scale={1.018} renderOrder={1} visible={!debugDayTexture}>
        <sphereGeometry
          args={[EARTH_RADIUS, compact ? 64 : 128, compact ? 48 : 96]}
        />
        <shaderMaterial
          ref={atmosphereMaterialRef}
          uniforms={atmosphereUniforms}
          vertexShader={ATMOSPHERE_VERTEX_SHADER}
          fragmentShader={ATMOSPHERE_FRAGMENT_SHADER}
          transparent
          side={THREE.BackSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
    </group>
  );
}
