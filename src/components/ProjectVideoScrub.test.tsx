import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProjectVideoScrub from './ProjectVideoScrub';

describe('ProjectVideoScrub', () => {
  beforeEach(() => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  });

  it('autoplays direct video muted without native playback controls', () => {
    render(<ProjectVideoScrub src="https://cdn.example.com/demo.mp4" title="Demo" />);
    const video = screen.getByLabelText('Demo project video') as HTMLVideoElement;

    expect(video).toHaveAttribute('autoplay');
    expect(video.muted).toBe(true);
    expect(video).not.toHaveAttribute('controls');
    expect(video).toHaveAttribute('loop');
  });

  it('updates the native audio state when the hero mute button is toggled', async () => {
    const { rerender } = render(<ProjectVideoScrub src="https://cdn.example.com/demo.mp4" title="Demo" muted />);
    const video = screen.getByLabelText('Demo project video') as HTMLVideoElement;
    expect(video.muted).toBe(true);

    rerender(<ProjectVideoScrub src="https://cdn.example.com/demo.mp4" title="Demo" muted={false} />);
    await waitFor(() => expect(video.muted).toBe(false));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();

    rerender(<ProjectVideoScrub src="https://cdn.example.com/demo.mp4" title="Demo" muted />);
    await waitFor(() => expect(video.muted).toBe(true));
    expect(HTMLMediaElement.prototype.pause).not.toHaveBeenCalled();
  });

  it('uses a muted autoplay YouTube embed without player controls', () => {
    render(<ProjectVideoScrub src="https://youtu.be/09hz6zKQJ60" title="Demo" />);
    const frame = screen.getByTitle('Demo project video');
    const source = new URL(frame.getAttribute('src')!);

    expect(source.pathname).toContain('/embed/09hz6zKQJ60');
    expect(source.searchParams.get('autoplay')).toBe('1');
    expect(source.searchParams.get('mute')).toBe('1');
    expect(source.searchParams.get('controls')).toBe('0');
  });

  it('sends an unmute command to the YouTube player when the hero control is used', async () => {
    const { rerender } = render(<ProjectVideoScrub src="https://youtu.be/09hz6zKQJ60" title="Demo" muted />);
    const frame = screen.getByTitle('Demo project video') as HTMLIFrameElement;
    const postMessage = vi.spyOn(frame.contentWindow!, 'postMessage');

    rerender(<ProjectVideoScrub src="https://youtu.be/09hz6zKQJ60" title="Demo" muted={false} />);
    await waitFor(() => expect(postMessage).toHaveBeenCalledWith(
      expect.stringContaining('"func":"unMute"'),
      'https://www.youtube-nocookie.com',
    ));
    fireEvent.load(frame);
  });
});
