export const EARTH_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vObjectPosition;

  void main() {
    vUv = uv;
    vObjectPosition = position;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const EARTH_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uDayMap;
  uniform sampler2D uNightMap;
  uniform vec3 uLightDirection;
  uniform vec3 uFocusPoint;
  uniform float uFocusStrength;
  uniform float uNightSurfaceFloor;
  uniform float uDaylightStrength;
  uniform float uSaturation;
  uniform float uCityLightsIntensity;
  uniform vec2 uDayTexel;
  uniform float uDayFactorDebug;
  uniform float uDayTextureDebug;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vObjectPosition;

  float atlasLuminance(vec3 color) {
    return dot(color, vec3(0.2126, 0.7152, 0.0722));
  }

  void main() {
    vec3 normal = normalize(vWorldNormal);
    float sun = dot(normal, normalize(uLightDirection));
    float daylight = smoothstep(-0.22, 0.32, sun);
    // Fade city lights out at sunrise, before the surface is visibly daylight.
    float nightSide = 1.0 - smoothstep(-0.22, -0.02, sun);

    // The day texture is stored as SRGBColorSpace. WebGL decodes it on sample,
    // so decoding it here again would incorrectly crush the natural albedo.
    vec3 daySample = texture2D(uDayMap, vUv).rgb;
    vec3 nightSample = texture2D(uNightMap, vUv).rgb;
    float nightLuma = atlasLuminance(nightSample);
    float cityMask = smoothstep(0.13, 0.62, nightLuma);

    float terrainLuma = atlasLuminance(daySample);
    float terrainRoughness = smoothstep(0.05, 0.78, terrainLuma);
    vec3 color = daySample;

    if (uDayTextureDebug <= 0.5) {
      vec3 naturalAlbedo = mix(daySample, vec3(terrainLuma), 1.0 - uSaturation);
      vec3 dayColor = naturalAlbedo;
      dayColor *= (0.72 + max(sun, 0.0) * 0.28) * uDaylightStrength;
      dayColor *= mix(0.94, 1.02, terrainRoughness);

      // A restrained texture-gradient relief keeps coastlines and terrain
      // legible without inventing a geographic normal map or tinting the albedo.
      float reliefX = atlasLuminance(
        texture2D(uDayMap, vUv + vec2(uDayTexel.x, 0.0)).rgb
      ) - atlasLuminance(
        texture2D(uDayMap, vUv - vec2(uDayTexel.x, 0.0)).rgb
      );
      float reliefY = atlasLuminance(
        texture2D(uDayMap, vUv + vec2(0.0, uDayTexel.y)).rgb
      ) - atlasLuminance(
        texture2D(uDayMap, vUv - vec2(0.0, uDayTexel.y)).rgb
      );
      float relief = clamp((reliefX + reliefY) * 3.2, -1.0, 1.0);
      dayColor *= 1.0 + relief * 0.024 * max(sun, 0.0);

      vec3 nightBase = naturalAlbedo * uNightSurfaceFloor;
      nightBase += vec3(0.006, 0.008, 0.011) * (0.44 + 0.56 * max(normal.y, 0.0));
      vec3 cityColor = mix(
        vec3(0.70, 0.58, 0.38),
        vec3(1.18, 0.96, 0.66),
        smoothstep(0.25, 0.90, nightLuma)
      );
      color = mix(nightBase, dayColor, daylight);
      color += cityColor * cityMask * nightSide * uCityLightsIntensity;

      float focusDot = max(dot(normalize(vObjectPosition), normalize(uFocusPoint)), 0.0);
      float localFocus = pow(focusDot, 96.0) * uFocusStrength;
      color += vec3(0.055, 0.075, 0.095) * localFocus * 0.16;
      color += vec3(0.34, 0.27, 0.15) * localFocus * localFocus * 0.10;

      float polarShade = smoothstep(0.0, 0.95, abs(normal.y));
      color += vec3(0.018, 0.020, 0.024) * polarShade * 0.15;
    }

    if (uDayFactorDebug > 0.5) color = vec3(daylight);

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export const CLOUD_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vNormalView = normalize(normalMatrix * normal);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const CLOUD_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uCloudMap;
  uniform float uCloudOpacity;
  uniform vec3 uLightDirection;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vWorldNormal;

  void main() {
    vec3 sampleColor = texture2D(uCloudMap, vUv).rgb;
    float density = smoothstep(0.38, 0.82, dot(sampleColor, vec3(0.3333)));
    float rim = pow(1.0 - max(vNormalView.z, 0.0), 2.2);
    float daylight = smoothstep(-0.18, 0.26, dot(normalize(vWorldNormal), normalize(uLightDirection)));
    float alpha = density * (0.032 + rim * 0.034) * (0.72 + daylight * 0.28) * uCloudOpacity;
    gl_FragColor = vec4(vec3(0.90, 0.92, 0.94), alpha);
  }
`;

export const ATMOSPHERE_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vWorldNormal;

  void main() {
    vNormalView = normalize(normalMatrix * normal);
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const ATMOSPHERE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uAtmosphereAlpha;
  uniform vec3 uLightDirection;
  varying vec3 vNormalView;
  varying vec3 vWorldNormal;

  void main() {
    float fresnel = pow(1.0 - abs(vNormalView.z), 6.4);
    float daylight = smoothstep(-0.35, 0.45, dot(normalize(vWorldNormal), normalize(uLightDirection)));
    vec3 color = mix(vec3(0.025, 0.05, 0.09), vec3(0.08, 0.18, 0.34), fresnel);
    color *= 0.72 + daylight * 0.28;
    gl_FragColor = vec4(color, fresnel * 0.052 * uAtmosphereAlpha);
  }
`;
