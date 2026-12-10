import { Composition } from "remotion";
import { DEFAULT_COLORS, FPS, HEIGHT, ShortVideo, WIDTH, durationInFrames, type ShortVideoProps } from "./ShortVideo";

/** Real props come from `npm run video` (out/props.json); the default only explains that. */
const placeholder: ShortVideoProps = {
  storyboard: [{ scene: 1, seconds: 3, on_screen_text: "Run npm run video to render a campaign's storyboard", visual: "", voiceover: "" }],
  colors: DEFAULT_COLORS,
};

export function Root() {
  return (
    <Composition id="ShortVideo" component={ShortVideo} fps={FPS} width={WIDTH} height={HEIGHT}
      durationInFrames={durationInFrames(placeholder.storyboard)} defaultProps={placeholder}
      calculateMetadata={({ props }) => ({ durationInFrames: durationInFrames(props.storyboard) })} />
  );
}
