import { mainLanguages } from "../../utils/languages";

// The colors GitHub uses for each language.
const colors = {
  JavaScript: "#f1e05a",
  TypeScript: "#3178c6",
  CSS: "#663399",
  SCSS: "#c6538c",
  HTML: "#e34c26",
  Python: "#3572a5",
  "C#": "#178600",
  "C++": "#f34b7d",
  C: "#555555",
  Java: "#b07219",
  Kotlin: "#a97bff",
  Swift: "#f05138",
  Dart: "#00b4ab",
  Go: "#00add8",
  Rust: "#dea584",
  PHP: "#4f5d95",
  Ruby: "#701516",
  Vue: "#41b883",
  Svelte: "#ff3e00",
  Shell: "#89e051",
  PowerShell: "#012456",
  Batchfile: "#c1f12e",
  Dockerfile: "#384d54",
  "Jupyter Notebook": "#da5b0b",
  EJS: "#a91e50",
  "Inno Setup": "#264b99",
};
const colorOf = (name) => colors[name] || "#8b949e";
export default function LanguageBar({ languages }) {
  const shown = mainLanguages(languages);
  if (!shown.length) return null;
  return (
    <div className="language-bar">
      <div className="language-bar-track" aria-hidden="true">
        {shown.map(({ name, percent }) => (
          <i
            key={name}
            style={{ flexGrow: percent, background: colorOf(name) }}
          />
        ))}
      </div>
      <ul aria-label="Languages">
        {shown.map(({ name, percent }) => (
          <li key={name}>
            <i aria-hidden="true" style={{ background: colorOf(name) }} />
            <strong>{name}</strong> {percent}%
          </li>
        ))}
      </ul>
    </div>
  );
}
