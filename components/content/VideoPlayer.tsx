"use client";
import { Player } from "@remotion/player";
import { FPS, HEIGHT, ShortVideo, WIDTH, durationInFrames, type Scene } from "@/remotion/ShortVideo";

/** In-app preview of the same composition the local render uses (INTEGRATIONS §8). */
export default function VideoPlayer({ storyboard }: { storyboard: Scene[] }) {
  return (
    <Player component={ShortVideo} inputProps={{ storyboard }} durationInFrames={durationInFrames(storyboard)}
      fps={FPS} compositionWidth={WIDTH} compositionHeight={HEIGHT} controls loop clickToPlay
      acknowledgeRemotionLicense style={{ width: "100%", aspectRatio: "9 / 16" }} />
  );
}
