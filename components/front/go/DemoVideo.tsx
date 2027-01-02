import { ExampleLine } from "@/components/front/Alex";

/**
 * The demo, recorded from the site itself (scripts/demo-video/README.md). Two cuts of one video: a tall one for phones and a wide one.
 * The stylesheet shows the one that fits, and `preload="none"` asks for neither, so pressing play fetches only the one in view.
 * It never plays by itself and never repeats.
 */
const CUTS = [
  { cut: "wide", width: 1600, height: 1000 },
  { cut: "tall", width: 1080, height: 1920 },
] as const;

export function DemoVideo() {
  return (
    <div className="front-go-film" data-nosnippet="">
      {CUTS.map(({ cut, width, height }) => (
        <video key={cut} data-cut={cut} width={width} height={height} poster={`/video/demo-${cut}.jpg`} controls preload="none" playsInline aria-label="Coursework becomes a page on Exhbt">
          <source src={`/video/demo-${cut}.mp4`} type="video/mp4" />
          <track kind="captions" src={`/video/demo-${cut}.vtt`} srcLang="en" label="English" />
        </video>
      ))}
      <ExampleLine />
    </div>
  );
}
