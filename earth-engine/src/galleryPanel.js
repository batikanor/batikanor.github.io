/**
 * Both presentations use the same authored panel IDs, even when the spatial
 * layout reorders the media. Only accept a real zoom target on this project.
 */
export function linkedGalleryPanel(location, history, content, slug) {
  const url = new URL(location.href);
  const panel = url.searchParams.get('panel');
  if (panel === null || url.searchParams.get('event') !== slug) return null;
  const surfaces = content.stationSurfaces.get(slug);
  const descriptor = surfaces && Object.hasOwn(surfaces, panel) && surfaces[panel];
  if (descriptor && descriptor.kind === panel && ['story', 'references', 'media'].includes(descriptor.type)) return panel;

  // Keep the achievement if a shared link refers to a removed or invalid panel.
  url.searchParams.delete('panel');
  history.replaceState(history.state, '', url);
  return null;
}
