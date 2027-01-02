import { BannerName, Lettering, Plate } from "./Name";
import { Visitor } from "./Rooms";

/**
 * The front of the gallery, drawn as an architect draws an elevation: a white building with the visitor's name over the
 * door and on its banner, and the street's nameplate with the address their exhbt would have. Every measure is a share of the
 * picture's own width (gallery.css), so it is the same drawing on a phone and a laptop. A picture: the line under the field
 * says the same in words.
 */
export function Front() {
  return (
    <div className="gal-front" aria-hidden>
      <div className="gal-build">
        <div className="gal-fascia">
          <Lettering />
        </div>
        <div className="gal-glazing">
          {/* Through the window: a wall with one lit frame on it, and the doors to the rooms behind. */}
          <svg className="gal-window" viewBox="0 0 440 280" preserveAspectRatio="none">
            <rect width="440" height="280" data-ink="room" />
            <path d="M0 236h440v44H0z" data-ink="floor" />
            <path d="M262 236V92h96v144" data-ink="door" />
            <path d="M286 236V122h48v114" data-ink="door-in" />
            <path d="M300 236V146h20v90" data-ink="door" />
            <ellipse cx="136" cy="128" rx="104" ry="82" data-ink="pool" />
            <rect x="82" y="86" width="108" height="84" data-ink="frame" />
            <rect x="204" y="146" width="22" height="13" data-ink="label" />
            {/* Somebody is already in, looking. */}
            <path d="M44 150a9 9 0 1 1 9.5 9c7 2 11 8 11 17v33c0 3-2 5-4 5h-1v22h-9v-22h-3v22h-9v-22h-1c-2 0-4-2-4-5v-33c0-9 4-15 11-17a9 9 0 0 1-.5-9z" data-ink="figure" />
          </svg>
          <div className="gal-door">
            <i />
            <i />
          </div>
        </div>
      </div>
      <div className="gal-banner">
        <BannerName />
      </div>
      <Visitor kind="leans" />
      <Plate />
    </div>
  );
}
