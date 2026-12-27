import { projectVideo } from "../../utils/projectVideo";
import { imageSources } from "../../utils/imageSources";
import { useState } from "react";
export default function ProjectVideo({
  source,
  title,
  poster,
  onError,
  className = "",
  label,
  onDimensions,
}) {
  const video = projectVideo(source);
  const [failed, setFailed] = useState(false);
  if (!video) return null;
  return failed && video.type === "drive" ? (
    <iframe
      className={`project-demo-video project-video-embed ${className}`}
      src={video.preview}
      title={label || `${title} demo video`}
      allow="autoplay; fullscreen; picture-in-picture"
      allowFullScreen
    />
  ) : (
    <video
      className={`project-demo-video ${className}`}
      src={failed && video.fallback ? video.fallback : video.src}
      poster={imageSources(poster)[0]}
      autoPlay
      muted
      playsInline
      loop
      controls
      preload="auto"
      aria-label={label || `${title} demo video`}
      onLoadedMetadata={(event) =>
        onDimensions?.(
          event.currentTarget.videoWidth,
          event.currentTarget.videoHeight,
        )
      }
      onError={() => {
        if (!failed && (video.type === "drive" || video.fallback))
          setFailed(true);
        else onError?.();
      }}
    />
  );
}
