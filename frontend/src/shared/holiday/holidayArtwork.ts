export function cloneHolidayArtwork(element: HTMLElement) {
  const artwork = document.createElement('div');
  artwork.className = `holiday-sticker holiday-effect-sticker${element.classList.contains('is-ready') ? ' is-ready' : ''}`;
  artwork.style.setProperty(
    '--holiday-angle',
    getComputedStyle(element).getPropertyValue('--holiday-angle'),
  );
  artwork.append(element.querySelector<HTMLElement>('.holiday-travel')!.cloneNode(true));
  const source = element.querySelector('canvas')!;
  artwork.querySelector('canvas')!.getContext('2d')?.drawImage(source, 0, 0);
  return artwork;
}
