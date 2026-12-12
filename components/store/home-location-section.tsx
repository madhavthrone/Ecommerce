const sampleLocation = {
  latitude: 26.9124,
  longitude: 75.7873,
};

const marker = `${sampleLocation.latitude},${sampleLocation.longitude}`;
const bounds = [
  sampleLocation.longitude - 0.025,
  sampleLocation.latitude - 0.02,
  sampleLocation.longitude + 0.025,
  sampleLocation.latitude + 0.02,
].join(",");
const mapUrl = new URL("https://www.openstreetmap.org/export/embed.html");
mapUrl.search = new URLSearchParams({
  bbox: bounds,
  layer: "mapnik",
  marker,
}).toString();
const openMapUrl = `https://www.openstreetmap.org/?mlat=${sampleLocation.latitude}&mlon=${sampleLocation.longitude}#map=15/${marker}`;

export function HomeLocationSection() {
  return (
    <section
      aria-labelledby="home-location-title"
      className="bg-[#f1f0ea] py-14 md:py-20"
    >
      <div className="page-shell grid items-center gap-8 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:gap-14">
        <div className="max-w-lg">
          <p className="section-kicker">Location preview</p>
          <h2
            className="mt-3 text-3xl font-normal leading-tight text-[#20231f] md:text-4xl"
            id="home-location-title"
          >
            A map preview, for now.
          </h2>
          <p className="mt-4 max-w-md text-sm leading-7 text-[#62665f]">
            This marker uses template coordinates, not a confirmed store
            address. Replace it with the verified location before sharing
            directions.
          </p>
          <p className="mt-5 text-xs text-[#62665f]">
            <span className="font-semibold text-[#343a33]">
              Template coordinates
            </span>
            <br />
            {sampleLocation.latitude.toFixed(4)}° N,{" "}
            {sampleLocation.longitude.toFixed(4)}° E
          </p>
          <a
            className="mt-5 inline-flex min-h-11 items-center gap-2 border-b border-[#40594a] text-sm font-semibold text-[#315746] transition-colors hover:text-[#203d34] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#40594a]"
            href={openMapUrl}
            rel="noreferrer"
            target="_blank"
          >
            Open sample map <span aria-hidden="true">↗</span>
          </a>
        </div>
        <iframe
          className="h-[280px] w-full rounded-md border border-[#d6d4cb] bg-[#e6e5de] md:h-[370px]"
          loading="lazy"
          referrerPolicy="no-referrer"
          src={mapUrl.toString()}
          title={`OpenStreetMap preview at template coordinates ${marker}`}
        />
      </div>
    </section>
  );
}
