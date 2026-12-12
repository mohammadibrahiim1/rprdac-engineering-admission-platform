import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useGetVideoPlayLinkQuery } from "../services/courseLibraryApi";
import { errorMessage } from "../utils/format";

interface Props {
  videoId: string | null;
  onClose: () => void;
}

function Player({ src }: { src: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    setFailed(null);

    if (Hls.isSupported()) {
      const hls = new Hls();
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) setFailed("The video couldn't be loaded.");
      });
      hls.loadSource(src);
      hls.attachMedia(video);
      return () => hls.destroy();
    }
    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = src;
      return;
    }
    setFailed("This browser can't play the video.");
  }, [src]);

  return (
    <div className="space-y-2">
      <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
        <video ref={videoRef} controls autoPlay className="h-full w-full" />
      </div>
      {failed && <p className="text-xs font-medium text-rose-600">{failed}</p>}
    </div>
  );
}

export default function VideoPreviewDialog({ videoId, onClose }: Props) {
  const { data, error, isFetching } = useGetVideoPlayLinkQuery(videoId ?? "", {
    skip: !videoId,
    refetchOnMountOrArgChange: true,
  });
  const link = videoId && data?.data.videoId === videoId ? data.data : null;

  return (
    <Dialog open={!!videoId} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{link?.title ?? "Preview"}</DialogTitle>
          <DialogDescription>
            Admin preview. Students see the same video.
          </DialogDescription>
        </DialogHeader>
        {isFetching && !link && (
          <div className="flex aspect-video items-center justify-center rounded-xl bg-slate-100 text-xs text-slate-500">
            Loading…
          </div>
        )}
        {error && !isFetching && (
          <p className="text-sm text-rose-600">
            {errorMessage(error, "Couldn't open this video.")}
          </p>
        )}
        {link && <Player key={link.playbackUrl} src={link.playbackUrl} />}
      </DialogContent>
    </Dialog>
  );
}
