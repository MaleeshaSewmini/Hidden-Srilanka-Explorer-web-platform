import type { PlaceWeatherForecast } from "@/lib/trip-planner/types";

export type WeatherSceneType = "sun" | "cloud" | "rain" | "thunder";

export function sceneFor(forecast?: PlaceWeatherForecast): WeatherSceneType {
  if (!forecast) return "cloud";
  const code = forecast.weatherCode ?? -1;
  if (code >= 95) return "thunder";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if (forecast.riskLevel === "high" || forecast.riskLevel === "severe") {
    return "rain";
  }
  if (code === 0 || code === 1) return "sun";
  return "cloud";
}

export const SKY: Record<WeatherSceneType, string> = {
  sun: "linear-gradient(135deg,#4f7ea8,#8fb3cf)",
  cloud: "linear-gradient(135deg,#546e7a,#90a4ae)",
  rain: "linear-gradient(135deg,#37474f,#607d8b)",
  thunder: "linear-gradient(135deg,#1c262b,#455a64)",
};

export function WeatherScene({
  scene,
  size = 72,
}: {
  scene: WeatherSceneType;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      className="shrink-0"
    >
      {scene === "sun" && (
        <>
          <g
            className="wx-spin"
            stroke="#ffd54f"
            strokeWidth="4"
            strokeLinecap="round"
          >
            {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
              <line
                key={angle}
                x1="32"
                y1="5"
                x2="32"
                y2="12"
                transform={`rotate(${angle} 32 32)`}
              />
            ))}
          </g>
          <circle cx="32" cy="32" r="13" fill="#ffca28" />
        </>
      )}
      {scene !== "sun" && (
        <g className="wx-float" fill={scene === "thunder" ? "#90a4ae" : "#eceff1"}>
          <circle cx="24" cy="28" r="11" />
          <circle cx="37" cy="23" r="14" />
          <circle cx="47" cy="30" r="9" />
          <rect x="15" y="27" width="40" height="13" rx="6.5" />
        </g>
      )}
      {(scene === "rain" || scene === "thunder") &&
        [20, 32, 44].map((x, index) => (
          <line
            key={x}
            className="wx-drop"
            style={{ animationDelay: `${index * 0.3}s` }}
            x1={x}
            y1="44"
            x2={x - 3}
            y2="51"
            stroke="#b3e5fc"
            strokeWidth="3"
            strokeLinecap="round"
          />
        ))}
      {scene === "thunder" && (
        <path
          className="wx-flash"
          d="M34 36 26 49h7l-3 13 13-18h-8l4-8z"
          fill="#ffd740"
        />
      )}
    </svg>
  );
}

export function temps(forecast: PlaceWeatherForecast): string | null {
  const { tempMinC, tempMaxC } = forecast;
  if (tempMinC === null && tempMaxC === null) return null;
  if (tempMinC === null) return `${tempMaxC}°C`;
  if (tempMaxC === null) return `${tempMinC}°C`;
  return `${tempMinC}°–${tempMaxC}°C`;
}
