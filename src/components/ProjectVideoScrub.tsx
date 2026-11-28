import { useCallback, useEffect, useRef } from 'react';
import { getCloudinaryDirectVideoUrl, getCloudinaryPlayerUrl, getPlayableVideoUrl, getYouTubeEmbedUrl } from '@/lib/projectVideo';

type ProjectVideoScrubProps = {
  src: string;
  poster?: string | null;
  title: string;
  muted?: boolean;
  reduceMotion?: boolean;
};

/** Shared autoplay-muted video surface for direct files and common hosted players. */
const ProjectVideoScrub = ({ src, poster, title, muted = true, reduceMotion = false }: ProjectVideoScrubProps) => {
  const youtubeEmbedUrl = getYouTubeEmbedUrl(src);
  const cloudinaryPlayerUrl = getCloudinaryPlayerUrl(src);
  const cloudinaryDirectUrl = getCloudinaryDirectVideoUrl(src);
  const playableVideoUrl = cloudinaryDirectUrl || (cloudinaryPlayerUrl ? null : getPlayableVideoUrl(src));
  const videoRef = useRef<HTMLVideoElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const youtubeUrl = youtubeEmbedUrl ? new URL(youtubeEmbedUrl) : null;
  if (youtubeUrl) {
    const videoId = youtubeUrl.pathname.split('/').pop();
    youtubeUrl.searchParams.set('autoplay', reduceMotion ? '0' : '1');
    youtubeUrl.searchParams.set('mute', '1');
    youtubeUrl.searchParams.set('controls', '0');
    youtubeUrl.searchParams.set('loop', '1');
    youtubeUrl.searchParams.set('enablejsapi', '1');
    if (videoId) youtubeUrl.searchParams.set('playlist', videoId);
  }

  const cloudinaryUrl = cloudinaryPlayerUrl ? new URL(cloudinaryPlayerUrl) : null;
  if (cloudinaryUrl) {
    cloudinaryUrl.searchParams.set('player[autoplay]', !reduceMotion || !muted ? 'true' : 'false');
    cloudinaryUrl.searchParams.set('player[muted]', String(muted));
    cloudinaryUrl.searchParams.set('player[controls]', 'false');
    cloudinaryUrl.searchParams.set('player[loop]', 'true');
  }

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = muted;
    if (!muted) void video.play().catch(() => undefined);
  }, [muted]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (reduceMotion) video.pause();
    else void video.play().catch(() => undefined);
  }, [reduceMotion, src]);

  const syncYouTubePlayback = useCallback(() => {
    const frame = iframeRef.current;
    if (!frame?.contentWindow) return;
    const sendCommand = (func: string) => frame.contentWindow?.postMessage(
      JSON.stringify({ event: 'command', func, args: [] }),
      'https://www.youtube-nocookie.com',
    );
    sendCommand(muted ? 'mute' : 'unMute');
    if (!reduceMotion || !muted) sendCommand('playVideo');
  }, [muted, reduceMotion]);

  useEffect(() => {
    if (youtubeEmbedUrl) syncYouTubePlayback();
    if (!youtubeEmbedUrl) return;
    const retryTimer = window.setTimeout(syncYouTubePlayback, 180);
    return () => window.clearTimeout(retryTimer);
  }, [syncYouTubePlayback, youtubeEmbedUrl]);

  return <div className="project-film-frame" aria-label={`${title} project film`}>
    {youtubeUrl ? (
      <iframe ref={iframeRef} src={youtubeUrl.toString()} onLoad={syncYouTubePlayback} title={`${title} project video`} allow="accelerometer; autoplay; clipboard-write; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
    ) : playableVideoUrl ? (
      <video ref={videoRef} src={playableVideoUrl || src} poster={poster || undefined} preload="metadata" playsInline autoPlay={!reduceMotion} muted={muted} loop controls={false} aria-label={`${title} project video`}>
        Your browser does not support embedded video.
      </video>
    ) : cloudinaryUrl ? (
      <iframe key={cloudinaryUrl.toString()} src={cloudinaryUrl.toString()} ref={iframeRef} title={`${title} project video`} allow="autoplay; fullscreen; encrypted-media; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
    ) : <div className="project-film-frame__fallback" role="status">Video preview unavailable</div>}
  </div>;
};

export default ProjectVideoScrub;
